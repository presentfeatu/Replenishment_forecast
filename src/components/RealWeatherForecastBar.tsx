"use client";

import React from "react";
import { CITY_PRESETS } from "@/lib/weatherService";
import { DarkSelect } from "@/components/DarkSelect";
import {
  AiForecastComparisonResult,
  RealWeatherData,
} from "@/types/inventory";
import {
  CloudRain,
  CloudSun,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";

interface RealWeatherForecastBarProps {
  cityKey: string;
  weather: RealWeatherData | null;
  loadingWeather: boolean;
  locatingWeather?: boolean;
  runningForecast: boolean;
  runningAgents?: boolean;
  comparison: AiForecastComparisonResult | null;
  orderBasis: "ai" | "formula";
  onChangeCity: (cityKey: string) => void;
  onLocateWeather?: () => void;
  onRefreshWeather: () => void;
  onRunAiForecast: () => void;
  onChangeOrderBasis: (basis: "ai" | "formula") => void;
  scenarioLabel?: string;
  scenarioMode?: "auto" | "manual";
  overrideCount?: number;
  lastForecastRunAt?: string | null;
  forecastQuota?: {
    used: number;
    limit: number;
    remaining: number;
    unlimited?: boolean;
  } | null;
}

function formatRunTime(iso?: string | null): string {
  if (!iso) return "今日尚未运行";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "今日尚未运行";
  return d.toLocaleTimeString("zh-CN", { hour12: false });
}

export function RealWeatherForecastBar({
  cityKey,
  weather,
  loadingWeather,
  locatingWeather = false,
  runningForecast,
  runningAgents = false,
  comparison,
  orderBasis,
  onChangeCity,
  onLocateWeather,
  onRefreshWeather,
  onRunAiForecast,
  onChangeOrderBasis,
  scenarioLabel,
  scenarioMode = "auto",
  overrideCount = 0,
  lastForecastRunAt,
  forecastQuota,
}: RealWeatherForecastBarProps) {
  const renderWeatherIcon = (condition: string) => {
    if (/雨|雪/.test(condition)) return <CloudRain className="h-4 w-4 text-[#ceff00]" />;
    if (/晴朗/.test(condition)) return <Sun className="h-4 w-4 text-[#ceff00]" />;
    return <CloudSun className="h-4 w-4 text-[#ceff00]" />;
  };

  return (
    <div className="space-y-4">
      {/* 当日真实气象条 */}
      <div className="rounded-[16px] border border-[#29292e] bg-[#232327] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#ceff00]">
                <MapPin className="h-3.5 w-3.5" />
                当日真实气象驱动
              </span>
              <DarkSelect
                value={cityKey}
                onChange={onChangeCity}
                size="sm"
                className="w-52"
                options={[
                  ...(cityKey === "geo" && weather
                    ? [{ value: "geo", label: weather.city, badge: "当前定位" }]
                    : []),
                  ...CITY_PRESETS.map((c) => ({
                    value: c.key,
                    label: c.name,
                  })),
                ]}
              />
              {onLocateWeather && (
                <button
                  type="button"
                  onClick={onLocateWeather}
                  disabled={locatingWeather || loadingWeather}
                  className="gd-btn-secondary inline-flex h-8 items-center gap-1.5 px-2.5 text-xs text-[#ececee] hover:border-[#ceff00]/60 disabled:opacity-45"
                  title="获取浏览器真实地理位置并拉取当地实时天气"
                >
                  {locatingWeather ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ceff00]" />
                  ) : (
                    <LocateFixed className="h-3.5 w-3.5 text-[#ceff00]" />
                  )}
                  <span>{locatingWeather ? "定位中…" : "定位当前位置"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRefreshWeather}
                disabled={loadingWeather}
                className="inline-flex items-center gap-1 text-[12px] text-[#82828b] hover:text-[#ececee]"
                title="重新拉取实时天气"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingWeather ? "animate-spin" : ""}`}
                />
                刷新
              </button>
              {weather && (
                <span className="rounded-full bg-[#1d1d20] px-2.5 py-0.5 text-[11px] text-[#82828b] ring-1 ring-[#29292e]">
                  {weather.source === "open_meteo_live"
                    ? "Open-Meteo 当日实时气象"
                    : "本地气象兜底"}
                </span>
              )}
              {scenarioLabel && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ceff00]/35 bg-[#ceff00]/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#ceff00]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ceff00]" />
                  <span>
                    今日情景：{scenarioLabel}（{scenarioMode === "auto" ? "随天气自动" : "手动指定"}
                    {overrideCount > 0 ? ` · +${overrideCount}项调参` : ""}）
                  </span>
                </span>
              )}
            </div>

            {weather ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
                <div className="flex items-center gap-2">
                  {renderWeatherIcon(weather.currentCondition)}
                  <span className="text-[21px] font-semibold text-[#ececee] tabular-nums">
                    {weather.currentTemp}℃
                  </span>
                  <span className="font-semibold text-[#ececee]">
                    {weather.currentCondition}
                  </span>
                  <span className="text-[13px] text-[#82828b]">
                    湿度 {weather.currentHumidity}% · {weather.todayDate} {weather.todayWeekday}
                  </span>
                </div>

                {/* 未来 3 天预报迷你条 */}
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#d4d4d8]">
                  {weather.daily.map((d, i) => (
                    <span
                      key={d.date}
                      className="rounded-full bg-[#1d1d20] px-2.5 py-1 ring-1 ring-[#29292e] tabular-nums"
                    >
                      {i === 0 ? "今日" : i === 1 ? "明日" : "后日"} {d.condition}{" "}
                      {d.tempMin}~{d.tempMax}℃
                      {d.precipProb > 0 ? ` · 雨${d.precipProb}%` : ""}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-[13px] text-[#82828b]">正在获取当日实时天气数据…</div>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-stretch gap-1.5 lg:items-end">
            <button
              type="button"
              onClick={onRunAiForecast}
              disabled={runningForecast || runningAgents || !weather}
              className="apple-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-5 py-2.5 text-[14px] disabled:opacity-50"
            >
              {runningForecast ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {runningForecast
                ? "1/2 AI 结合真实天气预测中…"
                : runningAgents
                ? "2/2 联动 AI 智能店助巡检中…"
                : "运行 AI 真实气象预测 vs 公式对比"}
            </button>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 font-mono text-[11px] text-[#82828b] tabular-nums">
              <span>上次运行：{formatRunTime(lastForecastRunAt)}</span>
              {forecastQuota && (
                <span>
                  今日预测剩余：
                  {forecastQuota.unlimited ? (
                    <span className="text-[#ceff00]">不限次</span>
                  ) : (
                    <>
                      <strong className="text-[#ececee]">
                        {forecastQuota.remaining}/{forecastQuota.limit}
                      </strong>{" "}
                      次
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 公式基线 vs AI 模型预测双轨对比卡 */}
      {comparison && (
        <div className="rounded-[16px] border border-[#0071e3]/35 bg-[#1d1d20] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#ceff00] px-2.5 py-0.5 text-[11px] font-semibold text-[#161618]">
                  {comparison.mode === "llm_live"
                    ? `AI 模型预测 · ${comparison.modelUsed}`
                    : "本地气象弹性模型对比"}
                </span>
                <span className="text-[12px] text-[#82828b]">
                  银豹公式作为基准参考 · AI 基于当日真实气象独立推理
                </span>
                {runningAgents && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ceff00]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#ceff00]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    多 Agent 诊断联动推理中…
                  </span>
                )}
              </div>
              <p className="mt-2 text-[14px] leading-[1.5] text-[#ececee]">
                {comparison.overallRationale}
              </p>
              {comparison.warningMessage && (
                <p className="mt-1 text-[12px] text-[#82828b]">
                  {comparison.warningMessage}
                </p>
              )}
            </div>

            {/* 下单依据一键切换 */}
            <div className="flex gap-1.5 rounded-full bg-[#161618] p-1 text-[12px]">
              <button
                type="button"
                onClick={() => onChangeOrderBasis("ai")}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  orderBasis === "ai"
                    ? "bg-[#ceff00] font-semibold text-[#161618]"
                    : "text-[#d4d4d8]"
                }`}
              >
                采纳 AI 预测下单
              </button>
              <button
                type="button"
                onClick={() => onChangeOrderBasis("formula")}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  orderBasis === "formula"
                    ? "bg-[#1d1d1f] font-semibold text-white"
                    : "text-[#d4d4d8]"
                }`}
              >
                改用银豹公式参考
              </button>
            </div>
          </div>

          {/* 量化对比指标 */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#29292e] pt-4 sm:grid-cols-3 tabular-nums">
            <div className="rounded-[12px] bg-[#161618] p-3.5">
              <div className="text-[12px] text-[#82828b]">银豹公式（参考基线）</div>
              <div className="mt-1 text-[21px] font-semibold text-[#ececee]">
                {comparison.formulaTotalCases} 箱
                <span className="ml-2 text-[13px] font-normal text-[#82828b]">
                  ¥{comparison.formulaTotalCost}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#ceff00]/30 bg-[#ceff00]/[0.04] p-3.5">
              <div className="text-[12px] font-semibold text-[#ceff00]">
                AI 真实气象预测（主推荐）
              </div>
              <div className="mt-1 text-[21px] font-semibold text-[#ceff00]">
                {comparison.aiTotalCases} 箱
                <span className="ml-2 text-[13px] font-normal text-[#d4d4d8]">
                  ¥{comparison.aiTotalCost}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] bg-[#161618] p-3.5">
              <div className="text-[12px] text-[#82828b]">AI 相对公式净调整</div>
              <div className="mt-1 text-[21px] font-semibold text-[#ececee]">
                {comparison.deltaCases > 0
                  ? `+${comparison.deltaCases}`
                  : comparison.deltaCases}{" "}
                箱
                <span className="ml-2 text-[13px] font-normal text-[#82828b]">
                  ({comparison.deltaCost >= 0 ? "+" : ""}¥{comparison.deltaCost})
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#82828b]">
                加备防断货 {comparison.increasedSkuCount} 项 · 控量防报损{" "}
                {comparison.decreasedSkuCount} 项
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
