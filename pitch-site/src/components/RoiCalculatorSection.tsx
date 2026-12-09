import { useState } from 'react';
import { Calculator, ChevronDown, ChevronUp, ArrowRight } from 'lucide-react';
import type { AudienceLens } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';
import { calculateRoi } from '../lib/roiCalculator';

interface RoiCalculatorSectionProps {
  lens: AudienceLens;
  onApplyPilotWithScale: (scaleLabel: string) => void;
}

const PRESETS = [
  { label: '闪电仓 / 精品店 (5 仓)', stores: 5, revenue: 9500, waste: 190 },
  { label: '区域本土连锁 (20 店)', stores: 20, revenue: 8000, waste: 180 },
  { label: '中型连锁 (100 店)', stores: 100, revenue: 9000, waste: 220 },
];

function formatCurrency(val: number): string {
  if (val >= 10000) {
    return `¥${(val / 10000).toFixed(2)} 万`;
  }
  return `¥${val.toLocaleString('zh-CN')}`;
}

export function RoiCalculatorSection({
  lens,
  onApplyPilotWithScale,
}: RoiCalculatorSectionProps) {
  const [storeCount, setStoreCount] = useState<number>(SITE_CONFIG.roiDefaults.defaultStores);
  const [dailyRevenue, setDailyRevenue] = useState<number>(
    SITE_CONFIG.roiDefaults.defaultDailyRevenue,
  );
  const [dailyWaste, setDailyWaste] = useState<number>(SITE_CONFIG.roiDefaults.defaultDailyWaste);
  const [wasteReductionPct, setWasteReductionPct] = useState<number>(
    Math.round(SITE_CONFIG.roiDefaults.defaultWasteReductionRate * 100),
  );
  const [showFormula, setShowFormula] = useState(false);

  const result = calculateRoi({
    storeCount,
    dailyRevenue,
    dailyWaste,
    wasteReductionRate: wasteReductionPct / 100,
  });

  const stockoutPct = (SITE_CONFIG.roiDefaults.stockoutRecoveryRate * 100).toFixed(1);
  const grossMarginPct = Math.round(SITE_CONFIG.roiDefaults.grossMarginRate * 100);

  return (
    <section id="roi-calculator" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
                03 // INTERACTIVE ROI CALCULATOR
              </span>
              {lens !== 'all' && (
                <span className="rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2 py-0.5 font-mono text-[11px] text-[#22c55e]">
                  严按 {grossMarginPct}% 毛利折算净利
                </span>
              )}
            </div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
              算一笔经得起投资人与店老板推敲的省钱账
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#a0a0a8]">
              拖动门店或前置仓经营基线，实时估算年度释放净利润与回本周期。防断货挽回营收严格乘以 {grossMarginPct}% 综合毛利率折算，杜绝虚高注水。
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const active = storeCount === preset.stores;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setStoreCount(preset.stores);
                    setDailyRevenue(preset.revenue);
                    setDailyWaste(preset.waste);
                  }}
                  className={`rounded-[8px] border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                    active
                      ? 'border-[#ceff00] bg-[#ceff00] font-semibold text-[#161618]'
                      : 'border-[#29292e] bg-[#1d1d20] text-[#a0a0a8] hover:border-[#383840] hover:text-[#ececee]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 左侧滑块控制面板 */}
          <div className="space-y-6 rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 lg:col-span-5">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ececee]">
              <Calculator className="h-4 w-4 text-[#ceff00]" />
              <span>INPUT // 门店或闪电仓参数</span>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#a0a0a8]">门店 / 前置仓数量</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#ececee]">
                  {storeCount} 家
                </span>
              </div>
              <input
                type="range"
                aria-label="门店或前置仓数量"
                min={1}
                max={500}
                step={1}
                value={storeCount}
                onChange={(e) => setStoreCount(Number(e.target.value))}
                className="lime-slider mt-2.5 w-full"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#82828b]">
                <span>1 家</span>
                <span>≥10 家自动切换连锁版</span>
                <span>500 家</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#a0a0a8]">单店 / 单仓日均营收</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#ececee]">
                  ¥{dailyRevenue.toLocaleString('zh-CN')} / 天
                </span>
              </div>
              <input
                type="range"
                aria-label="单店日均营收"
                min={3000}
                max={20000}
                step={500}
                value={dailyRevenue}
                onChange={(e) => setDailyRevenue(Number(e.target.value))}
                className="lime-slider mt-2.5 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#a0a0a8]">单店日均短保/鲜食报损额</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#ececee]">
                  ¥{dailyWaste} / 天
                </span>
              </div>
              <input
                type="range"
                aria-label="单店日均短保报损额"
                min={50}
                max={500}
                step={10}
                value={dailyWaste}
                onChange={(e) => setDailyWaste(Number(e.target.value))}
                className="lime-slider mt-2.5 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#a0a0a8]">预期报损降低幅度</span>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#ceff00]">
                  -{wasteReductionPct}%
                </span>
              </div>
              <input
                type="range"
                aria-label="预期报损降低幅度"
                min={15}
                max={45}
                step={1}
                value={wasteReductionPct}
                onChange={(e) => setWasteReductionPct(Number(e.target.value))}
                className="lime-slider mt-2.5 w-full"
              />
              <p className="mt-1.5 text-[11px] text-[#82828b]">
                默认 25% 参考全球生鲜 AI 标杆 Afresh 实证降损上限
              </p>
            </div>
          </div>

          {/* 右侧实时结果看板 */}
          <div className="flex flex-col justify-between rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29292e] pb-5">
                <div>
                  <p className="font-mono text-xs text-[#82828b]">
                    {storeCount} 家门店 · 年度预计释放总净利润
                  </p>
                  <p className="font-mono tabular-nums mt-1.5 text-3xl font-bold tracking-tight text-[#ceff00] sm:text-4xl">
                    {formatCurrency(result.annualNetProfitTotal)}
                  </p>
                </div>
                <div className="rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2 text-right">
                  <p className="font-mono text-[10px] uppercase text-[#82828b]">ACTIVE TIER</p>
                  <p className="font-mono tabular-nums mt-0.5 text-xs font-semibold text-[#ececee]">
                    {result.tierName} · ¥{result.monthlyFeePerStore}/店/月
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-[#29292e] bg-[#29292e] sm:grid-cols-4">
                <div className="bg-[#232327] p-3.5">
                  <p className="text-[11px] text-[#82828b]">单店年省报损</p>
                  <p className="font-mono tabular-nums mt-1 text-base font-semibold text-[#ececee]">
                    {formatCurrency(result.annualWasteSavedPerStore)}
                  </p>
                </div>
                <div className="bg-[#232327] p-3.5">
                  <p className="text-[11px] text-[#82828b]">单店防断货净利</p>
                  <p className="font-mono tabular-nums mt-1 text-base font-semibold text-[#ececee]">
                    {formatCurrency(result.annualStockoutProfitPerStore)}
                  </p>
                </div>
                <div className="bg-[#232327] p-3.5">
                  <p className="text-[11px] text-[#82828b]">SaaS 回本周期</p>
                  <p className="font-mono tabular-nums mt-1 text-base font-semibold text-[#ceff00]">
                    {result.paybackDays ? `约 ${result.paybackDays} 天` : '—'}
                  </p>
                </div>
                <div className="bg-[#232327] p-3.5">
                  <p className="text-[11px] text-[#82828b]">净利/软件费比</p>
                  <p className="font-mono tabular-nums mt-1 text-base font-semibold text-[#22c55e]">
                    {result.roiMultiple}×
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#29292e] bg-[#161618] px-4 py-3 font-mono text-xs text-[#a0a0a8]">
                <span>
                  年度软件总投入：
                  <strong className="tabular-nums text-[#ececee]">
                    {formatCurrency(result.annualSaasCost)}
                  </strong>
                </span>
                <span>
                  释放店长/仓管工时：
                  <strong className="tabular-nums text-[#ececee]">
                    {result.annualManagerHoursSaved.toLocaleString('zh-CN')} h/年
                  </strong>
                </span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-t border-[#29292e] pt-5">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setShowFormula((v) => !v)}
                  className="inline-flex items-center gap-1 font-mono text-xs text-[#a0a0a8] hover:text-[#ececee]"
                >
                  <span>{showFormula ? '收起透明测算公式' : '查看透明测算公式与前提'}</span>
                  {showFormula ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onApplyPilotWithScale(`${storeCount} 家门店/前置仓`)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#ceff00] px-4 py-2 text-xs font-semibold text-[#161618] transition-colors hover:bg-[#d9ff33]"
                >
                  <span>按此规模申请 4 周免费影子验证</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {showFormula && (
                <div className="rounded-[8px] border border-[#29292e] bg-[#161618] p-4 font-mono text-xs leading-relaxed text-[#a0a0a8]">
                  <p>
                    1. <strong className="text-[#ececee]">直接报损挽回</strong> = 日均短保报损额 × 预期降幅 × 365（过期直接报废，省下即 100% 净利）。
                  </p>
                  <p className="mt-1">
                    2. <strong className="text-[#ececee]">防断货隐性增利</strong> = 单店日均营收 × {stockoutPct}%（保守挽回率）× {grossMarginPct}%（综合毛利率）× 365。
                  </p>
                  <p className="mt-1 text-[#82828b]">
                    注：净利/软件费比 = 年释放总净利润 ÷ 年度 SaaS 软件总投入；最终收益以贵司门店第 1–4 周影子对照真实账本为准。
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
