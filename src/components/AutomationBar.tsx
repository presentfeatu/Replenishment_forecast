"use client";

import React from "react";
import { DarkSelect } from "@/components/DarkSelect";
import { Bell, Clock, Loader2, Play, Plus, X } from "lucide-react";

export const MAX_SCHEDULE_SLOTS = 3;

const TIME_OPTIONS = Array.from({ length: 36 }, (_, idx) => {
  const totalMinutes = 6 * 60 + idx * 30; // 06:00 ~ 23:30
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  const val = `${hh}:${mm}`;
  const hour = Math.floor(totalMinutes / 60);
  const badge =
    hour < 10 ? "早班" : hour < 14 ? "午间" : hour < 18 ? "下午" : "晚班";
  return { value: val, label: val, badge };
});

export interface AutomationConfig {
  autoForecastEnabled: boolean;
  autoTriggerAgents: boolean; // 预测成功后自动联动 AI 智能店助
  dailyBriefingEnabled: boolean;
  scheduledTimes: string[]; // 最多 3 个固定时间点，如 ["08:00", "14:00", "20:00"]
  executedSlotsToday?: string[]; // 记录当日已执行过的 "YYYY-MM-DD@HH:MM"，防重复触发
  lastForecastRunAt?: string | null;
  lastBriefingRunAt?: string | null;
  // 兼容旧配置字段
  forecastIntervalMinutes?: number;
  dailyBriefingTime?: string;
  lastBriefingSentDate?: string | null;
}

export const DEFAULT_AUTOMATION_CONFIG: AutomationConfig = {
  autoForecastEnabled: false,
  autoTriggerAgents: true,
  dailyBriefingEnabled: false,
  scheduledTimes: ["08:00"],
  executedSlotsToday: [],
  lastForecastRunAt: null,
  lastBriefingRunAt: null,
};

const SUGGESTED_TIMES = ["08:00", "14:00", "20:00"];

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
  const rawTimes =
    Array.isArray(config.scheduledTimes) && config.scheduledTimes.length > 0
      ? config.scheduledTimes
      : [config.dailyBriefingTime || "08:00"];
  const times = Array.from(new Set(rawTimes))
    .slice(0, MAX_SCHEDULE_SLOTS)
    .sort();

  const handleUpdateTime = (idx: number, val: string) => {
    const nextVal = val || "08:00";
    if (times.some((existing, i) => i !== idx && existing === nextVal)) {
      return;
    }
    const next = [...times];
    next[idx] = nextVal;
    onChange({
      ...config,
      scheduledTimes: Array.from(new Set(next)).slice(0, MAX_SCHEDULE_SLOTS).sort(),
    });
  };

  const handleAddTime = () => {
    if (times.length >= MAX_SCHEDULE_SLOTS) return;
    const candidate =
      SUGGESTED_TIMES.find((t) => !times.includes(t)) ||
      TIME_OPTIONS.find((o) => !times.includes(o.value))?.value ||
      "18:00";
    onChange({
      ...config,
      scheduledTimes: Array.from(new Set([...times, candidate]))
        .slice(0, MAX_SCHEDULE_SLOTS)
        .sort(),
    });
  };

  const handleRemoveTime = (idx: number) => {
    if (times.length <= 1) return;
    onChange({
      ...config,
      scheduledTimes: times.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="space-y-4 rounded-[12px] border border-[#29292e] bg-[#161618] p-4 text-[13px]">
      {/* 1. 固定时间点配置（严格限制最多 3 个） */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#ceff00]" />
            <span className="font-semibold text-[#ececee]">
              每日固定执行时间点
            </span>
            <span className="rounded bg-[#232327] px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
              {times.length} / {MAX_SCHEDULE_SLOTS}
            </span>
          </div>
          {times.length < MAX_SCHEDULE_SLOTS && (
            <button
              type="button"
              onClick={handleAddTime}
              className="gd-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] text-[#ceff00] hover:border-[#ceff00]/60"
            >
              <Plus className="h-3 w-3" />
              添加时间点
            </button>
          )}
        </div>
        <p className="mt-1 text-[11px] text-[#82828b]">
          定时预测与晨报推送统一按下方时间点执行，每天最多设定 3 个时间点（如早班 08:00、午补 14:00、晚班 20:00）。
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {times.map((t, idx) => (
            <div
              key={idx}
              className="flex min-w-0 items-center gap-1.5 rounded-[10px] border border-[#29292e] bg-[#1d1d20] p-1.5"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#161618] font-mono text-[10px] font-semibold text-[#ceff00]">
                0{idx + 1}
              </span>
              <DarkSelect
                value={t}
                onChange={(val) => handleUpdateTime(idx, val)}
                size="sm"
                className="min-w-0 flex-1"
                options={(() => {
                  const takenByOthers = new Set(times.filter((_, i) => i !== idx));
                  const filtered = TIME_OPTIONS.filter(
                    (o) => !takenByOthers.has(o.value)
                  );
                  return filtered.some((o) => o.value === t)
                    ? filtered
                    : [{ value: t, label: t, badge: "当前" }, ...filtered];
                })()}
              />
              {times.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveTime(idx)}
                  title="移除此时间点"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[#82828b] transition hover:bg-[#26262a] hover:text-[#ef4444]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 2. 任务开关 */}
      <div className="space-y-2.5 border-t border-[#29292e] pt-3.5">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#ececee]">
            <input
              type="checkbox"
              checked={config.autoForecastEnabled}
              onChange={(e) =>
                onChange({ ...config, autoForecastEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#ceff00]"
            />
            到点自动运行 AI 气象预测
          </label>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#a0a0a8]">
            <input
              type="checkbox"
              checked={config.autoTriggerAgents}
              onChange={(e) =>
                onChange({ ...config, autoTriggerAgents: e.target.checked })
              }
              className="h-3.5 w-3.5 accent-[#ceff00]"
            />
            预测后自动联动 AI 智能店助巡检
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Bell className="h-4 w-4 text-[#ceff00]" />
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#ececee]">
            <input
              type="checkbox"
              checked={config.dailyBriefingEnabled}
              onChange={(e) =>
                onChange({ ...config, dailyBriefingEnabled: e.target.checked })
              }
              className="h-4 w-4 accent-[#ceff00]"
            />
            到点自动推送晨报至企微 / 飞书
          </label>
          <span className="text-[11px] text-[#82828b]">
            {hasWebhook ? "已连飞书/企微 Webhook" : "未配 Webhook（将本地模拟）"}
          </span>
        </div>
      </div>

      {/* 3. 状态与立即演练 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#29292e] pt-3.5">
        {pipelineStage ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ceff00]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            {pipelineStage}
          </span>
        ) : (
          <span className="font-mono text-[11px] text-[#82828b] tabular-nums">
            {config.lastBriefingRunAt
              ? `上次推送：${new Date(config.lastBriefingRunAt).toLocaleTimeString("zh-CN")}`
              : config.lastForecastRunAt
              ? `上次自动预测：${new Date(config.lastForecastRunAt).toLocaleTimeString("zh-CN")}`
              : `已设定：${times.join(" / ")}`}
          </span>
        )}

        <button
          type="button"
          onClick={onRunNowWithPush}
          disabled={runningPipeline}
          className="gd-btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3.5 py-1.5 text-xs disabled:opacity-50"
          title="立即演练一次完整的定时预测 + AI 店助巡检 + 晨报推送"
        >
          {runningPipeline ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          立即演练一次自动任务
        </button>
      </div>
    </div>
  );
}
