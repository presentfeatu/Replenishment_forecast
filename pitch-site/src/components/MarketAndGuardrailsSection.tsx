import {
  ShieldAlert,
  Globe2,
  Compass,
  Ban,
  Wrench,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { AudienceLens } from '../types/audience';

interface MarketAndGuardrailsSectionProps {
  lens: AudienceLens;
}

const HAINAN_SEGMENTS = [
  {
    segment: '1. 单体夫妻店 / 传统杂货店（1–5 店）',
    sample: '社区、城中村烟酒槟榔杂货店',
    verdict: '主动放弃 · 伪需求',
    verdictType: 'reject' as const,
    reason:
      '鲜食占比 <10%，主力是烟酒水标品；几乎不做日常盘点、账实不符，对独立 SaaS 零付费意愿。',
  },
  {
    segment: '2. 全国头部品牌加盟店',
    sample: '海南美宜佳（~620 店）、海南罗森（~200 店）',
    verdict: '切不进去 · 总部锁死',
    verdictType: 'reject' as const,
    reason:
      '订货系统由总部强绑定（华为云/日系 AI 订货），加盟商无权外接第三方软件，不浪费 BD 精力。',
  },
  {
    segment: '3. 即时零售前置仓 / 景区园区精品店（1–30 仓/店）',
    sample: '海口/三亚美团闪电仓仓主、免税城/高校/生态软件园周边',
    verdict: 'P0 首批种子客户 · 隐形蓝海',
    verdictType: 'p0' as const,
    reason:
      '订单 100% 线上化、账实最干净、3,000–5,000 SKU 跨多平台割裂；年轻创业老板极度认可 AI 提效 ROI。',
  },
  {
    segment: '4. 本土区域连锁 / 社区生鲜超市（10–200 店）',
    sample: '对标海南宜之客、易买、旺佳旺社区店等本土区域连锁',
    verdict: 'P1 标杆主力 · 真实夹心层',
    verdictType: 'p1' as const,
    reason:
      '买不起多点/RELEX，现有银豹/科脉只有静态公式；急需鲜食/乳品短保专区降损及台风潮汐应对。',
  },
];

const GUARDRAILS = [
  {
    icon: Ban,
    tag: '吸取 Shelf Engine 教训',
    title: '绝不碰“包销兜底”重资产模式',
    detail:
      '曾融资 7,000 万美元的 Shelf Engine 因替商超兜底过期生鲜导致 UE 承压，于 2025 年 3 月被 Crisp 收购。鲜算补货坚持纯轻资产软件 SaaS，绝不背负库存资产负债表。',
  },
  {
    icon: Wrench,
    tag: '吸取 Wasteless 教训',
    title: '绕开硬件改造高摩擦坑',
    detail:
      'Wasteless 过度依赖老旧 POS 深度改造与电子价签，销售周期极长。我们采用“软促销套餐 + 企微/飞书轻触达”，零硬件改造成本、零二次录入，天级即可接入。',
  },
  {
    icon: ClipboardCheck,
    tag: '直面一线头号杀手',
    title: '先治“账实不符”，从高净度场景切入',
    detail:
      '优先切入 100% 扫码出库的闪电仓与短保专区；同时用 V1 盘点 CSV 校准 + 4 周影子体检先把在架/在途数据跑准，建立信任后再放权下单。',
  },
];

export function MarketAndGuardrailsSection({ lens }: MarketAndGuardrailsSectionProps) {
  return (
    <section id="market-gap" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              04 // MARKET VALIDATION & SEGMENTATION
            </span>
            {lens === 'investor' && (
              <span className="rounded-[4px] border border-[#ceff00]/40 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                投资人核心验证 · 说真话不吹泡沫
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            穿透「哑铃型断层」：拒绝夫妻店伪需求，只打 2 类真实买单客群
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            很多商业计划把“全国数百万夫妻店”当成蓝海——这是最大的认知陷阱。我们以<strong className="text-[#ececee]">海南（海口、三亚）零售市场</strong>为真实样本穿透验证，将 1–200 家店拆成 4 类客群，清晰划出<strong className="text-[#ceff00]">“绝不碰的伪需求”</strong>与<strong className="text-[#ceff00]">“真正付费的能力空白”</strong>。
          </p>
        </div>

        {/* 海南样本四类客群穿透表 */}
        <div className="mt-10 overflow-x-auto rounded-[12px] border border-[#29292e] bg-[#1d1d20]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#29292e] bg-[#161618] px-5 py-3">
            <span className="font-mono text-xs font-semibold text-[#ececee]">
              FIELD VALIDATION // 1–200 家中小零售客群穿透表（海南海口/三亚样本）
            </span>
            <span className="font-mono text-[11px] text-[#82828b]">
              SOURCE: 2026.12 一线市场调研报告
            </span>
          </div>
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#29292e] font-mono text-[11px] uppercase tracking-wider text-[#82828b]">
                <th className="p-4 font-medium">细分客群</th>
                <th className="p-4 font-medium">海南典型样本</th>
                <th className="p-4 font-medium">战略判断</th>
                <th className="p-4 font-medium">底层商业真相</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#29292e]">
              {HAINAN_SEGMENTS.map((row) => {
                const isTarget = row.verdictType === 'p0' || row.verdictType === 'p1';
                return (
                  <tr
                    key={row.segment}
                    className={
                      row.verdictType === 'p0'
                        ? 'bg-[#ceff00]/[0.04]'
                        : row.verdictType === 'p1'
                          ? 'bg-[#232327]/70'
                          : 'bg-[#1d1d20]'
                    }
                  >
                    <td className="p-4 font-semibold text-[#ececee]">{row.segment}</td>
                    <td className="p-4 text-[#a0a0a8]">{row.sample}</td>
                    <td className="p-4 whitespace-nowrap">
                      {row.verdictType === 'p0' ? (
                        <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#ceff00] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#161618]">
                          <CheckCircle2 className="h-3 w-3" />
                          {row.verdict}
                        </span>
                      ) : row.verdictType === 'p1' ? (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#22c55e]">
                          <CheckCircle2 className="h-3 w-3" />
                          {row.verdict}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#ef4444]/30 bg-[#ef4444]/10 px-2 py-0.5 font-mono text-[11px] text-[#ef4444]">
                          <XCircle className="h-3 w-3" />
                          {row.verdict}
                        </span>
                      )}
                    </td>
                    <td className={`p-4 leading-relaxed ${isTarget ? 'text-[#ececee]' : 'text-[#82828b]'}`}>
                      {row.reason}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 全球标杆背书条 */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex items-start gap-3.5 rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#22c55e]/30 bg-[#22c55e]/10 text-[#22c55e]">
              <Globe2 className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#ececee]">
                全球标杆验证：Afresh 累计融资超 1.8 亿美元
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#a0a0a8]">
                2026 年 4 月再获 3,400 万美元融资，服务超 12,500 个商超部门，实证最高可降 25% 生鲜损耗——证明“纯 B2B SaaS + 可量化降损 ROI”是百亿级真实赛道。
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] border border-[#ceff00]/30 bg-[#ceff00]/10 text-[#ceff00]">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#ececee]">
                架构路线与国际最前沿同频：Neurosymbolic AI
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[#a0a0a8]">
                确定性公式算账 + 大模型护栏 + 人工采纳，与 o9 Solutions 的神经符号 AI 及 Blue Yonder 的提示词驱动人机协同方向完全一致。
              </p>
            </div>
          </div>
        </div>

        {/* 三大避坑铁律 */}
        <div className="mt-10">
          <div className="mb-4 flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#ececee]">
            <ShieldAlert className="h-4 w-4 text-[#f59e0b]" />
            <span>ANTI-PITFALL GUARDRAILS // 从全球先驱教训沉淀的三大铁律</span>
          </div>
          <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] md:grid-cols-3">
            {GUARDRAILS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-[#1d1d20] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-[4px] border border-[#29292e] bg-[#161618] px-2 py-0.5 font-mono text-[11px] text-[#a0a0a8]">
                      {item.tag}
                    </span>
                    <Icon className="h-4 w-4 text-[#82828b]" />
                  </div>
                  <h4 className="mt-3 text-base font-semibold text-[#ececee]">{item.title}</h4>
                  <p className="mt-2 text-xs leading-relaxed text-[#a0a0a8]">{item.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
