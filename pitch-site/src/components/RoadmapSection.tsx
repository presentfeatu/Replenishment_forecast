import type { AudienceLens } from '../types/audience';

interface RoadmapSectionProps {
  lens: AudienceLens;
}

const PHASES = [
  {
    phase: 'PHASE // 01',
    period: '第 1–4 周',
    title: '闪电仓 & 单店影子对照',
    badge: '零风险验证',
    points: [
      '优先锁定海口/三亚 1–3 家美团闪电仓及本土连锁短保专区',
      '只对照、不接管下单，每日将系统建议与真实销量/店长订货逐日对比',
      '交付真实准确率报告，并验证台风/潮汐极端场景应对效果',
    ],
  },
  {
    phase: 'PHASE // 02',
    period: '第 2–3 月',
    title: '真实数据建模与同台赛马',
    badge: '技术换挡',
    points: [
      '用试点沉淀的干净流水、天气、停航与报损特征，训练专用时序模型 V1',
      '将专用预测模型与 LLM 方案同台评估（MAPE 精度 vs 单店算力成本）',
      '上线海南特色「台风路径 + 琼州海峡停复航」自动防断供触发器',
    ],
  },
  {
    phase: 'PHASE // 03',
    period: '第 4–6 月',
    title: '正式上线与付费 ROI 样板',
    badge: '商业闭环',
    points: [
      '正式切换「专用模型主预测 + LLM 副驾驶」版本辅助日常订货',
      '量化上线前后的鲜食报损率、热销断货次数与店长订货耗时',
      '跑出可公开复盘的标杆客户省钱账本，开启付费复制',
    ],
  },
  {
    phase: 'PHASE // 04',
    period: '第 6–12 月',
    title: '区域连锁复制与 POS 生态拓展',
    badge: '规模扩张',
    points: [
      '打通银豹、科脉、牵牛花标准 API/插件通道，实现天级批量开通',
      '从海南样板向华南及全国 10–200 家区域便利店连锁与多仓老板复制',
      '沉淀跨门店品类基准数据，持续拉开数据飞轮壁垒',
    ],
  },
];

export function RoadmapSection({ lens }: RoadmapSectionProps) {
  return (
    <section id="roadmap" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              07 // EXECUTION ROADMAP
            </span>
            {lens === 'demand' && (
              <span className="rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2 py-0.5 font-mono text-[11px] text-[#22c55e]">
                前 4 周只对照、不干预下单
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            务实推进：先用 4 周影子试点在真实门店拿结果
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            前期“只对照、不干预”零风险获取仓主与连锁老板信任；用真实省下来的报损钱证明商业价值，再稳步推进模型换挡与跨区域复制。
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] md:grid-cols-2 lg:grid-cols-4">
          {PHASES.map((item, idx) => (
            <div
              key={item.phase}
              className={`flex flex-col justify-between p-5 ${
                idx === 0 ? 'bg-[#232327]' : 'bg-[#1d1d20]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#ceff00]">
                    {item.phase}
                  </span>
                  <span className="rounded-[4px] border border-[#29292e] bg-[#161618] px-2 py-0.5 font-mono text-[11px] text-[#a0a0a8]">
                    {item.period}
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-[#ececee]">{item.title}</h3>
                <span className="mt-2 inline-block rounded-[4px] border border-[#ceff00]/30 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                  {item.badge}
                </span>
                <ul className="mt-4 space-y-2 text-xs leading-relaxed text-[#a0a0a8]">
                  {item.points.map((pt) => (
                    <li key={pt}>• {pt}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
