import { Check, TrendingUp, Repeat } from 'lucide-react';
import type { AudienceLens } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface BusinessModelSectionProps {
  lens: AudienceLens;
  onSelectTier: (role: 'demand' | 'investor', intent: string) => void;
}

export function BusinessModelSection({ lens, onSelectTier }: BusinessModelSectionProps) {
  const { pilotWeeks, singleStoreMonthly, chainStoreMonthly, v2ComputeCostPerStore } =
    SITE_CONFIG.pricing;

  const tiers = [
    {
      name: '种子影子试点版',
      badge: 'ZERO RISK',
      price: '¥0',
      unit: `/ 前 ${pilotWeeks} 周`,
      desc: '面向闪电仓仓主、OPC 需求方与首批区域连锁，只对照不接管，用真实省钱账本打穿心理防线。',
      features: [
        '不换 POS，零二次录入，支持流水 CSV / API 挂载',
        '每日输出「系统建议 vs 店长实际订货」对照表',
        '交付完整 4 周准确率、报损与缺货体检报告',
      ],
      cta: '申请 4 周免费影子试点',
      highlight: false,
      intent: '申请 4 周免费影子试点',
    },
    {
      name: '单店 / 闪电仓标准版',
      badge: 'P0 种子切入',
      price: `¥${singleStoreMonthly}`,
      unit: '/ 店·仓 / 月',
      desc: '避开高昂年费，首批种子闪电仓享低门槛早鸟订阅；省下 1 天鲜食报损即可覆盖半月软件费。',
      features: [
        '3,000–5,000 SKU 自动补货单与在途防重拦截',
        '极短保临期预警、组合促销与企微/飞书晨报',
        '自然语言突发场景副驾驶（台风/大促秒级试算）',
      ],
      cta: '预约 15 分钟实机演示',
      highlight: false,
      intent: '预约 15 分钟实机演示',
    },
    {
      name: '区域连锁专业版',
      badge: '主力盈利引擎',
      price: `¥${chainStoreMonthly}`,
      unit: '/ 店 / 月',
      desc: '面向 10–200 家区域便利店连锁与社区生鲜超市，支持专用模型周训或按降损成效增量分成。',
      features: [
        'V2 专用时序模型按周自动重训 + 鲜食专区深度降损',
        '总部多店报损/断货看板与跨门店基准复制',
        '银豹 / 科脉 / 牵牛花等主流 POS 标准接口打通',
      ],
      cta: '洽谈连锁试点与定制',
      highlight: true,
      intent: '区域连锁试点与深度合作洽谈',
    },
  ];

  return (
    <section id="business-model" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              06 // BUSINESS MODEL & UNIT ECONOMICS
            </span>
            {lens === 'investor' && (
              <span className="rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2 py-0.5 font-mono text-[11px] text-[#22c55e]">
                纯轻资产高毛利 SaaS
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            效果导向轻订阅 + 闪电仓种子切入 + POS 生态杠杆
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            避开传统 ERP 动辄几十万的实施门槛：用前 4 周免费影子对照证明真实 ROI，以低门槛按月订阅或降损分成锁定高复购，彻底拒绝重资产包销兜底。
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-[12px] border p-6 ${
                tier.highlight
                  ? 'border-[#ceff00]/60 bg-[#232327]'
                  : 'border-[#29292e] bg-[#1d1d20]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-[#ececee]">{tier.name}</h3>
                  <span
                    className={`rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-semibold ${
                      tier.highlight
                        ? 'bg-[#ceff00] text-[#161618]'
                        : 'border border-[#29292e] bg-[#161618] text-[#a0a0a8]'
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums text-3xl font-bold tracking-tight text-[#ececee]">
                    {tier.price}
                  </span>
                  <span className="font-mono text-xs text-[#82828b]">{tier.unit}</span>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#a0a0a8]">{tier.desc}</p>
                <ul className="mt-5 space-y-2.5 border-t border-[#29292e] pt-5 text-xs text-[#ececee]">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ceff00]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectTier('demand', tier.intent)}
                className={`mt-6 w-full rounded-[8px] py-2.5 text-xs font-semibold transition-colors ${
                  tier.highlight
                    ? 'bg-[#ceff00] text-[#161618] hover:bg-[#d9ff33]'
                    : 'border border-[#29292e] bg-[#161618] text-[#ececee] hover:border-[#383840] hover:bg-[#232327]'
                }`}
              >
                {tier.cta}
              </button>
            </div>
          ))}
        </div>

        {/* 单店 UE 与渠道复制 */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#ceff00]">
              <TrendingUp className="h-4 w-4" />
              <span>UNIT ECONOMICS // 单店经济模型健康度</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[8px] border border-[#29292e] bg-[#29292e]">
              <div className="bg-[#161618] p-3.5">
                <p className="text-[11px] text-[#82828b]">目标软件毛利</p>
                <p className="font-mono tabular-nums mt-1 text-xl font-bold text-[#ececee]">
                  &gt; 80%
                </p>
              </div>
              <div className="bg-[#161618] p-3.5">
                <p className="text-[11px] text-[#82828b]">V2 单店算力</p>
                <p className="font-mono tabular-nums mt-1 text-xl font-bold text-[#22c55e]">
                  &lt; ¥{v2ComputeCostPerStore}
                </p>
              </div>
              <div className="bg-[#161618] p-3.5">
                <p className="text-[11px] text-[#82828b]">边际扩张</p>
                <p className="font-mono mt-1 text-xl font-bold text-[#ceff00]">零硬件</p>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#a0a0a8]">
              V2 切换专用时序模型后，单店边际推理成本压至个位数；一旦单店/单仓验证出数万元级年省净利，客户续费粘性极高，自然形成健康的 LTV/CAC 结构。
            </p>
          </div>

          <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#ceff00]">
              <Repeat className="h-4 w-4" />
              <span>GTM LEVERAGE // 三级渠道复制飞轮</span>
            </div>
            <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-[#a0a0a8]">
              <li>
                <strong className="text-[#ececee]">1. 闪电仓快速冷启动（0→10 仓）</strong>：切入海口/三亚及全国即时零售闪电仓，100% 线上干净流水，最快跑出首批付费 ROI 案例。
              </li>
              <li>
                <strong className="text-[#ececee]">2. 区域连锁打包复制（10→200 店）</strong>：从鲜食/乳品短保专区切入本土区域连锁，拿下一位老板即一次性覆盖 20–100 家门店。
              </li>
              <li>
                <strong className="text-[#ececee]">3. POS 生态联合分润（200→千店+）</strong>：成为银豹、科脉、牵牛花区域服务商的“AI 补货增值插件”，借助存量渠道压低 CAC。
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
