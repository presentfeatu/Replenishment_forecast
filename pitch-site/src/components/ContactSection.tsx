import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Copy,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ArrowRight,
  FileText,
  Loader2,
  Mail,
  Send,
  Building2,
  Briefcase,
  Sparkles,
  X,
} from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { buildMailtoUrl, formatLeadSummary, type LeadFormPayload } from '../lib/leadFormatter';
import {
  applyPrefillRequest,
  applyRoleSwitch,
  DEFAULT_SCALE_BY_ROLE,
  DEMAND_INTENTS,
  INVESTOR_INTENTS,
  type ContactPrefillRequest,
  type ContactRole,
} from '../lib/contactState';

interface ContactSectionProps {
  activeRole: ContactRole;
  onRoleChange: (role: ContactRole) => void;
  prefillRequest: ContactPrefillRequest | null;
  lockedRole?: ContactRole;
  onOpenBp?: () => void;
}

async function copyToClipboardSafe(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ContactSection({
  activeRole: activeRoleProp,
  onRoleChange,
  prefillRequest,
  lockedRole,
  onOpenBp,
}: ContactSectionProps) {
  const activeRole: ContactRole = lockedRole ?? activeRoleProp;
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [scaleOrStage, setScaleOrStage] = useState<string>(DEFAULT_SCALE_BY_ROLE[activeRole]);
  const [posSystem, setPosSystem] = useState('美团闪电仓 / 牵牛花');
  const [posMenuOpen, setPosMenuOpen] = useState(false);
  const posMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!posMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (posMenuRef.current && !posMenuRef.current.contains(e.target as Node)) {
        setPosMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPosMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [posMenuOpen]);
  const [intent, setIntent] = useState<string>(
    activeRole === 'demand' ? DEMAND_INTENTS[0] : INVESTOR_INTENTS[0],
  );
  const [contact, setContact] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [endpointNotice, setEndpointNotice] = useState<string | null>(null);

  const [generatedSummary, setGeneratedSummary] = useState<string | null>(null);
  const [mailtoHref, setMailtoHref] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailedKey, setCopyFailedKey] = useState<string | null>(null);
  const [mailtoTriggered, setMailtoTriggered] = useState(false);
  const [endpointStatus, setEndpointStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>(
    'idle',
  );

  useEffect(() => {
    const next = applyRoleSwitch(
      { role: activeRole === 'demand' ? 'investor' : 'demand', scaleOrStage, intent },
      activeRole,
    );
    const validIntents: readonly string[] =
      activeRole === 'demand' ? DEMAND_INTENTS : INVESTOR_INTENTS;
    if (!validIntents.includes(intent)) {
      setIntent(next.intent);
      setScaleOrStage(next.scaleOrStage);
      setGeneratedSummary(null);
      setEndpointStatus('idle');
    }
  }, [activeRole]);

  useEffect(() => {
    if (!prefillRequest) return;
    const next = applyPrefillRequest(
      { role: activeRole, scaleOrStage, intent },
      prefillRequest,
    );
    setScaleOrStage(next.scaleOrStage);
    setIntent(next.intent);
    setGeneratedSummary(null);
    setEndpointStatus('idle');
  }, [prefillRequest]);

  function handleTabClick(nextRole: ContactRole) {
    if (nextRole === activeRole) return;
    const next = applyRoleSwitch({ role: activeRole, scaleOrStage, intent }, nextRole);
    setScaleOrStage(next.scaleOrStage);
    setIntent(next.intent);
    setGeneratedSummary(null);
    setEndpointStatus('idle');
    onRoleChange(nextRole);
  }

  async function copyText(key: string, text: string) {
    const ok = await copyToClipboardSafe(text);
    if (ok) {
      setCopyFailedKey(null);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } else {
      setCopiedKey(null);
      setCopyFailedKey(key);
      setTimeout(() => setCopyFailedKey(null), 3000);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: LeadFormPayload = {
      role: activeRole,
      name,
      organization,
      scaleOrStage,
      posSystem: activeRole === 'demand' ? posSystem : undefined,
      intent,
      contact,
      notes,
    };

    const summary = formatLeadSummary(payload);
    setGeneratedSummary(summary);
    setMailtoTriggered(false);
    setMailtoHref(buildMailtoUrl(SITE_CONFIG.contact.email, payload));

    if (SITE_CONFIG.contact.leadEndpointUrl) {
      setEndpointStatus('sending');
      setEndpointNotice(null);
      try {
        const res = await fetch(SITE_CONFIG.contact.leadEndpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            email: activeRole === 'demand' ? email.trim() || undefined : undefined,
            source: 'pitch_site',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          autoIssued?: boolean;
          emailSent?: boolean;
          error?: string;
        };
        if (res.ok) {
          setEndpointStatus('sent');
          if (data.autoIssued && data.emailSent) {
            setEndpointNotice('已自动发放 30 天试用密钥至您的邮箱，请查收');
          } else {
            setEndpointNotice('已提交至 FreshCast 审核后台，工作人员将第一时间联系您');
          }
        } else {
          setEndpointStatus('failed');
          setEndpointNotice(data.error || '自动提交未达，请直接复制发微信或发邮件');
        }
      } catch {
        setEndpointStatus('failed');
        setEndpointNotice('自动提交未达，请直接复制发微信或发邮件');
      }
    }
  }

  const intentOptions = activeRole === 'demand' ? DEMAND_INTENTS : INVESTOR_INTENTS;

  const inputClass =
    'mt-1.5 w-full rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5 text-sm text-[#ececee] placeholder-[#4d4d55] outline-none transition-colors focus:border-[#ceff00]';

  return (
    <section id="contact" className="bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
            {activeRole === 'demand'
              ? '09 // PILOT & DEMO APPLICATION'
              : '09 // PARTNER & CAPITAL ACCESS'}
          </span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            {activeRole === 'demand'
              ? '下一步：用 15 分钟实机演示或 4 周影子试点开启合作'
              : '下一步：查看完整商业计划书或预约深度合作交流'}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8]">
            {activeRole === 'demand'
              ? '面向即时零售闪电仓与区域便利店连锁负责人，填写后立即生成规范试点意向单并同步至审核后台。'
              : '面向产业生态伙伴、POS 渠道服务商与早期投资机构，可直接在下方在线查看商业计划书 PDF 或提交合作意向。'}
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 左侧：留资表单 */}
          <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8 lg:col-span-7">
            {lockedRole ? (
              <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#ceff00]/30 bg-[#161618] px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#ceff00]">
                  {activeRole === 'demand' ? (
                    <>
                      <Building2 className="h-4 w-4" />
                      <span>需求方 / 闪电仓 / 连锁 · 专属通道</span>
                    </>
                  ) : (
                    <>
                      <Briefcase className="h-4 w-4" />
                      <span>产业伙伴 / 资本合作 · 专属通道</span>
                    </>
                  )}
                </div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#82828b]">
                  {activeRole === 'demand' ? 'DEMAND' : 'PARTNER'}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 rounded-[8px] border border-[#29292e] bg-[#161618] p-1">
                <button
                  type="button"
                  onClick={() => handleTabClick('demand')}
                  className={`flex items-center justify-center gap-2 rounded-[6px] py-2.5 text-xs font-semibold transition-colors ${
                    activeRole === 'demand'
                      ? 'bg-[#ceff00] text-[#161618]'
                      : 'text-[#a0a0a8] hover:text-[#ececee]'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  <span>需求方 / 闪电仓 / 连锁</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabClick('investor')}
                  className={`flex items-center justify-center gap-2 rounded-[6px] py-2.5 text-xs font-semibold transition-colors ${
                    activeRole === 'investor'
                      ? 'bg-[#ceff00] text-[#161618]'
                      : 'text-[#a0a0a8] hover:text-[#ececee]'
                  }`}
                >
                  <Briefcase className="h-4 w-4" />
                  <span>产业伙伴 / 资本合作</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="lead-name" className="block font-mono text-xs text-[#a0a0a8]">
                    您的称呼 <span className="text-[#ceff00]">*</span>
                  </label>
                  <input
                    id="lead-name"
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：王总 / 李经理"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="lead-org" className="block font-mono text-xs text-[#a0a0a8]">
                    {activeRole === 'demand' ? '企业 / 连锁或仓品牌' : '基金 / 机构名称'}{' '}
                    <span className="text-[#ceff00]">*</span>
                  </label>
                  <input
                    id="lead-org"
                    required
                    type="text"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder={
                      activeRole === 'demand' ? '如：海口 XX 闪电仓 / XX 连锁' : '如：XX 消费科技基金'
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="lead-scale" className="block font-mono text-xs text-[#a0a0a8]">
                    {activeRole === 'demand' ? '门店 / 前置仓规模' : '主要关注阶段'}
                  </label>
                  <input
                    id="lead-scale"
                    type="text"
                    value={scaleOrStage}
                    onChange={(e) => setScaleOrStage(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {activeRole === 'demand' ? (
                  <div ref={posMenuRef} className="relative">
                    <label htmlFor="lead-pos" className="block font-mono text-xs text-[#a0a0a8]">
                      当前 POS / 订单系统
                    </label>
                    <button
                      id="lead-pos"
                      type="button"
                      onClick={() => setPosMenuOpen((v) => !v)}
                      className={`mt-1.5 flex w-full items-center justify-between gap-2 rounded-[8px] border bg-[#161618] px-3.5 py-2.5 text-left text-sm text-[#ececee] transition ${
                        posMenuOpen ? 'border-[#ceff00]' : 'border-[#29292e] hover:border-[#383840]'
                      }`}
                    >
                      <span className="truncate">{posSystem}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#82828b] transition-transform duration-150 ${
                          posMenuOpen ? 'rotate-180 text-[#ceff00]' : ''
                        }`}
                      />
                    </button>
                    {posMenuOpen && (
                      <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-[10px] border border-[#383840] bg-[#1d1d20] p-1">
                        {[
                          { value: '美团闪电仓 / 牵牛花', tag: '闪电仓主流' },
                          { value: '银豹 POS', tag: '便利店主流' },
                          { value: '科脉 / 思迅 / 海鼎', tag: '区域连锁' },
                          { value: '自研或其他 POS', tag: '自定义适配' },
                        ].map((opt) => {
                          const active = opt.value === posSystem;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setPosSystem(opt.value);
                                setPosMenuOpen(false);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-3 py-2 text-left text-xs transition ${
                                active
                                  ? 'bg-[#ceff00]/12 text-[#ececee]'
                                  : 'text-[#a0a0a8] hover:bg-[#232327] hover:text-[#ececee]'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <span className="font-medium">{opt.value}</span>
                                <span className="rounded bg-[#161618] px-1.5 py-0.5 font-mono text-[10px] text-[#82828b]">
                                  {opt.tag}
                                </span>
                              </span>
                              {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#ceff00]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label htmlFor="lead-contact-inv" className="block font-mono text-xs text-[#a0a0a8]">
                      联系方式（微信 / 手机 / 邮箱） <span className="text-[#ceff00]">*</span>
                    </label>
                    <input
                      id="lead-contact-inv"
                      required
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="方便我们安排实机演示与进一步对接"
                      className={inputClass}
                    />
                  </div>
                )}
              </div>

              {activeRole === 'demand' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lead-contact-dem" className="block font-mono text-xs text-[#a0a0a8]">
                      联系方式（微信 / 手机号） <span className="text-[#ceff00]">*</span>
                    </label>
                    <input
                      id="lead-contact-dem"
                      required
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="用于安排实机演示或试点对接"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="lead-email-dem" className="block font-mono text-xs text-[#a0a0a8]">
                      接收密钥邮箱（选填）
                    </label>
                    <input
                      id="lead-email-dem"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="审核通过后用于发送试用密钥"
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div>
                <span className="block font-mono text-xs text-[#a0a0a8]">核心合作意向</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {intentOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setIntent(opt)}
                      className={`rounded-[6px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                        intent === opt
                          ? 'border-[#ceff00] bg-[#ceff00] font-semibold text-[#161618]'
                          : 'border-[#29292e] bg-[#161618] text-[#a0a0a8] hover:border-[#383840] hover:text-[#ececee]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="lead-notes" className="block font-mono text-xs text-[#a0a0a8]">
                  补充说明（选填）
                </label>
                <textarea
                  id="lead-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    activeRole === 'demand'
                      ? '如：目前最头疼的是鲜食报损、多平台库存割裂还是台风/旅游波动？'
                      : '如：重点关注单店 UE、闪电仓试点进度或期望沟通的时间窗口'
                  }
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={endpointStatus === 'sending'}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-[#ceff00] py-3 text-sm font-semibold text-[#161618] transition-colors hover:bg-[#d9ff33] disabled:cursor-wait disabled:opacity-75"
              >
                {endpointStatus === 'sending' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>正在提交意向单…</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>生成对接意向单并获取直联方式</span>
                  </>
                )}
              </button>

              {activeRole === 'investor' && (
                <div className="flex flex-col gap-2 rounded-[10px] border border-[#29292e] bg-[#161618] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#ceff00]/30 bg-[#ceff00]/10 text-[#ceff00]">
                      <FileText className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#ececee]">
                        FreshCast 鲜算补货 · 完整商业计划书（2026）
                      </div>
                      <div className="truncate font-mono text-[11px] text-[#82828b]">
                        10 页文档版 PDF · 含调研 / ROI / 80万种子轮财务模型
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBp?.()}
                      className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#ceff00]/50 bg-[#ceff00]/12 px-3 py-1.5 text-xs font-semibold text-[#ceff00] transition hover:bg-[#ceff00] hover:text-[#161618]"
                    >
                      <span>在线查看 BP</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <a
                      href={SITE_CONFIG.contact.bpPdfUrl}
                      download={SITE_CONFIG.contact.bpPdfDownloadName}
                      className="inline-flex items-center gap-1 rounded-[7px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1.5 text-xs font-medium text-[#a0a0a8] transition hover:border-[#383840] hover:text-[#ececee]"
                      title="下载完整商业计划书 PDF"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>下载</span>
                    </a>
                  </div>
                </div>
              )}
            </form>
          </div>

          {generatedSummary && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              onClick={() => setGeneratedSummary(null)}
            >
              <div
                className="w-full max-w-lg rounded-[16px] border border-[#29292e] bg-[#1d1d20] p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[#ceff00]/35 bg-[#ceff00]/10 text-[#ceff00]">
                      {endpointStatus === 'sending' ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-5 w-5" />
                      )}
                    </span>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#ceff00]">
                        {endpointStatus === 'sending'
                          ? 'SUBMITTING // 提交中'
                          : 'SUBMITTED // 感谢提交'}
                      </div>
                      <h3 className="mt-0.5 text-lg font-semibold text-[#ececee]">
                        {endpointStatus === 'sending'
                          ? '正在同步您的对接意向…'
                          : '感谢您的提交！我们已收到对接意向'}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGeneratedSummary(null)}
                    className="rounded-[8px] p-1.5 text-[#82828b] transition hover:bg-[#26262a] hover:text-[#ececee]"
                    aria-label="关闭弹窗"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 text-xs leading-relaxed">
                  {endpointStatus === 'sending' && (
                    <div className="flex items-center gap-2 rounded-[10px] border border-[#ceff00]/35 bg-[#ceff00]/8 px-3.5 py-2.5 text-[#ceff00]">
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span>正在同步至 FreshCast 审核后台…</span>
                    </div>
                  )}
                  {endpointStatus === 'sent' && (
                    <div className="flex items-start gap-2 rounded-[10px] border border-[#22c55e]/35 bg-[#22c55e]/10 px-3.5 py-2.5 text-[#4ade80]">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        {endpointNotice || '已提交至 FreshCast 审核后台，工作人员将尽快与您联系。'}
                      </span>
                    </div>
                  )}
                  {endpointStatus === 'failed' && (
                    <div className="rounded-[10px] border border-[#f59e0b]/35 bg-[#f59e0b]/10 px-3.5 py-2.5 text-[#fbbf24]">
                      {endpointNotice || '在线同步暂未达，您可直接复制下方意向单发送微信或邮件。'}
                    </div>
                  )}
                </div>

                {activeRole === 'investor' && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#ceff00]/30 bg-[#161618] px-3.5 py-2.5">
                    <div className="flex items-center gap-2 text-xs text-[#ececee]">
                      <FileText className="h-4 w-4 shrink-0 text-[#ceff00]" />
                      <span className="font-medium">完整商业计划书（PDF）已就绪</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setGeneratedSummary(null);
                          onOpenBp?.();
                        }}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#ceff00] px-3 py-1.5 text-xs font-semibold text-[#161618] transition hover:bg-[#d9ff33]"
                      >
                        <span>立即查看 BP</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <a
                        href={SITE_CONFIG.contact.bpPdfUrl}
                        download={SITE_CONFIG.contact.bpPdfDownloadName}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1.5 text-xs text-[#a0a0a8] transition hover:text-[#ececee]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>下载</span>
                      </a>
                    </div>
                  </div>
                )}

                <pre className="mt-4 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-[10px] border border-[#29292e] bg-[#161618] p-4 font-mono text-xs leading-relaxed text-[#ececee]">
                  {generatedSummary}
                </pre>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('summary', generatedSummary)}
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#ceff00] px-4 py-2 text-xs font-semibold text-[#161618] hover:bg-[#d9ff33]"
                    >
                      {copiedKey === 'summary' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>已复制，直接发微信</span>
                        </>
                      ) : copyFailedKey === 'summary' ? (
                        <span>请长按上方文本手动复制</span>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>复制意向单（发微信）</span>
                        </>
                      )}
                    </button>
                    <a
                      href={mailtoHref}
                      onClick={() => {
                        setMailtoTriggered(true);
                        window.setTimeout(() => setMailtoTriggered(false), 5000);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3.5 py-2 text-xs font-medium transition ${
                        mailtoTriggered
                          ? 'border-[#ceff00]/50 bg-[#ceff00]/12 text-[#ceff00]'
                          : 'border-[#29292e] bg-[#161618] text-[#ececee] hover:border-[#383840] hover:bg-[#232327]'
                      }`}
                    >
                      {mailtoTriggered ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#ceff00]" />
                          <span>正在唤起本机邮箱…</span>
                        </>
                      ) : (
                        <>
                          <Mail className="h-3.5 w-3.5 text-[#ceff00]" />
                          <span>唤起本机邮箱</span>
                        </>
                      )}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => setGeneratedSummary(null)}
                    className="rounded-[8px] px-3 py-2 text-xs text-[#82828b] transition hover:bg-[#26262a] hover:text-[#ececee]"
                  >
                    完成关闭
                  </button>
                </div>
                {mailtoTriggered && (
                  <p className="mt-2.5 text-[11px] text-[#a0a0a8]">
                    已尝试打开本机默认邮箱客户端。若浏览器未弹出邮件窗口，说明本机未绑定默认邮箱，可直接点击左侧「复制意向单」发送微信。
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 右侧：项目阶段、融资诉求与直联卡片 */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-5">
            <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6">
              <div className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#ceff00]/30 bg-[#ceff00]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#ceff00]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>STAGE & RESOURCE REQUEST</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-[#ececee]">
                {SITE_CONFIG.financing.stage}
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-[#a0a0a8]">
                <strong className="text-[#ececee]">融资定位：</strong>
                {SITE_CONFIG.financing.targetFunding}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#a0a0a8]">
                <strong className="text-[#ececee]">资金规划：</strong>
                {SITE_CONFIG.financing.fundUsage}
              </p>
              <div className="mt-4 border-t border-[#29292e] pt-4">
                <p className="font-mono text-xs font-semibold text-[#ececee]">
                  我们正在寻找 3 类关键伙伴：
                </p>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#a0a0a8]">
                  {SITE_CONFIG.financing.strategicResourcesNeeded.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6">
              <h3 className="text-sm font-semibold text-[#ececee]">
                商务与技术直联方式 · FreshCast
              </h3>
              <p className="mt-1 font-mono text-xs text-[#82828b]">{SITE_CONFIG.contact.city}</p>

              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5">
                  <div className="min-w-0 truncate">
                    <span className="text-[#82828b]">商务微信：</span>
                    <strong className="font-mono text-[#ececee]">
                      {SITE_CONFIG.contact.wechatId}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('wechat', SITE_CONFIG.contact.wechatId)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1 font-mono text-[11px] font-medium text-[#ceff00] hover:border-[#ceff00]/50"
                  >
                    {copiedKey === 'wechat' ? (
                      <>
                        <Check className="h-3 w-3 text-[#22c55e]" />
                        <span>已复制</span>
                      </>
                    ) : copyFailedKey === 'wechat' ? (
                      <span className="text-[#f59e0b]">手动复制</span>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>复制</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5">
                  <div className="min-w-0 truncate">
                    <span className="text-[#82828b]">商务邮箱：</span>
                    <strong className="font-mono text-[#ececee]">
                      {SITE_CONFIG.contact.email}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('email', SITE_CONFIG.contact.email)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1 font-mono text-[11px] font-medium text-[#ceff00] hover:border-[#ceff00]/50"
                  >
                    {copiedKey === 'email' ? (
                      <>
                        <Check className="h-3 w-3 text-[#22c55e]" />
                        <span>已复制</span>
                      </>
                    ) : copyFailedKey === 'email' ? (
                      <span className="text-[#f59e0b]">手动复制</span>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>复制</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
