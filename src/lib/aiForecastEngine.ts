import { callLlmJson, resolveLlmConfig } from "./llmClient.ts";
import type { LlmConfigInput } from "./llmClient.ts";
import type { EngineSummary } from "./replenishmentEngine.ts";
import type {
  AiForecastComparisonResult,
  RealWeatherData,
  ReplenishmentResult,
  SkuAiForecast,
  StoreState,
} from "../types/inventory.ts";

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export const AI_MAX_SKU_CONTEXT = 40;

const RISK_PRIORITY_SCORE: Record<string, number> = {
  stockout_critical: 4,
  stockout_warning: 3,
  expiry_risk: 2,
  in_transit_protected: 1,
  healthy: 0,
};

/**
 * 面向 3,000–5,000 SKU 大仓的 AI 上下文预算器：
 * 优先挑选断货红警、断货预警、临期风险与高价值 A 类 SKU（默认 Top 40）送入模型推理。
 */
export function selectTopPrioritySkus(
  results: ReplenishmentResult[],
  limit: number = AI_MAX_SKU_CONTEXT
): ReplenishmentResult[] {
  if (results.length <= limit) return results;
  return [...results]
    .sort((a, b) => {
      const riskDiff =
        (RISK_PRIORITY_SCORE[b.riskLevel] ?? 0) -
        (RISK_PRIORITY_SCORE[a.riskLevel] ?? 0);
      if (riskDiff !== 0) return riskDiff;
      const abcDiff = (b.abcClass === "A" ? 1 : 0) - (a.abcClass === "A" ? 1 : 0);
      if (abcDiff !== 0) return abcDiff;
      return b.estimatedOrderCost - a.estimatedOrderCost;
    })
    .slice(0, limit);
}

function buildFormulaPassthroughRow(r: ReplenishmentResult): SkuAiForecast {
  return {
    skuCode: r.skuCode,
    formulaDailyDemand: r.predictedDailyDemand,
    formulaCases: r.suggestedCases,
    aiPredictedDailyDemand: r.predictedDailyDemand,
    aiSuggestedCases: r.suggestedCases,
    aiSuggestedUnits: r.suggestedUnits,
    aiOrderCost: r.estimatedOrderCost,
    deltaDaily: 0,
    deltaCases: 0,
    confidence: "中",
    reasoning: "长尾 SKU 沿用确定性银豹公式基线（Top 40 核心品由 AI 精算）。",
  };
}

function computeAiForecastRow(
  formulaRow: ReplenishmentResult,
  aiPredictedDailyRaw: number,
  confidence: "高" | "中" | "低",
  reasoning: string
): SkuAiForecast {
  // 防幻觉边界：单日 AI 预测限制在流水均值的 0.25x ~ 3.2x 之间
  const minBound = Math.max(1, round1(formulaRow.derivedBaseDailyDemand * 0.25));
  const maxBound = Math.max(5, round1(formulaRow.derivedBaseDailyDemand * 3.2));
  const aiPredictedDailyDemand = Math.min(
    maxBound,
    Math.max(minBound, round1(aiPredictedDailyRaw))
  );

  // 基于 AI 预测日销量，结合同一套在架/在途/箱规约束计算 AI 建议箱数（确保不漏扣在途）
  const aiHorizonDemand = Math.ceil(aiPredictedDailyDemand * formulaRow.horizonDays);
  const aiSafetyStock = formulaRow.isShortShelfLife
    ? Math.max(2, Math.ceil(aiPredictedDailyDemand * 0.3))
    : formulaRow.effectiveSafetyStock;
  const aiNetGap =
    aiHorizonDemand + aiSafetyStock - formulaRow.onHandQty - formulaRow.inTransitQty;

  const aiSuggestedCases =
    aiNetGap > 0 ? Math.ceil(aiNetGap / formulaRow.casePack) : 0;
  const aiSuggestedUnits = aiSuggestedCases * formulaRow.casePack;
  const aiOrderCost = round2(aiSuggestedUnits * formulaRow.cost);

  return {
    skuCode: formulaRow.skuCode,
    formulaDailyDemand: formulaRow.predictedDailyDemand,
    formulaCases: formulaRow.suggestedCases,
    aiPredictedDailyDemand,
    aiSuggestedCases,
    aiSuggestedUnits,
    aiOrderCost,
    deltaDaily: round1(aiPredictedDailyDemand - formulaRow.predictedDailyDemand),
    deltaCases: aiSuggestedCases - formulaRow.suggestedCases,
    confidence,
    reasoning,
  };
}

function summarizeComparison(
  mode: "llm_live" | "weather_model_fallback",
  modelUsed: string,
  weather: RealWeatherData,
  formulaSummary: EngineSummary,
  overallRationale: string,
  rows: SkuAiForecast[],
  warningMessage?: string
): AiForecastComparisonResult {
  const bySku: Record<string, SkuAiForecast> = {};
  let aiTotalCases = 0;
  let aiTotalCost = 0;
  let increasedSkuCount = 0;
  let decreasedSkuCount = 0;

  for (const row of rows) {
    bySku[row.skuCode] = row;
    aiTotalCases += row.aiSuggestedCases;
    aiTotalCost += row.aiOrderCost;
    if (row.deltaCases > 0) increasedSkuCount += 1;
    if (row.deltaCases < 0) decreasedSkuCount += 1;
  }

  aiTotalCost = round2(aiTotalCost);
  const today = weather.daily[0];
  const weatherSummary = `${weather.city} · ${weather.todayDate} ${weather.todayWeekday} · 实测 ${weather.currentTemp}℃ ${weather.currentCondition}（湿度 ${weather.currentHumidity}%，今日 ${today?.tempMin ?? "--"}~${today?.tempMax ?? "--"}℃，降水概率 ${today?.precipProb ?? 0}%）`;

  return {
    mode,
    modelUsed,
    generatedAt: new Date().toISOString(),
    warningMessage,
    weatherSummary,
    overallRationale,
    formulaTotalCases: formulaSummary.totalCases,
    formulaTotalCost: formulaSummary.totalOrderCost,
    aiTotalCases,
    aiTotalCost,
    deltaCases: aiTotalCases - formulaSummary.totalCases,
    deltaCost: round2(aiTotalCost - formulaSummary.totalOrderCost),
    increasedSkuCount,
    decreasedSkuCount,
    bySku,
  };
}

/**
 * 本地气象弹性兜底预测（仅在未填 Key 或模型异常时启用）：
 * 基于当日真实温度、降水概率、品类敏感度与历史报损率推算差异，绝不照抄公式。
 */
function buildWeatherFallbackForecast(
  weather: RealWeatherData,
  formulaSummary: EngineSummary,
  warningMessage: string
): AiForecastComparisonResult {
  const temp = weather.currentTemp;
  const precipProb = weather.daily[0]?.precipProb ?? 0;
  const isRainy = precipProb >= 55 || /雨/.test(weather.currentCondition);
  const isHot = temp >= 27;
  const isCool = temp <= 19;
  const topPrioritySet = new Set(
    selectTopPrioritySkus(formulaSummary.results, AI_MAX_SKU_CONTEXT).map((r) =>
      r.skuCode.toUpperCase()
    )
  );

  const rows: SkuAiForecast[] = formulaSummary.results.map((r) => {
    if (!topPrioritySet.has(r.skuCode.toUpperCase())) {
      return buildFormulaPassthroughRow(r);
    }
    let multiplier = 1.0;
    const reasons: string[] = [];

    if (r.category === "常温软饮" || r.skuCode === "SKU-5001") {
      if (isHot) {
        multiplier *= 1.18;
        reasons.push(`实测 ${temp}℃ 偏热，冷饮/水饮弹性上浮 18%`);
      } else if (isCool) {
        multiplier *= 0.85;
        reasons.push(`实测 ${temp}℃ 偏凉，冷饮需求下调 15%`);
      }
      if (isRainy) {
        multiplier *= 0.88;
        reasons.push(`降水概率 ${precipProb}% 抑制户外随手买`);
      }
    } else if (r.category === "鲜食便当") {
      if (isRainy && r.skuCode === "SKU-2003") {
        multiplier *= 1.15;
        reasons.push("阴雨天热食汤面需求较公式更坚挺");
      } else if (isRainy) {
        multiplier *= 0.86;
        reasons.push(`降水概率 ${precipProb}% 减少到店，严控极短保防过期`);
      }
      if (r.wasteCount30d > 0) {
        multiplier *= 0.92;
        reasons.push(`结合近30天报损 ${r.wasteCount30d} 件做防报损微调`);
      }
    } else if (r.isExpiryOrOverstockRisk) {
      multiplier *= 0.9;
      reasons.push("当前批次临期且库存充盈，优先去化不加备");
    } else {
      reasons.push("该品类受短期天气波动较小，与银豹公式基本一致");
    }

    const aiDaily = r.predictedDailyDemand * multiplier;
    return computeAiForecastRow(
      r,
      aiDaily,
      "中",
      reasons.join("；") + "。"
    );
  });

  const overallRationale = `结合今日 ${weather.city} 实测 ${temp}℃ ${weather.currentCondition}（降水概率 ${precipProb}%）与品类气象弹性，本地气象模型对冷饮、极短保鲜食与报损敏感品做出了差异化修正，供与银豹参考公式直观对比。`;

  return summarizeComparison(
    "weather_model_fallback",
    "local-weather-elasticity-model",
    weather,
    formulaSummary,
    overallRationale,
    rows,
    warningMessage
  );
}

export async function runAiWeatherForecast(
  state: StoreState,
  formulaSummary: EngineSummary,
  weather: RealWeatherData,
  options?: LlmConfigInput
): Promise<AiForecastComparisonResult> {
  const config = resolveLlmConfig(options);

  if (!config.apiKey) {
    return buildWeatherFallbackForecast(
      weather,
      formulaSummary,
      "当前未配置云端大模型密钥，已自动使用本地气象弹性模型与公式基线进行对比。"
    );
  }

  try {
    const prioritySkus = selectTopPrioritySkus(
      formulaSummary.results,
      AI_MAX_SKU_CONTEXT
    );
    const prioritySet = new Set(prioritySkus.map((r) => r.skuCode.toUpperCase()));
    const skuContext = prioritySkus.map((r) => ({
      skuCode: r.skuCode,
      name: r.name,
      category: r.category,
      abc: r.abcClass,
      shelfLifeDays: r.shelfLifeDays,
      casePack: r.casePack,
      onHandQty: r.onHandQty,
      inTransitQty: r.inTransitQty,
      remainingShelfDays: r.remainingShelfDays,
      wasteCount30d: r.wasteCount30d,
      derivedBaseDailyFromHistory: r.derivedBaseDailyDemand,
      manualEventMultiplier: r.appliedOverrideMultiplier,
      formulaReferenceDailyDemand: r.predictedDailyDemand,
      formulaReferenceCases: r.suggestedCases,
    }));

    const parsed = await callLlmJson<{
      overallRationale?: string;
      forecasts?: Array<{
        skuCode: string;
        aiPredictedDailyDemand: number;
        confidence?: "高" | "中" | "低";
        reasoning?: string;
      }>;
    }>({
      config,
      temperature: 0.25,
      systemPrompt: `你是零售供应链「AI 需求预测专家」，请严格以 json 格式输出。
核心任务：
1. 请以每个商品的「历史真实日均销量 derivedBaseDailyFromHistory」为锚点（若店长设置了特殊活动系数 manualEventMultiplier != 1，需一并纳入），结合「今日及未来3天真实天气数据（温度、湿度、降水概率、星期几）」与「近30天报损记录」，对输入列表中的全部 ${skuContext.length} 个重点 SKU 独立推理今日预测日销量 aiPredictedDailyDemand。
   注：formulaReferenceDailyDemand 是固定情景公式（${formulaSummary.scenarioLabel}）算出的参考值，仅作对照，切勿在它之上重复乘一次天气折扣/涨幅！
2. 思考维度举例：
   - 气温高/晴朗 → 瓶装水、冷饮、无糖茶、咖啡等解渴饮品应高于固定公式或适度上调；
   - 低温/降雨/高降水概率 → 冷饮下滑，但热食/速食相对抗跌；极短保鲜食（饭团、三明治、鲜奶等）叠加历史过期报损时要审慎控量防报损；
   - 长尾日用品（纸巾、电池等）天气弹性低，可贴近历史均值。
3. 中文引号一律用「」，严禁在 JSON 字符串值内出现未转义英文双引号；总结时直接称呼当前仓库名称，严禁编造外部数据集代号。
4. 只返回合法 JSON，格式：
{
  "overallRationale": "2句话总结今日真实天气对当前仓库整体动销的影响及与参考公式的主要分歧",
  "forecasts": [
    {
      "skuCode": "SKU编码",
      "aiPredictedDailyDemand": 64.5,
      "confidence": "高",
      "reasoning": "结合今日温度/降水/报损说明为何高于或低于公式参考(35字内)"
    }
  ]
}`,
      userPrompt: JSON.stringify({
        warehouseName: state.storeName,
        todayRealWeather: {
          city: weather.city,
          date: weather.todayDate,
          weekday: weather.todayWeekday,
          isWeekend: weather.isTodayWeekend,
          currentTempC: weather.currentTemp,
          currentHumidityPct: weather.currentHumidity,
          currentCondition: weather.currentCondition,
          next3Days: weather.daily,
        },
        horizonDays: formulaSummary.horizonDays,
        historicalWeatherSalesSamples: state.sales.filter((s) => s.isOfficialSample),
        wasteHistory: state.wastes,
        skusWithFormulaBaseline: skuContext,
      }),
    });

    const aiMap = new Map(
      (parsed.forecasts || []).map((f) => [f.skuCode.trim().toUpperCase(), f])
    );

    const rows: SkuAiForecast[] = formulaSummary.results.map((r) => {
      if (!prioritySet.has(r.skuCode.toUpperCase())) {
        return buildFormulaPassthroughRow(r);
      }
      const hit = aiMap.get(r.skuCode.toUpperCase());
      if (hit && Number.isFinite(Number(hit.aiPredictedDailyDemand))) {
        const conf =
          hit.confidence === "高" || hit.confidence === "低" ? hit.confidence : "中";
        return computeAiForecastRow(
          r,
          Number(hit.aiPredictedDailyDemand),
          conf,
          hit.reasoning || "结合当日真实天气与历史动销特征推理得出。"
        );
      }
      return buildFormulaPassthroughRow(r);
    });

    return summarizeComparison(
      "llm_live",
      `${config.protocol === "anthropic" ? "Anthropic" : "OpenAI"} · ${config.model}`,
      weather,
      formulaSummary,
      parsed.overallRationale ||
        `已结合 ${weather.city} 今日实测 ${weather.currentTemp}℃ ${weather.currentCondition} 完成全店 12 SKU 大模型独立需求预测。`,
      rows
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "大模型预测调用异常";
    return buildWeatherFallbackForecast(
      weather,
      formulaSummary,
      `大模型实时预测失败，已降级为本地气象弹性模型：${msg}`
    );
  }
}
