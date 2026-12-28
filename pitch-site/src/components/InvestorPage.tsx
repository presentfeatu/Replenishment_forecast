import { ArrowLeft, ArrowRight, Briefcase } from 'lucide-react';
import type { PageView } from '../types/audience';
import type { ContactPrefillRequest, ContactRole } from '../lib/contactState';
import { MarketAndGuardrailsSection } from './MarketAndGuardrailsSection';
import { TechEvolutionSection } from './TechEvolutionSection';
import { BusinessModelSection } from './BusinessModelSection';
import { CompetitiveMatrixSection } from './CompetitiveMatrixSection';
import { RoadmapSection } from './RoadmapSection';
import { ContactSection } from './ContactSection';

interface InvestorPageProps {
  onNavigate: (view: PageView) => void;
  onOpenBp: () => void;
  onRequestMeeting: (role: ContactRole, intent: string) => void;
  onContactRoleChange: (role: ContactRole) => void;
  prefillRequest: ContactPrefillRequest | null;
}

export function InvestorPage({
  onNavigate,
  onOpenBp,
  onRequestMeeting,
  onContactRoleChange,
  prefillRequest,
}: InvestorPageProps) {
  return (
    <div className="bg-[#161618]">
      {/* 投资人专属子页头 */}
      <section className="hero-pinstripe border-b border-[#29292e] pb-12 pt-10 sm:pb-16 sm:pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('overview')}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#a0a0a8] transition-colors hover:text-[#ceff00]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回项目总览</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('demand')}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#a0a0a8] transition-colors hover:text-[#ceff00]"
            >
              <span>去看看需求方视角</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-8 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-3 py-1 font-mono text-xs font-semibold text-[#22c55e]">
              <Briefcase className="h-3.5 w-3.5" />
              <span>PARTNERS &amp; CAPITAL // 产业伙伴与资本合作</span>
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] text-[#ececee] sm:text-5xl sm:leading-[1.1]">
              拒绝伪需求与 AI 套壳泡沫
              <span className="mt-1.5 block text-[#ceff00]">
                轻资产 POS 外挂大脑 + 零 Token 规模化盈利模型
              </span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
              面向早期投资人与产业生态伙伴：完整呈现海南一线 4 类客群穿透验证、全球先驱三大避坑铁律、ML+LLM 双引擎成本结构、单店 UE（&gt;80% 毛利）、实名竞品矩阵与融资规划。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  onRequestMeeting('investor', '获取完整商业计划书（BP）与调研报告')
                }
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#ceff00] px-5 py-2.5 text-xs font-semibold text-[#161618] hover:bg-[#d9ff33]"
              >
                <span>获取完整 BP 与预约深度交流</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('market-gap')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-5 py-2.5 text-xs font-medium text-[#ececee] transition-colors hover:border-[#383840]"
              >
                <span>先看海南 4 类客群穿透表</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <MarketAndGuardrailsSection lens="investor" />
      <TechEvolutionSection lens="investor" />
      <BusinessModelSection
        lens="investor"
        onSelectTier={(role, intent) => onRequestMeeting(role, intent)}
      />
      <CompetitiveMatrixSection lens="investor" />
      <RoadmapSection lens="investor" />
      <ContactSection
        activeRole="investor"
        lockedRole="investor"
        onOpenBp={onOpenBp}
        onRoleChange={onContactRoleChange}
        prefillRequest={prefillRequest}
      />
    </div>
  );
}
