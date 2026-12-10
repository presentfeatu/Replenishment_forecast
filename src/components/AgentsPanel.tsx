"use client";

import React, { useState } from "react";
import { MultiAgentWorkflowResult } from "@/types/inventory";
import {
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Loader2,
  Megaphone,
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
  lastAgentsRunAt?: string | null;
  agentsQuota?: {
    used: number;
    limit: number;
    remaining: number;
    unlimited?: boolean;
  } | null;
}

function formatAgentsRunTime(iso?: string | null): string {
  if (!iso) return "尚未运行";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "尚未运行";
  return d.toLocaleTimeString("zh-CN", { hour12: false });
}

export function AgentsPanel({
  workflow,
  running,
  onRunAgents,
  webhookUrl,
  onNotifyResult,
  lastAgentsRunAt,
  agentsQuota,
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
    const staffRoster = [
      {
        code: "01 号员工",
        name: "盘点巡检员 · 小算",
        desc: "盯紧 3 天内断货红警、拦截在途重复下单，帮你查清高报损原因。",
        icon: ClipboardCheck,
      },
      {
        code: "02 号员工",
        name: "临期促销员 · 小清",
        desc: "自动扫描快过期的短保商品，给出分时段打折与组合套餐出清方案。",
        icon: Tag,
      },
      {
        code: "03 号员工",
        name: "晨报秘书 · 小播",
        desc: "把今天要订的箱数、风险清单和促销动作打包，一键发到企微/飞书群。",
        icon: Megaphone,
      },
    ];

    return (
      <div className="apple-card px-6 py-12 text-center sm:px-10">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[#ceff00]/35 bg-[#ceff00]/10 text-[#ceff00]">
          <Bot className="h-6 w-6" />
        </div>
        <h3 className="text-2xl font-semibold tracking-tight text-[#ececee]">
          AI 智能店助 · 3 位数字员工随时待命
        </h3>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#a0a0a8]">
          不用懂复杂算法，点击下方按钮，3 位 AI 店助会按顺序帮你把全仓巡检一遍，直接给出断货清单、临期打折方案和群晨报。
        </p>

        <div className="mx-auto mt-7 grid max-w-4xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {staffRoster.map((staff) => {
            const Icon = staff.icon;
            return (
              <div
                key={staff.code}
                className="rounded-[10px] border border-[#29292e] bg-[#161618] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#ceff00]">
                    {staff.code}
                  </span>
                  <Icon className="h-4 w-4 text-[#82828b]" />
                </div>
                <div className="mt-2 text-sm font-semibold text-[#ececee]">
                  {staff.name}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#82828b]">
                  {staff.desc}
                </p>
              </div>
            );
          })}
        </div>

        <button
          onClick={onRunAgents}
          disabled={running}
          className="gd-btn-primary mt-7 inline-flex h-11 items-center gap-2 px-7 text-sm disabled:opacity-50"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {running ? "3 位 AI 店助正在巡检中…" : "让 AI 店助立即巡检全仓"}
        </button>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-[11px] text-[#82828b] tabular-nums">
          <span>上次巡检：{formatAgentsRunTime(lastAgentsRunAt)}</span>
          {agentsQuota && (
            <span>
              今日巡检：
              {agentsQuota.unlimited ? (
                <span className="text-[#ceff00]">不限次</span>
              ) : (
                <>
                  <strong className="text-[#ececee]">
                    {agentsQuota.used}/{agentsQuota.limit}
                  </strong>{" "}
                  次（剩 {agentsQuota.remaining}）
                </>
              )}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 状态条 */}
      <div className="apple-card flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-[14px]">
        <div className="flex items-center gap-2.5 text-[#ececee]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#ceff00]" />
          <span>
            {workflow.mode === "deepseek_live" ? (
              <>
                <strong className="font-semibold">3 位 AI 店助已完成全仓巡检</strong>
                <span className="ml-2 text-[#82828b]">驱动模型：{workflow.modelUsed}</span>
              </>
            ) : (
              <span className="text-[#d4d4d8]">{workflow.warningMessage}</span>
            )}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#82828b] tabular-nums">
            <span>上次巡检：{formatAgentsRunTime(lastAgentsRunAt || workflow.generatedAt)}</span>
            {agentsQuota && (
              <span>
                今日巡检：
                {agentsQuota.unlimited ? (
                  <span className="text-[#ceff00]">不限次</span>
                ) : (
                  <>
                    <strong className="text-[#ececee]">
                      {agentsQuota.used}/{agentsQuota.limit}
                    </strong>{" "}
                    次（剩 {agentsQuota.remaining}）
                  </>
                )}
              </span>
            )}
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
            重新巡检
          </button>
        </div>
      </div>

      {/* 3 位数字员工汇报卡片 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {workflow.steps.map((step, idx) => (
          <div key={step.stepId} className="apple-card flex h-[310px] flex-col p-5">
            <div className="flex shrink-0 items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] font-semibold text-[#ceff00]">
                  0{idx + 1} 号数字员工
                </span>
                <h4 className="mt-1 text-[16px] leading-[1.24] font-semibold text-[#ececee]">
                  {step.agentName}
                </h4>
                <p className="mt-1 text-[12px] text-[#82828b]">{step.role}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#161618] px-2.5 py-1 text-[12px] text-[#d4d4d8] tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#ceff00]" />
                {step.durationMs}ms
              </span>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto pr-1">
              <p className="text-[13px] leading-[1.5] text-[#d4d4d8]">
                {step.summary}
              </p>

              <ul className="mt-3 space-y-2 border-t border-[#29292e] pt-3">
                {step.highlights.map((h, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[12px] leading-[1.45] text-[#d4d4d8]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ceff00]" />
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
              <h3 className="text-[20px] leading-[1.19] font-semibold text-[#ececee]">
                临期 / 短保动态出清方案
              </h3>
              <p className="mt-1 text-[12px] text-[#82828b]">
                结合门店保质期批次与 A 类高频引流品自动生成
              </p>
            </div>
            <span className="rounded-full bg-[#161618] px-3 py-1 text-[12px] font-semibold text-[#ececee]">
              {workflow.clearanceActions.length} 项待执行
            </span>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {workflow.clearanceActions.length === 0 ? (
              <p className="rounded-[12px] bg-[#161618] p-5 text-[14px] text-[#82828b]">
                当前全店批次保质期健康，暂无需要打折出清的商品。
              </p>
            ) : (
              <div className="space-y-3.5">
                {workflow.clearanceActions.map((act) => (
                  <div
                    key={act.skuCode}
                    className="rounded-[14px] border border-[#29292e] bg-[#232327] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[16px] font-semibold text-[#ececee]">
                          {act.skuName}
                        </span>
                        <span className="text-[12px] text-[#82828b]">{act.skuCode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            act.urgency === "高"
                              ? "bg-[#1d1d1f] text-white"
                              : "bg-[#f0f0f0] text-[#d4d4d8]"
                          }`}
                        >
                          {act.urgency}紧迫度
                        </span>
                        <span className="text-[12px] font-semibold text-[#ceff00]">
                          {act.expectedRecovery}
                        </span>
                      </div>
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#d4d4d8]">{act.issue}</p>

                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="rounded-[11px] border border-[#29292e] bg-[#1d1d20] p-3 text-[12px]">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#ececee]">
                          <Tag className="h-3.5 w-3.5 text-[#ceff00]" />
                          动态折扣阶梯
                        </div>
                        <p className="leading-[1.45] text-[#d4d4d8]">{act.discountPlan}</p>
                      </div>
                      <div className="rounded-[11px] border border-[#29292e] bg-[#1d1d20] p-3 text-[12px]">
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#ececee]">
                          <Sparkles className="h-3.5 w-3.5 text-[#ceff00]" />
                          高频组合套餐
                        </div>
                        <p className="leading-[1.45] text-[#d4d4d8]">{act.bundleSuggestion}</p>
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
