"use client";

import React, { useState } from "react";
import { SCENARIOS } from "@/data/d03Seed";
import { LlmProtocol } from "@/lib/llmClient";
import { EngineSummary } from "@/lib/replenishmentEngine";
import {
  CopilotOverride,
  CopilotProposal,
  ScenarioKey,
  StoreState,
} from "@/types/inventory";
import {
  ArrowRight,
  Check,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";

interface CopilotBarProps {
  state: StoreState;
  scenario: ScenarioKey;
  horizonDays: number;
  activeOverrides: CopilotOverride[];
  llmProtocol: LlmProtocol;
  llmBaseUrl: string;
  apiKey: string;
  model: string;
  onApplyProposal: (
    overrides: CopilotOverride[],
    recommendedScenario?: ScenarioKey
  ) => void;
  onClearOverrides: () => void;
  onNotify: (text: string, isError?: boolean) => void;
}

const QUICK_PROMPTS = [
  "明天台风但园区有大型招聘会，咖啡和鲜食怎么调？",
  "周末高温 33℃ 且旁边楼搞活动，冷饮和瓶装水备足",
  "下周暴雨放假，重点压低鲜食便当防过期报损",
];

/**
 * 遵循 DESIGN.md：product-tile-dark (#272729) 全幅深色区块，
 * 零圆角、零装饰渐变、零阴影，与浅色羊皮纸区块形成 Apple 经典明暗交替节奏。
 */
export function CopilotBar({
  state,
  scenario,
  horizonDays,
  activeOverrides,
  llmProtocol,
  llmBaseUrl,
  apiKey,
  model,
  onApplyProposal,
  onClearOverrides,
  onNotify,
}: CopilotBarProps) {
  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{
    proposal: CopilotProposal;
    beforeSummary: EngineSummary;
    afterSummary: EngineSummary;
  } | null>(null);

  const handleSubmit = async (customText?: string) => {
    const query = (customText ?? instruction).trim();
    if (!query) return;
    setInstruction(query);
    setLoading(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (apiKey) headers["x-llm-key"] = apiKey;

      const res = await fetch("/api/copilot", {
        method: "POST",
        headers,
        body: JSON.stringify({
          instruction: query,
          state,
          scenario,
          horizonDays,
          currentOverrides: activeOverrides,
          llmProtocol,
          llmBaseUrl,
          model,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "副驾驶解析失败", true);
        return;
      }
      setPreview(data);
    } catch {
      onNotify("副驾驶请求失败，请检查网络", true);
    } finally {
      setLoading(false);
    }
  };

  const diffRows = preview
    ? preview.afterSummary.results
        .map((after) => {
          const before = preview.beforeSummary.results.find(
            (b) => b.skuCode === after.skuCode
          );
          if (!before) return null;
          if (
            before.suggestedCases === after.suggestedCases &&
            before.predictedDailyDemand === after.predictedDailyDemand
          ) {
            return null;
          }
          return {
            skuCode: after.skuCode,
            name: after.name,
            beforeCases: before.suggestedCases,
            afterCases: after.suggestedCases,
            multiplier: after.appliedOverrideMultiplier,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
    : [];

  return (
    <section className="w-full bg-[#272729] text-white">
      <div className="mx-auto max-w-[1280px] px-6 py-8 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[12px] tracking-[-0.12px] text-[#2997ff]">
              DeepSeek 场景指令副驾驶
            </p>
            <h2 className="mt-1 text-[28px] leading-[1.14] font-semibold tracking-[-0.3px] text-white sm:text-[32px]">
              一句话应对突发客流与天气变化。
            </h2>
            <p className="mt-2 text-[14px] leading-[1.43] text-[#cccccc]">
              AI 仅输出受控系数（0.2×–3.0×），由银豹确定性公式试算并展示差值对比，经你确认后才生效。
            </p>
          </div>

          {activeOverrides.length > 0 && (
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#2a2a2c] px-4 py-1.5 text-[13px] text-white">
              <Sparkles className="h-3.5 w-3.5 text-[#2997ff]" />
              <span>已采纳 {activeOverrides.length} 项调参</span>
              <button
                onClick={onClearOverrides}
                className="ml-1 text-[#2997ff] hover:underline"
                title="清除已采纳的副驾驶调参"
              >
                清除
              </button>
            </div>
          )}
        </div>

        {/* Apple search-input 胶囊输入框 + primary pill CTA */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#82828b]" />
            <input
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit();
              }}
              placeholder="例如：明天台风但园区有大型招聘会，咖啡和鲜食怎么调？"
              className="h-[44px] w-full rounded-full border border-white/15 bg-[#1d1d20] pr-5 pl-11 text-[15px] text-[#ececee] placeholder:text-[#82828b]"
            />
          </div>
          <button
            onClick={() => handleSubmit()}
            disabled={loading || !instruction.trim()}
            className="apple-btn-primary inline-flex h-[44px] items-center justify-center gap-2 px-6 text-[15px] disabled:opacity-45"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loading ? "解析试算中…" : "解析并试算"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#cccccc]">快捷场景：</span>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => handleSubmit(q)}
              className="rounded-full border border-white/15 bg-[#2a2a2c] px-3.5 py-1.5 text-[12px] text-[#cccccc] transition hover:border-white/35 hover:text-white active:scale-95"
            >
              {q}
            </button>
          ))}
        </div>

        {/* 调整前 vs 调整后对比提案（surface-tile-2 #2a2a2c） */}
        {preview && (
          <div className="mt-6 rounded-[18px] border border-white/12 bg-[#2a2a2c] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-semibold text-[#2997ff]">
                    {preview.proposal.mode === "deepseek_live"
                      ? `DeepSeek · ${preview.proposal.modelUsed}`
                      : "本地规则解析兜底"}
                  </span>
                </div>
                <p className="mt-1 text-[17px] leading-[1.47] font-semibold text-white">
                  {preview.proposal.interpretation}
                </p>
                {preview.proposal.warningMessage && (
                  <p className="mt-1 text-[12px] text-[#cccccc]">
                    {preview.proposal.warningMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setPreview(null)}
                  className="inline-flex items-center gap-1 rounded-full border border-white/25 px-4 py-2 text-[14px] text-white transition hover:border-white/50 active:scale-95"
                >
                  <X className="h-3.5 w-3.5" />
                  放弃
                </button>
                <button
                  onClick={() => {
                    onApplyProposal(
                      preview.proposal.overrides,
                      preview.proposal.recommendedScenario
                    );
                    setPreview(null);
                    onNotify("已采纳副驾驶调参，全店预测与建议箱数已实时更新。");
                  }}
                  className="apple-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[14px]"
                >
                  <Check className="h-4 w-4" />
                  采纳此调整
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {preview.proposal.recommendedScenario && (
                <span className="rounded-full border border-[#2997ff]/40 px-3 py-1 text-[12px] text-[#2997ff]">
                  建议情景：{SCENARIOS[preview.proposal.recommendedScenario].shortLabel}
                </span>
              )}
              {preview.proposal.overrides.map((o, idx) => (
                <span
                  key={idx}
                  className="rounded-full border border-white/15 bg-[#252527] px-3 py-1 text-[12px] text-[#cccccc]"
                >
                  <strong className="font-semibold text-white">{o.targetKey}</strong> ×{" "}
                  {o.multiplier} · {o.reason}
                </span>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 lg:grid-cols-3">
              <div className="rounded-[12px] bg-[#252527] p-4 tabular-nums">
                <div className="text-[12px] text-[#cccccc]">全店建议订货变化</div>
                <div className="mt-1.5 flex items-center gap-2 text-[21px] font-semibold text-white">
                  <span>{preview.beforeSummary.totalCases} 箱</span>
                  <ArrowRight className="h-4 w-4 text-[#2997ff]" />
                  <span className="text-[#2997ff]">
                    {preview.afterSummary.totalCases} 箱
                  </span>
                </div>
                <div className="mt-1 text-[12px] text-[#cccccc]">
                  采购成本：¥{preview.beforeSummary.totalOrderCost} → ¥
                  {preview.afterSummary.totalOrderCost}
                </div>
              </div>

              <div className="lg:col-span-2">
                <div className="mb-2 text-[12px] text-[#cccccc]">
                  受影响 SKU 对比（共 {diffRows.length} 项）
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {diffRows.slice(0, 6).map((row) => (
                    <div
                      key={row.skuCode}
                      className="flex items-center justify-between rounded-[11px] bg-[#252527] px-3.5 py-2 text-[13px] tabular-nums"
                    >
                      <span className="truncate text-white">{row.name}</span>
                      <span className="ml-2 shrink-0 text-[#cccccc]">
                        {row.beforeCases}箱 →{" "}
                        <strong className="font-semibold text-[#2997ff]">
                          {row.afterCases}箱
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
