"use client";

import React, { useState } from "react";
import { MultiAgentWorkflowResult } from "@/types/inventory";
import {
  Bot,
  CheckCircle2,
  Copy,
  Loader2,
  MessageSquareShare,
  Play,
  Send,
  Sparkles,
  Tag,
} from "lucide-react";

interface AgentsPanelProps {
  workflow: MultiAgentWorkflowResult | null;
  running: boolean;
  onRunAgents: () => void;
  webhookUrl: string;
  onNotifyResult: (msg: string, isError?: boolean) => void;
}

export function AgentsPanel({
  workflow,
  running,
  onRunAgents,
  webhookUrl,
  onNotifyResult,
}: AgentsPanelProps) {
  const [pushing, setPushing] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyBriefing = async () => {
    if (!workflow) return;
    await navigator.clipboard.writeText(workflow.wecomBriefing.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePushWebhook = async () => {
    if (!workflow) return;
    setPushing(true);
    try {
      const res = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl,
          title: workflow.wecomBriefing.title,
          markdown: workflow.wecomBriefing.markdown,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotifyResult(data.error || "推送失败", true);
      } else {
        onNotifyResult(data.message || "推送完成");
      }
    } catch {
      onNotifyResult("网络异常，推送失败", true);
    } finally {
      setPushing(false);
    }
  };

  if (!workflow) {
    return (
      <div className="apple-card flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#f5f5f7] text-[#0066cc]">
          <Bot className="h-6 w-6" />
        </div>
        <h3 className="text-[28px] leading-[1.14] font-semibold tracking-[-0.2px] text-[#1d1d1f]">
          启动 DeepSeek 三步多 Agent 协同诊断
        </h3>
        <p className="mt-3 max-w-xl text-[15px] leading-[1.47] text-[#7a7a7a]">
          依次调度「断货与报损归因专家」→「临期出清策略师」→「企微晨报播报员」，严格基于银豹确定性算量结果输出可执行门店行动方案。
        </p>
        <button
          onClick={onRunAgents}
          disabled={running}
          className="apple-btn-primary mt-6 inline-flex items-center gap-2 px-7 py-3 text-[16px] disabled:opacity-50"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {running ? "多 Agent 协同推理中…" : "运行三步多 Agent 工作流"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 状态条（无装饰色块，保持克制灰白 + Action Blue） */}
      <div className="apple-card flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-[14px]">
        <div className="flex items-center gap-2.5 text-[#1d1d1f]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#0066cc]" />
          <span>
            {workflow.mode === "deepseek_live" ? (
              <>
                <strong className="font-semibold">DeepSeek 实时多 Agent 推理已完成</strong>
                <span className="ml-2 text-[#7a7a7a]">模型：{workflow.modelUsed}</span>
              </>
            ) : (
              <span className="text-[#333333]">{workflow.warningMessage}</span>
            )}
          </span>
        </div>
        <button
          onClick={onRunAgents}
          disabled={running}
          className="apple-btn-secondary inline-flex items-center gap-1.5 px-4 py-1.5 text-[14px] disabled:opacity-50"
        >
          {running ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          重新推理
        </button>
      </div>

      {/* 三步 Agent 流水线卡片（固定等高，内部滚动防止页面过长） */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {workflow.steps.map((step, idx) => (
          <div key={step.stepId} className="apple-card flex h-[310px] flex-col p-5">
            <div className="flex shrink-0 items-start justify-between gap-3">
              <div>
                <span className="text-[12px] font-semibold text-[#0066cc]">
                  STEP 0{idx + 1}
                </span>
                <h4 className="mt-1 text-[16px] leading-[1.24] font-semibold text-[#1d1d1f]">
                  {step.agentName}
                </h4>
                <p className="mt-1 text-[12px] text-[#7a7a7a]">{step.role}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#f5f5f7] px-2.5 py-1 text-[12px] text-[#333333] tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0066cc]" />
                {step.durationMs}ms
              </span>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto pr-1">
              <p className="text-[13px] leading-[1.5] text-[#333333]">
                {step.summary}
              </p>

              <ul className="mt-3 space-y-2 border-t border-[#f0f0f0] pt-3">
                {step.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[12px] leading-[1.45] text-[#333333]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0066cc]" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      {/* 下半区：临期出清方案 + 深色企微晨报卡片（固定等高 460px，内部滚动） */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="apple-card flex h-[460px] flex-col p-6 lg:col-span-3">
          <div className="mb-4 flex shrink-0 items-center justify-between">
            <div>
              <h3 className="text-[20px] leading-[1.19] font-semibold text-[#1d1d1f]">
                临期 / 短保动态出清方案
              </h3>
              <p className="mt-1 text-[12px] text-[#7a7a7a]">
                结合门店保质期批次与 A 类高频引流品自动生成
              </p>
            </div>
            <span className="rounded-full bg-[#f5f5f7] px-3 py-1 text-[12px] font-semibold text-[#1d1d1f]">
              {workflow.clearanceActions.length} 项待执行
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {workflow.clearanceActions.length === 0 ? (
              <p className="rounded-[12px] bg-[#f5f5f7] p-5 text-[14px] text-[#7a7a7a]">
                当前全店批次保质期健康，暂无需要打折出清的商品。
              </p>
            ) : (
              <div className="space-y-3.5">
                {workflow.clearanceActions.map((act) => (
                  <div
                    key={act.skuCode}
                    className="rounded-[14px] border border-[#e0e0e0] bg-[#fafafc] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[16px] font-semibold text-[#1d1d1f]">
                          {act.skuName}
                        </span>
                        <span className="text-[12px] text-[#7a7a7a]">{act.skuCode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            act.urgency === "高"
                              ? "bg-[#1d1d1f] text-white"
                              : "bg-[#f0f0f0] text-[#333333]"
                          }`}
                        >
                          {act.urgency}紧迫度
                        </span>
                        <span className="text-[12px] font-semibold text-[#0066cc]">
                          {act.expectedRecovery}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#333333]">{act.issue}</p>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-[11px] border border-[#e0e0e0] bg-white p-3 text-[12px]">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                          <Tag className="h-3.5 w-3.5 text-[#0066cc]" />
                          动态折扣阶梯
                        </div>
                        <p className="leading-[1.45] text-[#333333]">{act.discountPlan}</p>
                      </div>
                      <div className="rounded-[11px] border border-[#e0e0e0] bg-white p-3 text-[12px]">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#1d1d1f]">
                          <Sparkles className="h-3.5 w-3.5 text-[#0066cc]" />
                          高频组合套餐
                        </div>
                        <p className="leading-[1.45] text-[#333333]">{act.bundleSuggestion}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 深色 Tile 风格企微晨报预览（固定等高 460px，内部滚动） */}
        <div className="flex h-[460px] flex-col rounded-[18px] bg-[#272729] p-6 text-white lg:col-span-2">
          <div className="mb-3 flex shrink-0 items-center justify-between">
            <h3 className="flex items-center gap-2 text-[18px] font-semibold text-white">
              <MessageSquareShare className="h-4 w-4 text-[#2997ff]" />
              企微 / 飞书晨报卡片
            </h3>
            <button
              onClick={handleCopyBriefing}
              className="inline-flex items-center gap-1 text-[13px] text-[#2997ff] hover:underline"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "已复制" : "复制"}
            </button>
          </div>
          <pre className="min-h-0 flex-1 overflow-y-auto rounded-[12px] bg-[#252527] p-4 text-[12px] leading-[1.6] whitespace-pre-wrap text-[#cccccc]">
            {workflow.wecomBriefing.markdown}
          </pre>
          <button
            onClick={handlePushWebhook}
            disabled={pushing}
            className="apple-btn-primary mt-4 inline-flex w-full shrink-0 items-center justify-center gap-2 py-2.5 text-[14px] disabled:opacity-50"
          >
            {pushing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {webhookUrl ? "推送至企微 / 飞书群机器人" : "模拟推送晨报卡片（未配 Webhook）"}
          </button>
        </div>
      </div>
    </div>
  );
}
