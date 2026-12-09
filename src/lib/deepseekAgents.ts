import { EngineSummary } from "@/lib/replenishmentEngine";
import { callLlmJson, LlmConfigInput, resolveLlmConfig } from "@/lib/llmClient";
import {
  AgentStepOutput,
  AiClearanceAction,
  AiForecastComparisonResult,
  AiReplenishInsight,
  MultiAgentWorkflowResult,
  StoreState,
} from "@/types/inventory";

interface EffectiveSkuMetric {
  skuCode: string;
  name: string;
  category: string;
  abc: string;
  shelfLifeDays: number;
  remainingShelfDays: number;
  onHand: number;
  inTransit: number;
  eta: string;
  predictedDaily: number;
  suggestedCases: number;
  suggestedUnits: number;
  orderCost: number;
  formulaCases: number;
  deltaCases: number;
  aiForecastReasoning?: string;
  inTransitBlocked: boolean;
  inTransitSavedCases: number;
  inTransitSavedCost: number;
  isStockoutHighRisk: boolean;
  isExpiryRisk: boolean;
  wasteCount30d: number;
  daysOfSupplyOnHand: number;
}

function buildEffectiveMetrics(
  summary: EngineSummary,
  aiComparison?: AiForecastComparisonResult | null
): {
  basisLabel: string;
  weatherSummary: string;
  orderSkuCount: number;
  totalCases: number;
  totalUnits: number;
  totalOrderCost: number;
  formulaTotalCases: number;
  deltaCases: number;
  items: EffectiveSkuMetric[];
} {
  const items: EffectiveSkuMetric[] = summary.results.map((r) => {
    const ai = aiComparison?.bySku[r.skuCode];
    const predictedDaily = ai ? ai.aiPredictedDailyDemand : r.predictedDailyDemand;
    const suggestedCases = ai ? ai.aiSuggestedCases : r.suggestedCases;
    const suggestedUnits = ai ? ai.aiSuggestedUnits : r.suggestedUnits;
    const orderCost = ai ? ai.aiOrderCost : r.estimatedOrderCost;
    const daysOfSupplyOnHand =
      predictedDaily > 0
        ? Math.round((r.onHandQty / predictedDaily) * 10) / 10
        : r.daysOfSupplyOnHand;

    return {
      skuCode: r.skuCode,
      name: r.name,
      category: r.category,
      abc: r.abcClass,
      shelfLifeDays: r.shelfLifeDays,
      remainingShelfDays: r.remainingShelfDays,
      onHand: r.onHandQty,
      inTransit: r.inTransitQty,
      eta: r.etaText,
      predictedDaily,
      suggestedCases,
      suggestedUnits,
      orderCost,
      formulaCases: r.suggestedCases,
      deltaCases: ai ? ai.deltaCases : 0,
      aiForecastReasoning: ai?.reasoning,
      inTransitBlocked: r.inTransitBlocked,
      inTransitSavedCases: r.inTransitSavedCases,
      inTransitSavedCost: r.inTransitSavedCost,
      isStockoutHighRisk: r.isStockoutHighRisk,
      isExpiryRisk: r.isExpiryOrOverstockRisk,
      wasteCount30d: r.wasteCount30d,
      daysOfSupplyOnHand,
    };
  });

  const orderSkuCount = items.filter((i) => i.suggestedCases > 0).length;
  const totalCases = items.reduce((acc, i) => acc + i.suggestedCases, 0);
  const totalUnits = items.reduce((acc, i) => acc + i.suggestedUnits, 0);
  const totalOrderCost =
    Math.round(items.reduce((acc, i) => acc + i.orderCost, 0) * 100) / 100;

  return {
    basisLabel: aiComparison
      ? `AI 真实气象预测主口径（${aiComparison.modelUsed}）`
      : `银豹公式参考口径（${summary.scenarioLabel}）`,
    weatherSummary: aiComparison?.weatherSummary || summary.scenarioLabel,
    orderSkuCount,
    totalCases,
    totalUnits,
    totalOrderCost,
    formulaTotalCases: summary.totalCases,
    deltaCases: totalCases - summary.totalCases,
    items,
  };
}

function buildDeterministicFallback(
  state: StoreState,
  summary: EngineSummary,
  aiComparison: AiForecastComparisonResult | null | undefined,
  warningMessage: string
): MultiAgentWorkflowResult {
  const now = new Date().toISOString();
  const effective = buildEffectiveMetrics(summary, aiComparison);
  const stockoutItems = effective.items.filter((r) => r.isStockoutHighRisk);
  const blockedItems = effective.items.filter((r) => r.inTransitBlocked);
  const expiryItems = effective.items.filter(
    (r) => r.isExpiryRisk || (r.wasteCount30d > 0 && r.onHand >= 6)
  );

  const skuInsights: Record<string, AiReplenishInsight> = {};
  for (const r of effective.items) {
    let riskTip = "按 AI 预测口径执行即可";
    if (r.inTransitBlocked) {
      riskTip = `已扣减在途 ${r.inTransit} 件，避免误订 ${r.inTransitSavedCases} 箱（省 ¥${r.inTransitSavedCost}）。`;
    } else if (r.isStockoutHighRisk) {
      riskTip = `高危断货！在架仅可售 ${r.daysOfSupplyOnHand} 天，建议优先确认下单。`;
    } else if (r.isExpiryRisk) {
      riskTip = `批次剩 ${r.remainingShelfDays} 天保质期且在架 ${r.onHand} 件，优先出清。`;
    }

    skuInsights[r.skuCode] = {
      skuCode: r.skuCode,
      reason:
        r.aiForecastReasoning ||
        `AI 预测日销 ${r.predictedDaily} 件，建议订货 ${r.suggestedCases} 箱（参考公式 ${r.formulaCases} 箱）。`,
      riskTip,
    };
  }

  const clearanceActions: AiClearanceAction[] = expiryItems.map((item) => {
    const isYogurt = item.skuCode === "SKU-3001";
    const isNoodle = item.skuCode === "SKU-2003";
    return {
      skuCode: item.skuCode,
      skuName: item.name,
      urgency: item.remainingShelfDays <= 2 ? "高" : "中",
      issue: `在架 ${item.onHand} 件，按 AI 预测日销 ${item.predictedDaily} 件预计可售 ${item.daysOfSupplyOnHand} 天，当前批次仅剩 ${item.remainingShelfDays} 天保质期。`,
      discountPlan:
        item.remainingShelfDays <= 1
          ? "17:00 后 8 折、20:00 后 6.5 折梯度出清，收银台贴临期特惠签"
          : "第 2 件半价（约 7.5 折），优先陈列于低温柜视线齐平层",
      bundleSuggestion: isYogurt
        ? "绑定「现磨美式咖啡/三明治」推早餐元气套餐立减 ¥3，借 A 类高频引流去化"
        : isNoodle
        ? "午餐时段搭配「三得利乌龙茶」推满 ¥20 减 ¥3 套餐，加速当日消化"
        : "与 A 类高频饮品组合立减 ¥2，避免跨日过期报损",
      expectedRecovery: `预计避免报损约 ¥${Math.round(
        Math.max(1, item.onHand * 0.45) * 5
      )}`,
    };
  });

  const executiveSummary = `按 ${effective.basisLabel}，今日建议补货 ${effective.orderSkuCount} 个 SKU 共 ${effective.totalCases} 箱（${effective.totalUnits} 件，成本 ¥${effective.totalOrderCost}，相比银豹参考公式 ${effective.deltaCases >= 0 ? `+${effective.deltaCases}` : effective.deltaCases} 箱）；识别 ${stockoutItems.length} 项断货高危，在途拦截 ${blockedItems.length} 项防重复下单。`;

  const topOrderLines = effective.items
    .filter((r) => r.suggestedCases > 0)
    .map(
      (r) =>
        `- **${r.name}**（${r.skuCode}）：AI 建议 **${r.suggestedCases} 箱**（${r.suggestedUnits} 件，¥${r.orderCost}；公式参考 ${r.formulaCases} 箱）`
    )
    .join("\n");

  const wecomMarkdown = [
    `# ${state.storeName} · 每日 AI 智能补货晨报`,
    `> 口径：**${effective.basisLabel}**`,
    `> 气象：${effective.weatherSummary}`,
    ``,
    `## 🚨 高危断货红警（${stockoutItems.length} 项）`,
    ...(stockoutItems.length > 0
      ? stockoutItems.map(
          (i) =>
            `- **${i.name}**：在架 ${i.onHand} 件 / 在途 ${i.inTransit} 件（AI 日测 ${i.predictedDaily} 件），建议订 **${i.suggestedCases} 箱**`
        )
      : ["- 当前无高危断货商品"]),
    ``,
    `## 🛡️ 在途拦截战果（防重复下单）`,
    ...(blockedItems.length > 0
      ? blockedItems.map(
          (i) =>
            `- **${i.name}**：在途 **${i.inTransit} 件**（${i.eta}），已拦截误订 **${i.inTransitSavedCases} 箱**（省 ¥${i.inTransitSavedCost}）`
        )
      : ["- 暂无在途拦截项"]),
    ``,
    `## 📦 今日 AI 预测订货汇总（${effective.totalCases} 箱 / ¥${effective.totalOrderCost}）`,
    topOrderLines || "- 今日库存充足，AI 建议无需下单",
    ``,
    `## ⏳ 临期出清动作（${clearanceActions.length} 项）`,
    ...(clearanceActions.length > 0
      ? clearanceActions.map(
          (c) => `- **${c.skuName}**：${c.discountPlan}；${c.bundleSuggestion}`
        )
      : ["- 当前无临期积压风险"]),
  ].join("\n");

  const steps: AgentStepOutput[] = [
    {
      stepId: "agent-1",
      agentName: "Agent 1 · 断货与报损归因专家",
      role: "基于 AI 真实气象预测口径核查断货、在途防重与报损",
      status: "fallback",
      durationMs: 18,
      summary: executiveSummary,
      highlights: [
        `AI 主口径建议订货 ${effective.totalCases} 箱 / ¥${effective.totalOrderCost}（较银豹参考公式 ${effective.deltaCases >= 0 ? `+${effective.deltaCases}` : effective.deltaCases} 箱）`,
        `标红 ${stockoutItems.length} 个断货高危 SKU，在途拦截 ${blockedItems.length} 项防压仓`,
        `结合近 30 天 ${state.wastes.length} 笔报损记录严控极短保鲜食`,
      ],
    },
    {
      stepId: "agent-2",
      agentName: "Agent 2 · 临期出清与促销策略师",
      role: "结合 AI 预测动销识别临期风险并生成促销套餐",
      status: "fallback",
      durationMs: 12,
      summary: `扫描全店保质期批次，识别 ${clearanceActions.length} 个需重点去化商品并生成动态出清方案。`,
      highlights: clearanceActions.map(
        (c) => `${c.skuName}（${c.urgency}急）：${c.discountPlan}`
      ),
    },
    {
      stepId: "agent-3",
      agentName: "Agent 3 · 企微/飞书晨报播报员",
      role: "以 AI 预测主口径输出每日 08:00 晨报推送卡片",
      status: "fallback",
      durationMs: 9,
      summary: `已按 AI 真实气象预测口径生成晨报卡片（共 ${effective.totalCases} 箱 / ¥${effective.totalOrderCost}），支持定时或一键推送飞书/企微。`,
      highlights: [
        `采购总成本 ¥${effective.totalOrderCost}，已标注与银豹参考公式差异`,
        `已适配飞书原生卡片分段渲染，无裸露符号`,
      ],
    },
  ];

  return {
    mode: "deterministic_fallback",
    modelUsed: "deterministic-engine-fallback",
    generatedAt: now,
    warningMessage,
    steps,
    executiveSummary,
    skuInsights,
    clearanceActions,
    wecomBriefing: {
      title: `${state.storeName} · 每日 AI 补货晨报`,
      markdown: wecomMarkdown,
    },
  };
}

export async function runDeepSeekMultiAgentWorkflow(
  state: StoreState,
  summary: EngineSummary,
  options?: LlmConfigInput & { aiComparison?: AiForecastComparisonResult | null }
): Promise<MultiAgentWorkflowResult> {
  const config = resolveLlmConfig(options);
  const aiComparison = options?.aiComparison ?? null;
  const effective = buildEffectiveMetrics(summary, aiComparison);

  if (!config.apiKey) {
    return buildDeterministicFallback(
      state,
      summary,
      aiComparison,
      "未检测到 API Key，当前已使用本地策略引擎按 AI 气象预测口径生成结果。点击左侧「配置 API (OpenAI/Anthropic)」填入 Key 即可启用实时多 Agent 推理。"
    );
  }

  try {
    // ========== Step 1: Agent 1 断货与报损归因专家（以 AI 气象预测为主口径） ==========
    const t1 = Date.now();
    const agent1Data = await callLlmJson<{
      executiveSummary: string;
      highlights: string[];
      skuInsights: Array<{ skuCode: string; reason: string; riskTip: string }>;
    }>({
      config,
      systemPrompt: `你是便利店供应链「断货与报损归因专家（Agent 1）」，请严格以 json 格式输出。
严格遵守规则：
1. 你必须严格以「AI 真实气象预测主口径（suggestedCases、orderCost、predictedDaily、totals）」为最终推荐数字出具结论，银豹公式（formulaCases）仅作为对比参考！严禁错用公式总数替代 AI 预测总数。
2. 明确指出今日真实天气对 AI 预测的影响、相比银豹参考公式调整了多少箱、哪些 SKU 触发了在途拦截防重、哪些是高危断货以及历史报损控量理由。
3. 中文引号请一律使用「」，严禁在 JSON 字符串值内部使用英文双引号。
4. skuInsights 仅输出重点 SKU（需补货、断货高危、在途拦截、临期或与公式有差异的 SKU，最多 8 条）。
5. 只输出合法 JSON，格式：
{
  "executiveSummary": "2句话店长晨会级总结（必须报出 AI 主口径总箱数与总成本及相对公式调整）",
  "highlights": ["核心发现1", "核心发现2", "核心发现3"],
  "skuInsights": [{ "skuCode": "SKU-xxxx", "reason": "简洁补货/控量理由(35字内)", "riskTip": "一句话风控提醒(30字内)" }]
}`,
      userPrompt: JSON.stringify({
        storeName: state.storeName,
        primaryDataBasis: effective.basisLabel,
        realWeatherSummary: effective.weatherSummary,
        aiOverallRationale: aiComparison?.overallRationale || "",
        totalsPrimaryAi: {
          orderSkuCount: effective.orderSkuCount,
          totalCases: effective.totalCases,
          totalUnits: effective.totalUnits,
          totalOrderCost: effective.totalOrderCost,
          formulaReferenceTotalCases: effective.formulaTotalCases,
          deltaCasesVsFormula: effective.deltaCases,
          inTransitBlockedCount: summary.inTransitBlockedCount,
          inTransitSavedCost: summary.inTransitSavedCost,
        },
        wasteHistory: state.wastes.slice(0, 30),
        totalSkuCount: effective.items.length,
        skus: [...effective.items]
          .sort((a, b) => {
            const scoreA =
              (a.isStockoutHighRisk ? 4 : 0) +
              (a.isExpiryRisk ? 2 : 0) +
              (a.abc === "A" ? 1 : 0);
            const scoreB =
              (b.isStockoutHighRisk ? 4 : 0) +
              (b.isExpiryRisk ? 2 : 0) +
              (b.abc === "A" ? 1 : 0);
            if (scoreB !== scoreA) return scoreB - scoreA;
            return b.orderCost - a.orderCost;
          })
          .slice(0, 40),
      }),
    });
    const d1 = Date.now() - t1;

    // ========== Step 2: Agent 2 临期出清与组合促销策略师 ==========
    const t2 = Date.now();
    const clearanceCandidates = effective.items.filter(
      (r) =>
        r.isExpiryRisk ||
        (r.wasteCount30d > 0 && r.onHand >= 4) ||
        r.remainingShelfDays <= 3
    );

    const agent2Data = await callLlmJson<{
      summary: string;
      highlights: string[];
      clearanceActions: AiClearanceAction[];
    }>({
      config,
      systemPrompt: `你是便利店「临期出清与组合营销策略师（Agent 2）」，请严格以 json 格式输出。
你会接收 Agent 1 基于 AI 真实气象预测的诊断摘要和门店临期/高报损风险 SKU 列表，制定贴合今日天气（如雨天热食/热饮、晴热冷饮套餐）的分时段折扣与组合套餐方案。
中文引号请一律使用「」，严禁在 JSON 字符串值内使用英文双引号。
只输出合法 JSON，格式：
{
  "summary": "一句话策略总览",
  "highlights": ["策略要点1", "策略要点2"],
  "clearanceActions": [
    {
      "skuCode": "SKU-xxxx",
      "skuName": "商品名",
      "urgency": "高" | "中",
      "issue": "风险描述",
      "discountPlan": "分时段折扣方案",
      "bundleSuggestion": "与店内高频品组合套餐建议",
      "expectedRecovery": "预计挽回损失估算(如 预计挽回约 ¥80)"
    }
  ]
}`,
      userPrompt: JSON.stringify({
        realWeatherSummary: effective.weatherSummary,
        agent1ExecutiveSummary: agent1Data.executiveSummary,
        clearanceCandidates: clearanceCandidates.slice(0, 20),
        highFreqBundleItems: effective.items
          .filter((r) => r.abc === "A")
          .slice(0, 15)
          .map((r) => ({ skuCode: r.skuCode, name: r.name })),
      }),
    });
    const d2 = Date.now() - t2;

    // ========== Step 3: Agent 3 企微/飞书晨报播报员 ==========
    const t3 = Date.now();
    const agent3Data = await callLlmJson<{
      title: string;
      summary: string;
      highlights: string[];
      markdown: string;
    }>({
      config,
      systemPrompt: `你是便利店「企微/飞书晨报播报员（Agent 3）」，请严格以 json 格式输出。
请严格基于「AI 真实气象预测主口径」汇总前两位 Agent 的结论与订货明细，撰写一份店长每天早上 8 点在飞书/企微里 15 秒就能看懂的晨报（含：今日真实天气与 AI 相对公式优化说明、高危断货红警、在途拦截防重战果、今日 AI 订货汇总、临期出清动作）。
中文引号请一律使用「」，markdown 中的换行必须写成 \\n，严禁在 JSON 字符串值内出现未转义英文双引号。
只输出合法 JSON，格式：
{
  "title": "晨报标题",
  "summary": "一句话播报摘要",
  "highlights": ["播报亮点1", "播报亮点2"],
  "markdown": "完整的 Markdown 文本"
}`,
      userPrompt: JSON.stringify({
        storeName: state.storeName,
        primaryDataBasis: effective.basisLabel,
        realWeatherSummary: effective.weatherSummary,
        totalsPrimaryAi: {
          orderSkuCount: effective.orderSkuCount,
          totalCases: effective.totalCases,
          totalUnits: effective.totalUnits,
          totalOrderCost: effective.totalOrderCost,
          formulaReferenceTotalCases: effective.formulaTotalCases,
          deltaCasesVsFormula: effective.deltaCases,
          inTransitSavedCost: summary.inTransitSavedCost,
        },
        agent1Summary: agent1Data.executiveSummary,
        agent1Highlights: agent1Data.highlights,
        agent2Actions: agent2Data.clearanceActions,
        orderLines: effective.items
          .filter((r) => r.suggestedCases > 0)
          .map((r) => ({
            skuCode: r.skuCode,
            name: r.name,
            aiCases: r.suggestedCases,
            formulaReferenceCases: r.formulaCases,
            units: r.suggestedUnits,
            cost: r.orderCost,
          })),
      }),
    });
    const d3 = Date.now() - t3;

    const skuInsightsMap: Record<string, AiReplenishInsight> = {};
    for (const item of agent1Data.skuInsights || []) {
      skuInsightsMap[item.skuCode] = item;
    }

    const steps: AgentStepOutput[] = [
      {
        stepId: "agent-1",
        agentName: "Agent 1 · 断货与报损归因专家",
        role: "以 AI 真实气象预测为主口径核查断货、在途防重与报损",
        status: "completed",
        durationMs: d1,
        summary: agent1Data.executiveSummary,
        highlights: agent1Data.highlights || [],
      },
      {
        stepId: "agent-2",
        agentName: "Agent 2 · 临期出清与促销策略师",
        role: "结合今日气象与 AI 动销生成梯度折扣与组合套餐",
        status: "completed",
        durationMs: d2,
        summary: agent2Data.summary,
        highlights: agent2Data.highlights || [],
      },
      {
        stepId: "agent-3",
        agentName: "Agent 3 · 企微/飞书晨报播报员",
        role: "按 AI 预测口径汇总订货与风控，输出每日 08:00 晨报",
        status: "completed",
        durationMs: d3,
        summary: agent3Data.summary,
        highlights: agent3Data.highlights || [],
      },
    ];

    return {
      mode: "deepseek_live",
      modelUsed: `${config.protocol === "anthropic" ? "Anthropic" : "OpenAI"} · ${config.model}`,
      generatedAt: new Date().toISOString(),
      steps,
      executiveSummary: agent1Data.executiveSummary,
      skuInsights: skuInsightsMap,
      clearanceActions: agent2Data.clearanceActions || [],
      wecomBriefing: {
        title: agent3Data.title || `${state.storeName} · 每日 AI 智能补货晨报`,
        markdown: agent3Data.markdown,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "大模型调用异常";
    return buildDeterministicFallback(
      state,
      summary,
      aiComparison,
      `大模型实时调用失败，已自动降级为本地策略引擎（AI 口径）：${msg}`
    );
  }
}
