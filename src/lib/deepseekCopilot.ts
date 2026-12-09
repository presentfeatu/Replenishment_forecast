import { callLlmJson, resolveLlmConfig } from "./llmClient.ts";
import type { LlmConfigInput } from "./llmClient.ts";
import { clampMultiplier } from "./replenishmentEngine.ts";
import type {
  CopilotOverride,
  CopilotProposal,
  ScenarioKey,
  StoreState,
} from "../types/inventory.ts";

const VALID_SCENARIOS: ScenarioKey[] = [
  "normal_weekday",
  "sunny_weekend",
  "storm_weekday",
  "park_expo",
];

function sanitizeOverrides(
  rawOverrides: unknown,
  state: StoreState
): CopilotOverride[] {
  if (!Array.isArray(rawOverrides)) return [];
  const validSkuSet = new Set(state.skus.map((s) => s.skuCode.toUpperCase()));
  const validCategorySet = new Set(state.skus.map((s) => s.category));

  const cleaned: CopilotOverride[] = [];
  for (const item of rawOverrides) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const targetType =
      obj.targetType === "sku"
        ? "sku"
        : obj.targetType === "category"
        ? "category"
        : null;
    const targetKey = typeof obj.targetKey === "string" ? obj.targetKey.trim() : "";
    const multiplier = clampMultiplier(Number(obj.multiplier));
    const reason =
      typeof obj.reason === "string" && obj.reason.trim()
        ? obj.reason.trim().slice(0, 60)
        : "副驾驶场景调参";

    if (!targetType || !targetKey) continue;
    if (targetType === "sku" && !validSkuSet.has(targetKey.toUpperCase())) continue;
    if (targetType === "category" && !validCategorySet.has(targetKey)) continue;

    cleaned.push({
      targetType,
      targetKey: targetType === "sku" ? targetKey.toUpperCase() : targetKey,
      multiplier,
      reason,
    });
  }
  return cleaned;
}

function buildRuleFallbackProposal(
  instruction: string,
  state: StoreState,
  warningMessage: string
): CopilotProposal {
  const text = instruction.trim();
  const overrides: CopilotOverride[] = [];
  let recommendedScenario: ScenarioKey | undefined;

  const hasStorm = /台风|暴雨|大雨|雷雨/.test(text);
  const hasEvent = /展会|招聘会|峰会|活动|团建|考试|会议/.test(text);
  const hasWeekend = /周末|放假|节假日|周六|周日/.test(text);
  const hasHot = /高温|炎热|酷暑|大太阳/.test(text);

  if (hasStorm && !hasEvent) {
    recommendedScenario = "storm_weekday";
  } else if (hasEvent) {
    recommendedScenario = hasStorm ? "normal_weekday" : "park_expo";
  } else if (hasWeekend) {
    recommendedScenario = "sunny_weekend";
  }

  if (hasStorm && hasEvent) {
    overrides.push({
      targetType: "category",
      targetKey: "鲜食便当",
      multiplier: 0.75,
      reason: "台风抑制外出但活动有保底午餐，适度控鲜食防报损",
    });
    overrides.push({
      targetType: "category",
      targetKey: "现制饮品",
      multiplier: 1.5,
      reason: "室内招聘会/活动带动现磨咖啡刚需",
    });
    overrides.push({
      targetType: "category",
      targetKey: "常温软饮",
      multiplier: 1.25,
      reason: "活动人流集中补水需求提升",
    });
  } else {
    if (/咖啡|美式|提神|加班/.test(text)) {
      overrides.push({
        targetType: "sku",
        targetKey: "SKU-5001",
        multiplier: 1.6,
        reason: "场景明确提及咖啡/加班提神需求激增",
      });
    }
    if (/鲜食|便当|三明治|饭团|午餐/.test(text)) {
      const lower = /减|控|少|暴雨|台风|放假/.test(text);
      overrides.push({
        targetType: "category",
        targetKey: "鲜食便当",
        multiplier: lower ? 0.65 : 1.35,
        reason: lower ? "降低极短保鲜食订货以防过期报损" : "午高峰/活动带动鲜食需求上升",
      });
    }
    if (/水|冷饮|可乐|饮料|解渴/.test(text) || hasHot) {
      overrides.push({
        targetType: "category",
        targetKey: "常温软饮",
        multiplier: hasHot ? 1.45 : 1.3,
        reason: "饮品与高温解渴需求显著上浮",
      });
    }
    if (/酸奶|乳品|早餐/.test(text)) {
      overrides.push({
        targetType: "category",
        targetKey: "低温乳品",
        multiplier: 1.25,
        reason: "早餐/低温乳品需求上调",
      });
    }
  }

  if (overrides.length === 0) {
    overrides.push({
      targetType: "category",
      targetKey: "鲜食便当",
      multiplier: hasStorm ? 0.6 : 1.15,
      reason: "按门店日常波动微调高频鲜食系数",
    });
  }

  return {
    mode: "rule_fallback",
    modelUsed: "local-rule-parser",
    instruction: text,
    interpretation: `已基于本地规则解析指令「${text}」，生成 ${overrides.length} 项受控系数建议${
      recommendedScenario ? `并建议切换情景` : ""
    }，供店长核对调整前后差值后决定是否采纳。`,
    recommendedScenario,
    overrides: sanitizeOverrides(overrides, state),
    actionNote: "请重点核对极短保鲜食箱数变化，确认无误后再点击「采纳此调整」。",
    warningMessage,
  };
}

export async function runDeepSeekCopilot(
  instruction: string,
  state: StoreState,
  currentScenario: ScenarioKey,
  options?: LlmConfigInput
): Promise<CopilotProposal> {
  const cleanInstruction = instruction.trim();
  const config = resolveLlmConfig(options);

  if (!config.apiKey) {
    return buildRuleFallbackProposal(
      cleanInstruction,
      state,
      "未配置 API Key，当前使用本地规则解析器生成建议（在左侧「API 配置」填入 OpenAI / Anthropic 协议 URL 与 Key 后将启用实时大模型解析）。"
    );
  }

  try {
    const categories = Array.from(new Set(state.skus.map((s) => s.category)));
    const skuCatalog = state.skus.map((s) => ({
      skuCode: s.skuCode,
      name: s.name,
      category: s.category,
      isShortShelfLife: s.isShortShelfLife,
    }));

    const parsed = await callLlmJson<{
      interpretation?: string;
      recommendedScenario?: string;
      overrides?: unknown;
      actionNote?: string;
    }>({
      config,
      temperature: 0.2,
      systemPrompt: `你是便利店智能补货系统的「AI 场景指令副驾驶」，请严格以 json 格式输出。
你的职责是将店长的自然语言突发经营场景解析为「受控的预测系数覆盖建议」，交由确定性银豹引擎重算，绝不自己编造箱数。
规则：
1. targetType 只能是 "category" 或 "sku"，targetKey 必须严格取自提供的品类列表或 SKU 列表。
2. multiplier 必须在 0.2 到 3.0 之间（如 0.75 表示下调 25%，1.4 表示上调 40%）。
3. recommendedScenario 可选，只能是 "normal_weekday" | "sunny_weekend" | "storm_weekday" | "park_expo" 之一，无需切换时省略。
4. 只返回合法 JSON：
{
  "interpretation": "一句话说明你对店长场景的理解",
  "recommendedScenario": "可选情景key",
  "overrides": [
    { "targetType": "category" | "sku", "targetKey": "精确名称或编码", "multiplier": 1.3, "reason": "简短理由(25字内)" }
  ],
  "actionNote": "一句门店实操提醒"
}`,
      userPrompt: JSON.stringify({
        currentScenario,
        instruction: cleanInstruction,
        categories,
        skuCatalog,
      }),
    });

    const recommendedScenario = VALID_SCENARIOS.includes(
      parsed.recommendedScenario as ScenarioKey
    )
      ? (parsed.recommendedScenario as ScenarioKey)
      : undefined;

    return {
      mode: "deepseek_live",
      modelUsed: `${config.protocol === "anthropic" ? "Anthropic" : "OpenAI"} · ${config.model}`,
      instruction: cleanInstruction,
      interpretation:
        parsed.interpretation || `已解析场景指令「${cleanInstruction}」`,
      recommendedScenario,
      overrides: sanitizeOverrides(parsed.overrides, state),
      actionNote: parsed.actionNote || "请核对调整前后差值，确认后点击「采纳此调整」。",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "大模型调用异常";
    return buildRuleFallbackProposal(
      cleanInstruction,
      state,
      `大模型副驾驶调用失败，已降级为本地规则解析：${msg}`
    );
  }
}
