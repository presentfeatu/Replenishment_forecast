import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Briefcase,
  Database,
  Calculator,
  Bot,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import type { PageView } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface OverviewPageProps {
  onNavigate: (view: PageView) => void;
  onApplyPilot: () => void;
}

const CORE_FACTS = [
  { index: '01', value: 'V1 已就绪', label: '可实机试跑 · 现开放首批 10 店免费试点' },
  { index: '02', value: '0 风险', label: '不换 POS · 前 4 周影子对照试点' },
  { index: '03', value: '↓ 90%+', label: 'V2 专用模型切换后 Token 降幅' },
  { index: '04', value: '2 类真客群', label: '闪电仓 + 10–200 店区域连锁' },
];

const THREE_STEPS = [
  {
    step: 'STEP // 01',
    icon: Database,
    title: '挂载现有流水，零二次录入',
    desc: '不替代现有收银系统，直接读取银豹 / 科脉 / 美团闪电仓流水与在途库存，先校准账实，天级接入。',
  },
  {
    step: 'STEP // 02',
    icon: Calculator,
    title: '确定性算账 + 极端场景副驾驶',
    desc: '核心采购箱规 100% 由可溯源公式算出（防幻觉）；AI 专注台风停航、候鸟潮汐与突发大促的受控系数调整。',
  },
  {
    step: 'STEP // 03',
    icon: Bot,
    title: '临期软出清 + 企微/飞书晨报',
    desc: '无需改造电子价签，自动生成临期组合打折策略并推送店长企微，每日 5 分钟复核即可确认下单。',
  },
];

export function OverviewPage({ onNavigate, onApplyPilot }: OverviewPageProps) {
  const [pilotSlots, setPilotSlots] = useState<{
    totalSlots: number;
    enrolledSlots: number;
  }>({
    totalSlots: SITE_CONFIG.pilotProgram.totalSlots,
    enrolledSlots: SITE_CONFIG.pilotProgram.enrolledSlots,
  });

  useEffect(() => {
    const url = SITE_CONFIG.contact.pilotProgressUrl;
    if (!url) return;
    let cancelled = false;
    fetch(url)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { totalSlots?: number; enrolledSlots?: number } | null) => {
        if (!cancelled && data && typeof data.enrolledSlots === 'number') {
          setPilotSlots({
            totalSlots: data.totalSlots || SITE_CONFIG.pilotProgram.totalSlots,
            enrolledSlots: data.enrolledSlots,
          });
        }
      })
      .catch(() => {
        // Fallback silently to SITE_CONFIG.pilotProgram
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="bg-[#161618]">
      {/* 1. 一句话说清项目：极简 Hero */}
      <section className="hero-pinstripe border-b border-[#29292e] pb-14 pt-14 sm:pb-20 sm:pt-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#29292e] bg-[#1d1d20] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[#a0a0a8]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                <span>{SITE_CONFIG.brand.subTagline}</span>
              </div>

              <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#ececee] sm:text-5xl sm:leading-[1.12]">
                不换 POS 的 AI 智能补货大脑
                <span className="mt-2 block text-[#ceff00]">
                  少断货，少报损，多留净利润
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-sm leading-[1.7] text-[#a0a0a8] sm:text-base">
                专为<strong className="text-[#ececee]">即时零售闪电仓（1–30 仓）</strong>与
                <strong className="text-[#ececee]">区域连锁便利店（10–200 店）</strong>打造。直接接入现有流水，3 分钟输出精准采购单与临期出清方案。
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2.5 sm:min-w-[260px] lg:items-end">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#a0a0a8]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ceff00] opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ceff00]" />
                </span>
                V1 实机在线 · 内置牵牛花/银豹示例仓
              </span>
              <a
                href={SITE_CONFIG.contact.workbenchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#ceff00] px-6 text-sm font-bold text-[#161618] ring-4 ring-[#ceff00]/15 transition-all hover:bg-[#d9ff33] hover:ring-[#ceff00]/30"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>在线试跑 AI 补货工作台</span>
                <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </div>

          {/* 首批 10 家免费试点店铺招募横幅 */}
          {(() => {
            const { freeTrialDays } = SITE_CONFIG.pilotProgram;
            const { totalSlots, enrolledSlots } = pilotSlots;
            const remaining = Math.max(0, totalSlots - enrolledSlots);
            return (
              <div className="mt-8 rounded-[12px] border border-[#ceff00]/45 bg-[#1d1d20] p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                  <div className="max-w-2xl">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#ceff00]/35 bg-[#ceff00]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#ceff00]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ceff00]" />
                      PILOT RECRUITMENT · 首批试点店铺招募中
                    </div>
                    <h2 className="mt-2.5 text-lg font-semibold tracking-tight text-[#ececee] sm:text-xl">
                      前 {totalSlots} 家报名店铺享 <span className="text-[#ceff00]">0 费用深度试点</span>
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8] sm:text-sm">
                      赠送 {freeTrialDays} 天全功能免费试用 + 1 对 1 协助导入牵牛花 / 银豹历史流水 + 专属断货与降损复盘报告，额满即恢复标准订阅价。
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col gap-3 sm:min-w-[260px]">
                    <div>
                      <div className="flex items-baseline justify-between font-mono text-xs">
                        <span className="text-[#a0a0a8]">当前招募进度</span>
                        <span className="tabular-nums">
                          <strong className="text-base font-bold text-[#ceff00]">
                            {enrolledSlots}
                          </strong>
                          <span className="text-[#82828b]"> / {totalSlots} 家</span>
                        </span>
                      </div>
                      <div className="mt-2 grid grid-cols-10 gap-1">
                        {Array.from({ length: totalSlots }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`h-2 rounded-[2px] transition-colors ${
                              idx < enrolledSlots
                                ? 'bg-[#ceff00]'
                                : 'border border-[#29292e] bg-[#161618]'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#82828b]">
                        <span>仅限 1–30 仓 / 门店优先</span>
                        <span className="text-[#ececee]">剩余 {remaining} 个名额</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onApplyPilot}
                      className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#ceff00] px-4 text-xs font-semibold text-[#161618] transition hover:bg-[#d9ff33]"
                    >
                      立即报名抢占免费名额
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] lg:grid-cols-4">
            {CORE_FACTS.map((fact) => (
              <div key={fact.index} className="bg-[#1d1d20] p-4 sm:p-5">
                <span className="font-mono text-[10px] text-[#82828b]">[{fact.index}]</span>
                <div className="mt-2 font-mono tabular-nums text-xl font-bold text-[#ceff00] sm:text-2xl">
                  {fact.value}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">{fact.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. 三步看懂项目运作原理 */}
      <section className="border-b border-[#29292e] py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
                HOW IT WORKS // 30 秒看懂核心闭环
              </span>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#ececee] sm:text-2xl">
                三步实现「算得准、不浪费、零硬件改造」
              </h2>
            </div>
            <span className="font-mono text-xs text-[#82828b]">
              NEUROSYMBOLIC AI · HUMAN-IN-THE-LOOP
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] md:grid-cols-3">
            {THREE_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="bg-[#1d1d20] p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-[#ceff00]">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-[#82828b]" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#ececee]">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#a0a0a8]">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. 核心分流入口：按身份进入专属页面 */}
      <section id="choose-role" className="py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              CHOOSE YOUR PERSPECTIVE // 选择您的身份继续深入
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
              两套专属深度视图，只看您最关心的账
            </h2>
            <p className="mt-2 text-sm text-[#a0a0a8]">
              我们已经将面向一线业务落地与面向资本商业研判的内容彻底拆分为两个独立页面，请按您的角色进入：
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* 入口 A：需求方视角 */}
            <div className="group flex flex-col justify-between rounded-[16px] border border-[#29292e] bg-[#1d1d20] p-7 transition-colors hover:border-[#ceff00] sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#ceff00]/30 bg-[#ceff00]/10 px-3 py-1 font-mono text-xs font-semibold text-[#ceff00]">
                    <Building2 className="h-3.5 w-3.5" />
                    <span>FOR DEMAND & RETAILERS</span>
                  </span>
                  <span className="font-mono text-xs text-[#82828b]">PAGE 01</span>
                </div>

                <h3 className="mt-5 text-2xl font-semibold tracking-tight text-[#ececee]">
                  我是需求提出方 / 门店与连锁负责人
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a0a0a8]">
                  适合 OPC 企业命题方、即时零售闪电仓仓主、区域便利店连锁老板及运营负责人，聚焦<strong className="text-[#ececee]">省钱账、实机能力与零风险试点</strong>。
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-[#29292e] pt-5 text-xs text-[#ececee]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ceff00]" />
                    <span>海南台风停航 / 旅游潮汐 / 极短保报损四大痛点解法</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ceff00]" />
                    <span>V1 已就绪三层架构实证（在途防重拦截 + 临期组合出清）</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ceff00]" />
                    <span>交互式单店/连锁 ROI 省钱测算器（按门店数实时算净利）</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ceff00]" />
                    <span>前 4 周零风险影子试点流程 & 一键预约 15 分钟实机演示</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('demand')}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#ceff00] py-3.5 text-sm font-semibold text-[#161618] transition-colors hover:bg-[#d9ff33]"
              >
                <span>进入需求方专属页面</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            {/* 入口 B：投资人视角 */}
            <div className="group flex flex-col justify-between rounded-[16px] border border-[#29292e] bg-[#1d1d20] p-7 transition-colors hover:border-[#ceff00] sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#22c55e]/30 bg-[#22c55e]/10 px-3 py-1 font-mono text-xs font-semibold text-[#22c55e]">
                    <Briefcase className="h-3.5 w-3.5" />
                    <span>FOR INVESTORS & ECOSYSTEM</span>
                  </span>
                  <span className="font-mono text-xs text-[#82828b]">PAGE 02</span>
                </div>

                <h3 className="mt-5 text-2xl font-semibold tracking-tight text-[#ececee]">
                  我是产业伙伴 / 资本合作方
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a0a0a8]">
                  适合早期天使/种子轮投资人、消费科技基金及 POS 生态伙伴，聚焦<strong className="text-[#ececee]">真伪需求验证、反套壳护城河与规模化 UE</strong>。
                </p>

                <ul className="mt-6 space-y-2.5 border-t border-[#29292e] pt-5 text-xs text-[#ececee]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
                    <span>海南一线 4 类客群穿透表（主动放弃夫妻店伪需求，只打 P0/P1）</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
                    <span>Afresh / o9 全球标杆背书 & Shelf Engine / Wasteless 三大避坑铁律</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
                    <span>ML + LLM 双引擎降本 90%+ 架构演进与千店 Token 成本推演</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" />
                    <span>高毛利轻资产 SaaS UE（&gt;80% 毛利）、实名竞品矩阵与融资对接</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('investor')}
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-[8px] border border-[#ceff00]/60 bg-[#161618] py-3.5 text-sm font-semibold text-[#ceff00] transition-colors hover:bg-[#ceff00] hover:text-[#161618]"
              >
                <span>进入产业与资本合作页</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
