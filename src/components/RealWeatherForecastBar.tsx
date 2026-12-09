"use client";

import React from "react";
import { CITY_PRESETS } from "@/lib/weatherService";
import {
  AiForecastComparisonResult,
  RealWeatherData,
} from "@/types/inventory";
import {
  CloudRain,
  CloudSun,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Sun,
} from "lucide-react";

interface RealWeatherForecastBarProps {
  cityKey: string;
  weather: RealWeatherData | null;
  loadingWeather: boolean;
  runningForecast: boolean;
  runningAgents?: boolean;
  comparison: AiForecastComparisonResult | null;
  orderBasis: "ai" | "formula";
  onChangeCity: (cityKey: string) => void;
  onRefreshWeather: () => void;
  onRunAiForecast: () => void;
  onChangeOrderBasis: (basis: "ai" | "formula") => void;
}

export function RealWeatherForecastBar({
  cityKey,
  weather,
  loadingWeather,
  runningForecast,
  runningAgents = false,
  comparison,
  orderBasis,
  onChangeCity,
  onRefreshWeather,
  onRunAiForecast,
  onChangeOrderBasis,
}: RealWeatherForecastBarProps) {
  const renderWeatherIcon = (condition: string) => {
    if (/雨|雪/.test(condition)) return <CloudRain className="h-4 w-4 text-[#0066cc]" />;
    if (/晴朗/.test(condition)) return <Sun className="h-4 w-4 text-[#0066cc]" />;
    return <CloudSun className="h-4 w-4 text-[#0066cc]" />;
  };

  return (
    <div className="space-y-4">
      {/* 当日真实气象条 */}
      <div className="rounded-[16px] border border-[#e0e0e0] bg-[#fafafc] p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0066cc]">
                <MapPin className="h-3.5 w-3.5" />
                当日真实气象驱动
              </span>
              <select
                value={cityKey}
                onChange={(e) => onChangeCity(e.target.value)}
                className="rounded-full border border-[#e0e0e0] bg-white px-3 py-1 text-[12px] font-semibold text-[#1d1d1f]"
              >
                {CITY_PRESETS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onRefreshWeather}
                disabled={loadingWeather}
                className="inline-flex items-center gap-1 text-[12px] text-[#7a7a7a] hover:text-[#1d1d1f]"
                title="重新拉取实时天气"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingWeather ? "animate-spin" : ""}`}
                />
                刷新
              </button>
              {weather && (
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#7a7a7a] ring-1 ring-[#e0e0e0]">
                  {weather.source === "open_meteo_live"
                    ? "Open-Meteo 当日实时气象"
                    : "本地气象兜底"}
                </span>
              )}
            </div>

            {weather ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
                <div className="flex items-center gap-2">
                  {renderWeatherIcon(weather.currentCondition)}
                  <span className="text-[21px] font-semibold text-[#1d1d1f] tabular-nums">
                    {weather.currentTemp}℃
                  </span>
                  <span className="font-semibold text-[#1d1d1f]">
                    {weather.currentCondition}
                  </span>
                  <span className="text-[13px] text-[#7a7a7a]">
                    湿度 {weather.currentHumidity}% · {weather.todayDate} {weather.todayWeekday}
                  </span>
                </div>

                {/* 未来 3 天预报迷你条 */}
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#333333]">
                  {weather.daily.map((d, i) => (
                    <span
                      key={d.date}
                      className="rounded-full bg-white px-2.5 py-1 ring-1 ring-[#e0e0e0] tabular-nums"
                    >
                      {i === 0 ? "今日" : i === 1 ? "明日" : "后日"} {d.condition}{" "}
                      {d.tempMin}~{d.tempMax}℃
                      {d.precipProb > 0 ? ` · 雨${d.precipProb}%` : ""}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-[13px] text-[#7a7a7a]">正在获取当日实时天气数据…</div>
            )}
          </div>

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
            {runningForecast ? "AI 结合真实天气预测中…" : "运行 AI 真实气象预测 vs 公式对比"}
          </button>
        </div>
      </div>

      {/* 公式基线 vs AI 模型预测双轨对比卡 */}
      {comparison && (
        <div className="rounded-[16px] border border-[#0071e3]/35 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#0066cc] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {comparison.mode === "llm_live"
                    ? `AI 模型预测 · ${comparison.modelUsed}`
                    : "本地气象弹性模型对比"}
                </span>
                <span className="text-[12px] text-[#7a7a7a]">
                  银豹公式作为基准参考 · AI 基于当日真实气象独立推理
                </span>
                {runningAgents && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0066cc]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0066cc]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    多 Agent 诊断联动推理中…
                  </span>
                )}
              </div>
              <p className="mt-2 text-[14px] leading-[1.5] text-[#1d1d1f]">
                {comparison.overallRationale}
              </p>
              {comparison.warningMessage && (
                <p className="mt-1 text-[12px] text-[#7a7a7a]">
                  {comparison.warningMessage}
                </p>
              )}
            </div>

            {/* 下单依据一键切换 */}
            <div className="flex gap-1.5 rounded-full bg-[#f5f5f7] p-1 text-[12px]">
              <button
                type="button"
                onClick={() => onChangeOrderBasis("ai")}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  orderBasis === "ai"
                    ? "bg-[#0066cc] font-semibold text-white"
                    : "text-[#333333]"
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
                    : "text-[#333333]"
                }`}
              >
                改用银豹公式参考
              </button>
            </div>
          </div>

          {/* 量化对比指标 */}
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#f0f0f0] pt-4 sm:grid-cols-3 tabular-nums">
            <div className="rounded-[12px] bg-[#f5f5f7] p-3.5">
              <div className="text-[12px] text-[#7a7a7a]">银豹公式（参考基线）</div>
              <div className="mt-1 text-[21px] font-semibold text-[#1d1d1f]">
                {comparison.formulaTotalCases} 箱
                <span className="ml-2 text-[13px] font-normal text-[#7a7a7a]">
                  ¥{comparison.formulaTotalCost}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#0066cc]/30 bg-[#0066cc]/[0.04] p-3.5">
              <div className="text-[12px] font-semibold text-[#0066cc]">
                AI 真实气象预测（主推荐）
              </div>
              <div className="mt-1 text-[21px] font-semibold text-[#0066cc]">
                {comparison.aiTotalCases} 箱
                <span className="ml-2 text-[13px] font-normal text-[#333333]">
                  ¥{comparison.aiTotalCost}
                </span>
              </div>
            </div>

            <div className="rounded-[12px] bg-[#f5f5f7] p-3.5">
              <div className="text-[12px] text-[#7a7a7a]">AI 相对公式净调整</div>
              <div className="mt-1 text-[21px] font-semibold text-[#1d1d1f]">
                {comparison.deltaCases > 0
                  ? `+${comparison.deltaCases}`
                  : comparison.deltaCases}{" "}
                箱
                <span className="ml-2 text-[13px] font-normal text-[#7a7a7a]">
                  ({comparison.deltaCost >= 0 ? "+" : ""}¥{comparison.deltaCost})
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#7a7a7a]">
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
