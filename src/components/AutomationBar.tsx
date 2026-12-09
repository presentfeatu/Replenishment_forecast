"use client";

import React from "react";
import { DarkSelect } from "@/components/DarkSelect";
import { Bell, Clock, Loader2, Play } from "lucide-react";

export interface AutomationConfig {
  autoForecastEnabled: boolean;
  forecastIntervalMinutes: number; // 15 | 30 | 60 | 120
  autoTriggerAgents: boolean; // 预测成功后自动联动多 Agent 诊断
  dailyBriefingEnabled: boolean;
  dailyBriefingTime: string; // 默认 "08:00"
  lastForecastRunAt: string | null;
  lastBriefingSentDate: string | null;
  lastBriefingRunAt: string | null;
}

export const DEFAULT_AUTOMATION_CONFIG: AutomationConfig = {
  autoForecastEnabled: false,
  forecastIntervalMinutes: 60,
  autoTriggerAgents: true,
  dailyBriefingEnabled: true,
  dailyBriefingTime: "08:00",
  lastForecastRunAt: null,
  lastBriefingSentDate: null,
  lastBriefingRunAt: null,
};

interface AutomationBarProps {
  config: AutomationConfig;
  runningPipeline: boolean;
  pipelineStage: string | null;
  hasWebhook: boolean;
  onChange: (next: AutomationConfig) => void;
  onRunNowWithPush: () => void;
}

export function AutomationBar({
  config,
  runningPipeline,
  pipelineStage,
  hasWebhook,
  onChange,
  onRunNowWithPush,
}: AutomationBarProps) {
  return (
    <div className="rounded-[16px] border border-[#29292e] bg-[#232327] px-5 py-4">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px]">
          {/* 定时预测 + 联动多 Agent */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Clock className="h-4 w-4 text-[#ceff00]" />
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#ececee]">
              <input
                type="checkbox"
                checked={config.autoForecastEnabled}
                onChange={(e) =>
                  onChange({ ...config, autoForecastEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#ceff00]"
              />
              定时预测
            </label>
            <DarkSelect
              value={String(config.forecastIntervalMinutes)}
              onChange={(val) =>
                onChange({
                  ...config,
                  forecastIntervalMinutes: Number(val),
                })
              }
              size="sm"
              className="w-32"
              options={[
                { value: "15", label: "每 15 分钟" },
                { value: "30", label: "每 30 分钟" },
                { value: "60", label: "每 1 小时" },
                { value: "120", label: "每 2 小时" },
              ]}
            />
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[#d4d4d8]">
              <input
                type="checkbox"
                checked={config.autoTriggerAgents}
                onChange={(e) =>
                  onChange({ ...config, autoTriggerAgents: e.target.checked })
                }
                className="h-3.5 w-3.5 accent-[#ceff00]"
              />
              预测后自动联动多 Agent 推理
            </label>
          </div>

          <div className="hidden h-4 w-px bg-[#e0e0e0] xl:block" />

          {/* 每日 08:00 定时晨报推送 */}
          <div className="flex flex-wrap items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#ceff00]" />
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-[#ececee]">
              <input
                type="checkbox"
                checked={config.dailyBriefingEnabled}
                onChange={(e) =>
                  onChange({ ...config, dailyBriefingEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-[#0066cc]"
              />
              每日定时推送晨报
            </label>
            <input
              type="time"
              value={config.dailyBriefingTime}
              onChange={(e) =>
                onChange({ ...config, dailyBriefingTime: e.target.value || "08:00" })
              }
              className="rounded-full border border-[#29292e] bg-[#1d1d20] px-2.5 py-1 text-[12px] text-[#ececee] tabular-nums"
            />
            <span className="text-[11px] text-[#82828b]">
              {hasWebhook ? "已连飞书/企微 Webhook" : "未配 Webhook（将模拟推送）"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pipelineStage ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#ceff00]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {pipelineStage}
            </span>
          ) : (
            <span className="text-[11px] text-[#82828b] tabular-nums">
              {config.lastBriefingRunAt
                ? `上次晨报：${new Date(config.lastBriefingRunAt).toLocaleTimeString("zh-CN")}`
                : config.lastForecastRunAt
                ? `上次自动预测：${new Date(config.lastForecastRunAt).toLocaleTimeString("zh-CN")}`
                : "每日 08:00 自动执行：气象预测 → 多 Agent → 推晨报"}
            </span>
          )}

          <button
            type="button"
            onClick={onRunNowWithPush}
            disabled={runningPipeline}
            className="apple-btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3.5 py-1.5 text-[12px] disabled:opacity-50"
            title="立即模拟执行每日 08:00 完整定时任务：拉实时天气 → AI 预测 → 多 Agent 诊断 → 推送晨报"
          >
            {runningPipeline ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            立即演练 08:00 自动任务
          </button>
        </div>
      </div>
    </div>
  );
}
