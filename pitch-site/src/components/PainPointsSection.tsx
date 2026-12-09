import { Flame, CloudLightning, Waves, UserCheck } from 'lucide-react';
import type { AudienceLens } from '../types/audience';

interface PainPointsSectionProps {
  lens: AudienceLens;
}

const PAIN_CARDS = [
  {
    icon: CloudLightning,
    code: 'VAR // 01',
    badge: '海南孤岛极值',
    title: '台风 + 琼州海峡停航 · 静态公式瞬间失灵',
    pain: '台风前 24h 应急品暴涨 3–5 倍；海峡停航 2–4 天导致外部交期（Lead Time）从 1 天突变为 4 天，复航后又有供给洪峰——静态安全库存要么在最赚钱时断货，要么台风后烂一堆生鲜。',
    solution: '接入台风路径预警与停复航公告，自动触发「台风防断供模式」：动态拉长交期 + 应急品乘数上调 + 极短保控量防积压。',
  },
  {
    icon: Waves,
    code: 'VAR // 02',
    badge: '非线性潮汐波动',
    title: '候鸟潮汐 & 旅游波峰 · 历史 30 天均值滞后',
    pain: '海口/三亚/万宁及全国文旅、园区、高校门店在冬季候鸟季、春节、演唱会或免税城大促期间客流断崖式暴增，淡季骤降，传统“近 N 天平均销量”完全跟不上节奏。',
    solution: '实时天气联动 + 自然语言突发场景副驾驶（受控系数 0.2× ~ 3.0×），让店长用一句人话提前注入本地大促或客流突变。',
  },
  {
    icon: Flame,
    code: 'VAR // 03',
    badge: '鲜食毛利保卫战',
    title: '高温高湿 + 极短保报损 · 订多即 100% 亏损',
    pain: '面对零食量贩店挤压，区域连锁被迫加码 1–3 天极短保鲜食、低温乳品与烘焙来保毛利，但在高温高湿环境下报损极高；同时只看货架忽略在途单导致重复压仓吃掉现金流。',
    solution: '极短保按「近 3 日工作日均值 × 1.05」控量 + 在途防重拦截 + 临期分时段打折与高频品组合套餐直推企微。',
  },
  {
    icon: UserCheck,
    code: 'VAR // 04',
    badge: '一线落地顽疾',
    title: '破解“算法黑盒导致店长乱改单”与多仓割裂',
    pain: '调研显示，很多区域连锁上了自动补货仍死在“店长不信黑盒数字，怕断货手动调高订货量”；而闪电仓 3,000–5,000 SKU 跨美团/饿了么/抖音割裂，人工核算每天耗 1–2 小时。',
    solution: '全链路确定性公式逐项可溯源 + 调参前后对比 + 人工采纳护栏，让店长看得懂、敢信任，5 分钟复核确认下单。',
  },
];

export function PainPointsSection({ lens }: PainPointsSectionProps) {
  return (
    <section id="pain-points" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              01 // PAIN POINTS & NONLINEAR EXTREMES
            </span>
            {lens === 'demand' && (
              <span className="rounded-[4px] border border-[#ceff00]/40 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                需求方核心痛点
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            为什么静态 POS 公式救不了区域连锁与闪电仓？
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            以海南（海口、三亚）一线零售样本穿透验证：在台风停航、候鸟潮汐与高温鲜食三重非线性冲击下，传统固定上下限补货彻底失效，预测每精准一分，就在报损、断货、现金流与人力四端直接省出净利润。
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] md:grid-cols-2">
          {PAIN_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="flex flex-col justify-between bg-[#1d1d20] p-6 transition-colors hover:bg-[#232327]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#82828b]">{card.code}</span>
                      <span className="rounded-[4px] border border-[#29292e] bg-[#161618] px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                        {card.badge}
                      </span>
                    </div>
                    <Icon className="h-4 w-4 text-[#a0a0a8]" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-[#ececee]">{card.title}</h3>
                  <div className="mt-4 space-y-3 text-sm leading-relaxed">
                    <p className="text-[#a0a0a8]">
                      <span className="font-mono text-xs uppercase text-[#82828b]">[现状痛点] </span>
                      {card.pain}
                    </p>
                    <p className="border-l-2 border-[#ceff00] pl-3 text-[#ececee]">
                      <span className="font-mono text-xs uppercase text-[#ceff00]">[鲜算解法] </span>
                      {card.solution}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
