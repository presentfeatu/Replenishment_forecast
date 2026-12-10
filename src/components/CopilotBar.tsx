"use client";

import React, { useState } from "react";
import { SCENARIOS } from "@/data/d03Seed";
import { LlmProtocol } from "@/lib/llmClient";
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
  onQuotaUpdate?: (quota: {
    unlimited: boolean;
    forecast: { used: number; limit: number; remaining: number };
    agents: { used: number; limit: number; remaining: number };
    copilot: { used: number; limit: number; remaining: number };
  }) => void;
  embedded?: boolean;
}

const QUICK_PROMPTS = [
  {
    label: "台风 + 园区活动",
    text: "明天台风但园区有大型招聘会，咖啡和鲜食怎么调？",
  },
  {
    label: "33℃ 高温备足冷饮",
    text: "周末高温 33℃ 且旁边楼搞活动，冷饮和瓶装水备足",
  },
  {
    label: "暴雨放假压低鲜食",
    text: "下周暴雨放假，重点压低鲜食便当防过期报损",
  },
];

interface SummarySnapshot {
  totalCases: number;
  totalOrderCost: number;
  stockoutCriticalCount: number;
}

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
  onQuotaUpdate,
  embedded = false,
}: CopilotBarProps) {
  const [instruction, setInstruction] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<{
    proposal: CopilotProposal;
    beforeSummary: SummarySnapshot;
    afterSummary: SummarySnapshot;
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
      if (data.quota && onQuotaUpdate) {
        onQuotaUpdate(data.quota);
      }
      if (!res.ok) {
        onNotify(data.error || "突发场景解析失败", true);
        return;
      }
      setPreview(data);
    } catch {
      onNotify("突发场景请求失败，请检查网络", true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={
        embedded
          ? "border-t border-[#29292e] pt-3.5"
          : "rounded-[10px] border border-[#29292e] bg-[#161618] p-4"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#ceff00]" />
          <span className="text-xs font-semibold text-[#ececee]">
            追加特殊情况（一句话微调品类/单品系数）
          </span>
          <span className="rounded bg-[#232327] px-2 py-0.5 font-mono text-[10px] text-[#82828b]">
            0.2×–3.0× 受控试算
          </span>
        </div>

        {activeOverrides.length > 0 && (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#ceff00]/35 bg-[#ceff00]/10 px-2.5 py-0.5 text-[11px] text-[#ceff00]">
            <span>已生效 {activeOverrides.length} 条调参</span>
            <button
              type="button"
              onClick={onClearOverrides}
              className="underline hover:text-[#ececee]"
            >
              清除
            </button>
          </div>
        )}
      </div>

      {/* 单行紧凑指令输入 + 试算按钮 */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void handleSubmit();
          }}
          placeholder="输入突发情况，如：明天台风但园区有活动，咖啡和鲜食怎么调？"
          className="gd-input h-9 flex-1 px-3 text-xs"
        />
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={loading || !instruction.trim()}
          className="gd-btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-4 text-xs disabled:opacity-45"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {loading ? "试算中…" : "试算调整"}
        </button>
      </div>

      {/* 快捷场景标签 */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-[#82828b]">常用场景:</span>
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => void handleSubmit(q.text)}
            className="rounded-[6px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1 text-[#a0a0a8] transition hover:border-[#ceff00]/50 hover:text-[#ececee]"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* 试算对比预览卡 */}
      {preview && (
        <div className="mt-4 rounded-[10px] border border-[#ceff00]/35 bg-[#1d1d20] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#ceff00]">
                SIMULATION PREVIEW //{" "}
                {preview.proposal.mode === "deepseek_live"
                  ? preview.proposal.modelUsed
                  : "规则试算"}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#ececee]">
                {preview.proposal.interpretation}
              </p>
              {preview.proposal.recommendedScenario && (
                <div className="mt-1 text-[11px] text-[#a0a0a8]">
                  建议切换情景：
                  <strong className="text-[#ceff00]">
                    {SCENARIOS[preview.proposal.recommendedScenario]?.label}
                  </strong>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="rounded p-1 text-[#82828b] hover:bg-[#26262a] hover:text-[#ececee]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 调整前后总箱数与成本对比 */}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-[8px] border border-[#29292e] bg-[#161618] px-3 py-2 text-xs">
              <span className="text-[#82828b]">建议总箱数：</span>
              <span className="font-mono text-[#a0a0a8] tabular-nums">
                {preview.beforeSummary.totalCases} 箱
              </span>
              <ArrowRight className="mx-1.5 inline h-3 w-3 text-[#82828b]" />
              <strong className="font-mono text-[#ceff00] tabular-nums">
                {preview.afterSummary.totalCases} 箱
              </strong>
            </div>
            <div className="rounded-[8px] border border-[#29292e] bg-[#161618] px-3 py-2 text-xs">
              <span className="text-[#82828b]">采购预估额：</span>
              <span className="font-mono text-[#a0a0a8] tabular-nums">
                ¥{preview.beforeSummary.totalOrderCost}
              </span>
              <ArrowRight className="mx-1.5 inline h-3 w-3 text-[#82828b]" />
              <strong className="font-mono text-[#ececee] tabular-nums">
                ¥{preview.afterSummary.totalOrderCost}
              </strong>
            </div>
          </div>

          {preview.proposal.overrides.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {preview.proposal.overrides.map((ov, i) => (
                <span
                  key={i}
                  className="rounded border border-[#29292e] bg-[#161618] px-2 py-0.5 font-mono text-[11px] text-[#d4d4d8]"
                >
                  {ov.targetKey} ×{ov.multiplier}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#29292e] pt-3">
            <button
              type="button"
              onClick={() => setPreview(null)}
              className="gd-btn-secondary px-3 py-1.5 text-xs"
            >
              放弃
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyProposal(
                  preview.proposal.overrides,
                  preview.proposal.recommendedScenario
                );
                setPreview(null);
                onNotify("已采纳突发场景调参并重算全仓建议箱数。");
              }}
              className="gd-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs"
            >
              <Check className="h-3.5 w-3.5" />
              采纳并生效
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
