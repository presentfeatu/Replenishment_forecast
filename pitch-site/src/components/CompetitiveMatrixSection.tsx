import type { AudienceLens } from '../types/audience';

interface CompetitiveMatrixSectionProps {
  lens: AudienceLens;
}

const MATRIX_ROWS = [
  {
    dimension: '目标客群',
    giants: '千店以上大型商超 / 头部连锁',
    pos: '海量中小便利店（含大量夫妻店）',
    heavy: '中大型生鲜超市（海外为主）',
    freshcast: '闪电仓 (1–30 仓) + 区域连锁 (10–200 店)',
  },
  {
    dimension: '接入方式与周期',
    giants: '百万级预算，替换 ERP，数月实施',
    pos: '已安装收银底座，无需额外接入',
    heavy: '改造电子价签 / 深度接管采购，周期极长',
    freshcast: '不换 POS、零二次录入，天级轻量挂载',
  },
  {
    dimension: '极端波动与短保应对',
    giants: '强（自研算法 + 专业供应链团队）',
    pos: '弱（静态公式，遇台风停航/潮汐即失灵）',
    heavy: '强，但重硬件/兜底模式毛利承压',
    freshcast: '强（确定性公式 + 台风/潮汐场景副驾驶）',
  },
  {
    dimension: '商业模式与成本风险',
    giants: '高客单价项目制，区域连锁用不起',
    pos: '低价收银年费，缺高阶 AI 降损增值',
    heavy: '包销兜底易亏穿（Shelf Engine 被并购）',
    freshcast: '纯轻资产 SaaS + 零 Token 专用模型演进',
  },
  {
    dimension: '店长信任与临期出清',
    giants: '复杂后台看板，店长常因不信而乱改单',
    pos: '人工翻报表算箱规，每日耗时 1–2 小时',
    heavy: '依赖电子价签自动变价，硬件门槛高',
    freshcast: '公式透明溯源 + 企微晨报软套餐，5 分钟上手',
  },
];

export function CompetitiveMatrixSection({ lens }: CompetitiveMatrixSectionProps) {
  return (
    <section
      id="competitive-matrix"
      className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              08 // COMPETITIVE LANDSCAPE
            </span>
            {lens === 'investor' && (
              <span className="rounded-[4px] border border-[#ceff00]/40 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                实名竞品横向对标
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            为什么区域连锁与闪电仓需要「鲜算补货」
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8]">
            基于 2026 年 12 月全网竞品深度调研与海南样本验证，对比企业级巨头、传统中小 POS、海外重资产先驱与我们的真实差异。
          </p>
        </div>

        <div className="mt-8 overflow-x-auto rounded-[12px] border border-[#29292e] bg-[#1d1d20]">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#29292e] bg-[#161618] font-mono text-[11px] uppercase tracking-wider text-[#82828b]">
                <th className="p-4 font-semibold text-[#ececee]">核心维度</th>
                <th className="p-4 font-medium">
                  企业级巨头
                  <span className="mt-0.5 block font-sans text-[11px] normal-case text-[#82828b]">
                    多点 Dmall / 海鼎 / RELEX
                  </span>
                </th>
                <th className="p-4 font-medium">
                  传统中小 POS
                  <span className="mt-0.5 block font-sans text-[11px] normal-case text-[#82828b]">
                    银豹 / 科脉（生态底座）
                  </span>
                </th>
                <th className="p-4 font-medium">
                  重资产 / 重硬件先驱
                  <span className="mt-0.5 block font-sans text-[11px] normal-case text-[#82828b]">
                    Shelf Engine / Wasteless
                  </span>
                </th>
                <th className="bg-[#ceff00]/[0.06] p-4 font-semibold text-[#ceff00]">
                  鲜算补货 (FreshCast)
                  <span className="mt-0.5 block font-sans text-[11px] font-normal normal-case text-[#ceff00]/80">
                    轻量化 POS 外挂 AI 大脑
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#29292e]">
              {MATRIX_ROWS.map((row) => (
                <tr key={row.dimension}>
                  <td className="p-4 font-semibold text-[#ececee]">{row.dimension}</td>
                  <td className="p-4 text-[#82828b]">{row.giants}</td>
                  <td className="p-4 text-[#82828b]">{row.pos}</td>
                  <td className="p-4 text-[#82828b]">{row.heavy}</td>
                  <td className="bg-[#ceff00]/[0.04] p-4 font-medium text-[#ececee]">
                    {row.freshcast}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
