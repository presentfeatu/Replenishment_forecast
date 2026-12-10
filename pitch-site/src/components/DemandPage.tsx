import { ArrowLeft, ArrowRight, Building2 } from 'lucide-react';
import type { PageView } from '../types/audience';
import type { ContactPrefillRequest, ContactRole } from '../lib/contactState';
import { PainPointsSection } from './PainPointsSection';
import { ProductProofSection } from './ProductProofSection';
import { RoiCalculatorSection } from './RoiCalculatorSection';
import { RoadmapSection } from './RoadmapSection';
import { ContactSection } from './ContactSection';

interface DemandPageProps {
  onNavigate: (view: PageView) => void;
  onRequestPilot: (intent: string, scaleOrStage?: string) => void;
  contactRole: ContactRole;
  onContactRoleChange: (role: ContactRole) => void;
  prefillRequest: ContactPrefillRequest | null;
}

export function DemandPage({
  onNavigate,
  onRequestPilot,
  contactRole,
  onContactRoleChange,
  prefillRequest,
}: DemandPageProps) {
  return (
    <div className="bg-[#161618]">
      {/* 需求方专属子页头 */}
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
              onClick={() => onNavigate('investor')}
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#a0a0a8] transition-colors hover:text-[#ceff00]"
            >
              <span>去看看产业与资本合作</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-8 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#ceff00] px-3 py-1 font-mono text-xs font-semibold text-[#161618]">
              <Building2 className="h-3.5 w-3.5" />
              <span>DEMAND PERSPECTIVE // 需求方专属视图</span>
            </span>
            <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] text-[#ececee] sm:text-5xl sm:leading-[1.1]">
              不换 POS、前 4 周零风险
              <span className="mt-1.5 block text-[#ceff00]">
                先用您自己门店的真实账本验证省多少钱
              </span>
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
              专为即时零售闪电仓仓主、区域本土便利店连锁及 OPC 企业需求方整理：聚焦一线报损与极端波动解法、已就绪 V1 实机能力、单店 ROI 测算与零风险影子试点方案。
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onRequestPilot('申请 4 周免费影子试点')}
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#ceff00] px-5 py-2.5 text-xs font-semibold text-[#161618] hover:bg-[#d9ff33]"
              >
                <span>直接申请 4 周免费影子试点</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('roi-calculator')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-5 py-2.5 text-xs font-medium text-[#ececee] transition-colors hover:border-[#383840]"
              >
                <span>先算一下我门店能省多少钱</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <PainPointsSection lens="demand" />
      <ProductProofSection lens="demand" />
      <RoiCalculatorSection
        lens="demand"
        onApplyPilotWithScale={(scaleLabel) =>
          onRequestPilot('申请 4 周免费影子试点', scaleLabel)
        }
      />
      <RoadmapSection lens="demand" />
      <ContactSection
        activeRole={contactRole}
        onRoleChange={onContactRoleChange}
        prefillRequest={prefillRequest}
      />
    </div>
  );
}
