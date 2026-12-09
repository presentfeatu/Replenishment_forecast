"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EngineSummary } from "@/lib/replenishmentEngine";
import { AiForecastComparisonResult, StoreState } from "@/types/inventory";

interface AnalyticsViewProps {
  state: StoreState;
  summary: EngineSummary;
  aiComparison?: AiForecastComparisonResult | null;
}

// GetDesign Dark Editorial 调色：Acid Lime + 浅灰白 + 暗炭灰
const ABC_COLORS = ["#ceff00", "#ececee", "#4d4d55"];

export function AnalyticsView({ state, summary, aiComparison }: AnalyticsViewProps) {
  const demandChartData = summary.results.slice(0, 15).map((r) => {
    const aiRow = aiComparison?.bySku[r.skuCode];
    return {
      name: r.name.length > 7 ? `${r.name.slice(0, 7)}…` : r.name,
      流水聚合日均: r.derivedBaseDailyDemand,
      银豹公式参考: r.predictedDailyDemand,
      ...(aiRow ? { AI真实气象预测: aiRow.aiPredictedDailyDemand } : {}),
    };
  });

  const abcPieData = [
    { name: "A类 核心高频", value: summary.abcCounts.A },
    { name: "B类 稳定动销", value: summary.abcCounts.B },
    { name: "C类 长尾日用", value: summary.abcCounts.C },
  ];

  const totalWasteLoss = state.wastes.reduce((acc, w) => acc + w.lossAmount, 0);
  const sortedSales = [...state.sales].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="apple-card p-6 lg:col-span-2">
          <div className="mb-5">
            <h3 className="text-[21px] leading-[1.19] font-semibold text-[#ececee]">
              流水日均 vs 银豹公式参考{aiComparison ? " vs AI 真实气象预测" : ""}
            </h3>
            <p className="mt-1 text-[13px] text-[#82828b]">
              {aiComparison
                ? aiComparison.weatherSummary
                : `${summary.scenarioLabel}（系数 ${summary.factor}×）· 全部基准均由销售流水表动态聚合`}
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={demandChartData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#29292e" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#82828b" }}
                  angle={-20}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fontSize: 11, fill: "#82828b" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#1d1d20",
                    borderRadius: "8px",
                    border: "1px solid #29292e",
                    color: "#ececee",
                    boxShadow: "none",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px", color: "#a0a0a8" }} />
                <Bar dataKey="流水聚合日均" fill="#4d4d55" radius={[4, 4, 0, 0]} />
                <Bar dataKey="银豹公式参考" fill="#a0a0a8" radius={[4, 4, 0, 0]} />
                {aiComparison && (
                  <Bar dataKey="AI真实气象预测" fill="#ceff00" radius={[4, 4, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="apple-card p-6">
          <h3 className="text-[21px] leading-[1.19] font-semibold text-[#ececee]">
            ABC 动销结构分布
          </h3>
          <p className="mt-1 mb-3 text-[13px] text-[#82828b]">
            按流水聚合日销售额累计占比自动分级
          </p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={abcPieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {abcPieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={ABC_COLORS[idx % ABC_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 rounded-[11px] bg-[#161618] p-3.5 text-[12px] leading-[1.5] text-[#d4d4d8]">
            极短保鲜食（≤ 3 天）严格取近 3 日常规工作日流水均值 × 1.05 与 0.3 天安全库存，过滤暴雨极端异常值。
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="apple-card p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[19px] font-semibold text-[#ececee]">
              销售流水明细（预测引擎数据源）
            </h3>
            <span className="rounded-full bg-[#161618] px-3 py-1 text-[12px] text-[#82828b]">
              共 {state.sales.length} 条 · 含 10 条 D03 官方样本
            </span>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="sticky top-0 border-b border-[#29292e] bg-[#1d1d20] text-[12px] text-[#82828b]">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold">日期 / 星期</th>
                  <th className="px-3 py-2.5 font-semibold">天气 / 来源</th>
                  <th className="px-3 py-2.5 font-semibold">商品</th>
                  <th className="px-3 py-2.5 text-right font-semibold">销量</th>
                  <th className="py-2.5 pl-3 text-right font-semibold">销售额</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#29292e]">
                {sortedSales.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-[#d4d4d8]">
                      {s.date} <span className="text-[#82828b]">{s.weekday}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#161618] px-2 py-0.5 text-[11px] text-[#d4d4d8]">
                          {s.weather}
                        </span>
                        {s.isOfficialSample && (
                          <span className="rounded-full border border-[#ceff00]/30 px-2 py-0.5 text-[10px] font-semibold text-[#ceff00]">
                            D03 官方
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-[#ececee]">{s.skuName}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[#ececee] tabular-nums">
                      {s.qty}
                    </td>
                    <td className="py-2.5 pl-3 text-right text-[#82828b] tabular-nums">
                      ¥{s.revenue.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="apple-card p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-[19px] font-semibold text-[#ececee]">
              历史报损记录
            </h3>
            <span className="rounded-full bg-[#161618] px-3 py-1 text-[12px] font-semibold text-[#ececee] tabular-nums">
              累计损 ¥{totalWasteLoss.toFixed(1)}
            </span>
          </div>
          <div className="space-y-3">
            {state.wastes.map((w) => (
              <div
                key={w.id}
                className="rounded-[12px] border border-[#29292e] bg-[#232327] p-3.5 text-[13px]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#ececee]">{w.skuName}</span>
                  <span className="font-semibold text-[#ececee] tabular-nums">
                    -{w.qty} 件 / ¥{w.lossAmount.toFixed(1)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[12px] text-[#82828b]">
                  <span>原因：{w.reason}</span>
                  <span>{w.date}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-[12px] bg-[#161618] p-4 text-[12px] leading-[1.6] text-[#d4d4d8]">
            <strong className="font-semibold text-[#ececee]">银豹官方风控公式</strong>
            <br />
            建议补货量 = 预计销量 + 安全库存 - 当前在架 - 在途数量
            <br />
            下单箱数 = CEILING(净缺口 / 最小装箱数, 1)
          </div>
        </div>
      </div>
    </div>
  );
}
