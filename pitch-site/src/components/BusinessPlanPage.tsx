import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileText,
  Send,
  Sparkles,
} from 'lucide-react';
import type { PageView } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface BusinessPlanPageProps {
  onNavigate: (view: PageView) => void;
  onRequestMeeting: (intent?: string) => void;
}

const CHAPTERS = [
  { id: 'bp-cover', num: '00', title: '核心概览' },
  { id: 'bp-summary', num: '01', title: '执行摘要' },
  { id: 'bp-market', num: '02', title: '客群与痛点' },
  { id: 'bp-product', num: '03', title: 'V1 已上线产品' },
  { id: 'bp-arch', num: '04', title: '架构与 V2 降本' },
  { id: 'bp-compete', num: '05', title: '竞争与避坑铁律' },
  { id: 'bp-model', num: '06', title: '商业模式与 ROI' },
  { id: 'bp-gtm', num: '07', title: '12 个月里程碑' },
  { id: 'bp-finance', num: '08', title: '80 万财务模型' },
  { id: 'bp-risk', num: '09', title: '风险与融资对接' },
] as const;

export function BusinessPlanPage({ onNavigate, onRequestMeeting }: BusinessPlanPageProps) {
  const [activeId, setActiveId] = useState<string>('bp-cover');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    const elements = CHAPTERS.map((c) => document.getElementById(c.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-110px 0px -60% 0px', threshold: 0.05 },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  function jumpToChapter(id: string) {
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  async function copyQuick(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f5f1] pb-24 text-[#27272a]">
      {/* 顶部文档阅读工具条（保持与深色导航栏统一的暗色风格） */}
      <div className="sticky top-14 z-40 border-b border-[#29292e] bg-[#161618]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('investor')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-[7px] border border-[#29292e] bg-[#1d1d20] px-3 py-1.5 text-xs font-medium text-[#a0a0a8] transition hover:border-[#383840] hover:text-[#ececee]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回生态与资本页</span>
            </button>
            <div className="hidden items-center gap-2 text-xs text-[#82828b] sm:flex">
              <FileText className="h-3.5 w-3.5 text-[#ceff00]" />
              <span className="font-medium text-[#ececee]">FreshCast 鲜算补货 · 商业计划书</span>
              <span className="rounded bg-[#1d1d20] px-1.5 py-0.5 font-mono text-[10px] text-[#ceff00]">
                2026 种子轮 · 80 万
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={SITE_CONFIG.contact.bpPdfUrl}
              download={SITE_CONFIG.contact.bpPdfDownloadName}
              className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#29292e] bg-[#1d1d20] px-3 py-1.5 text-xs font-medium text-[#ececee] transition hover:border-[#383840] hover:bg-[#232327]"
            >
              <Download className="h-3.5 w-3.5 text-[#ceff00]" />
              <span>下载 PDF 版</span>
            </a>
            <button
              type="button"
              onClick={() => onRequestMeeting('种子轮 / 天使轮投资意向沟通')}
              className="inline-flex items-center gap-1.5 rounded-[7px] bg-[#ceff00] px-3.5 py-1.5 text-xs font-semibold text-[#161618] transition hover:bg-[#d9ff33]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>预约深度交流</span>
            </button>
          </div>
        </div>

        {/* 移动端章节快捷切换条 */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-[#29292e]/70 px-4 py-2 lg:hidden">
          {CHAPTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => jumpToChapter(c.id)}
              className={`shrink-0 rounded-[6px] px-2.5 py-1 font-mono text-[11px] transition ${
                activeId === c.id
                  ? 'bg-[#ceff00] font-semibold text-[#161618]'
                  : 'bg-[#1d1d20] text-[#a0a0a8]'
              }`}
            >
              {c.num} {c.title}
            </button>
          ))}
        </div>
      </div>

      {/* 主体：左侧柔和目录 + 右侧护眼暖纸正文 */}
      <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-12">
        {/* 左侧目录 */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-32 rounded-[14px] border border-[#e5e3dc] bg-white p-4 shadow-[0_1px_3px_rgba(24,24,27,0.04)]">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#78777e]">
              CONTENTS // 章节导航
            </div>
            <nav className="mt-3 space-y-1" aria-label="商业计划书目录">
              {CHAPTERS.map((c) => {
                const active = activeId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => jumpToChapter(c.id)}
                    className={`flex w-full items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[12.5px] transition ${
                      active
                        ? 'bg-[#f1f6e4] font-semibold text-[#365314]'
                        : 'text-[#52525b] hover:bg-[#f6f5f1] hover:text-[#18181b]'
                    }`}
                  >
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-[#4d7c0f]' : 'text-[#a1a1aa]'
                      }`}
                    >
                      {c.num}
                    </span>
                    <span className="truncate">{c.title}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-4 border-t border-[#eceae3] pt-4">
              <div className="font-mono text-[10px] font-medium text-[#78777e]">快捷入口</div>
              <div className="mt-2 flex flex-col gap-1.5 text-xs">
                <a
                  href={SITE_CONFIG.contact.workbenchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#e5e3dc] bg-[#faf9f6] px-2.5 py-2 text-[#27272a] transition hover:border-[#c8c5ba] hover:bg-[#f1f6e4] hover:text-[#365314]"
                >
                  <span>实机体验 AI 工作站</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#4d7c0f]" />
                </a>
                <a
                  href={SITE_CONFIG.contact.bpPdfUrl}
                  download={SITE_CONFIG.contact.bpPdfDownloadName}
                  className="inline-flex items-center justify-between rounded-[8px] border border-[#e5e3dc] bg-[#faf9f6] px-2.5 py-2 text-[#52525b] transition hover:border-[#c8c5ba] hover:text-[#18181b]"
                >
                  <span>下载 10 页打印版 PDF</span>
                  <Download className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </aside>

        {/* 右侧 10 章正文 */}
        <article className="space-y-7 lg:col-span-9">
          {/* 00 COVER（柔和深石墨卡片，承接顶部深色导航，过渡至暖纸正文） */}
          <section
            id="bp-cover"
            className="scroll-mt-32 rounded-[16px] border border-[#2f3036] bg-[#222327] p-7 text-[#ececee] shadow-[0_6px_24px_rgba(24,24,27,0.08)] sm:p-10"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#d4ee7e]/25 bg-[#d4ee7e]/10 px-3 py-1 font-mono text-[11px] font-medium text-[#d4ee7e]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>NEUROSYMBOLIC AI · 零售供应链外挂补货大脑</span>
              </span>
              <span className="font-mono text-[11px] text-[#9b9ba4]">
                SEED ROUND BUSINESS PLAN · 2026.12
              </span>
            </div>

            <h1 className="mt-6 text-3xl font-bold tracking-tight text-[#f4f4f5] sm:text-4xl">
              不换 POS 的 AI 智能补货大脑
              <span className="mt-2 block text-[#d4ee7e]">少断货，少报损，多留净利润</span>
            </h1>

            <p className="mt-4 max-w-3xl text-[14px] leading-[1.8] text-[#c4c4cc]">
              面向买不起百万级重型 ERP、又受困于传统 POS 静态补货公式的
              <strong className="text-[#f4f4f5]"> 即时零售闪电仓（1–30 仓）</strong>与
              <strong className="text-[#f4f4f5]">区域连锁便利店（10–200 店）</strong>
              。直接挂载现有牵牛花 / 银豹 / 美团闪购流水，以「确定性算账防幻觉 + 实时气象 AI 精算 +
              临期组合出清 + 飞书/企微数字店助」跑通轻资产高毛利 SaaS 闭环。
            </p>

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  idx: '[01] 产品状态',
                  val: 'V1 已上线',
                  sub: '官网 + 多租户工作站可实机试跑，开放首批 10 店免费试点',
                },
                {
                  idx: '[02] 本轮融资',
                  val: '¥80 万',
                  sub: '种子轮启动资金，支撑 24 个月精干运营与样板落地',
                },
                {
                  idx: '[03] 首年目标',
                  val: '30+ 店',
                  sub: '年末达成 ARR ¥25 万+，季度续费率 ≥ 85%',
                },
                {
                  idx: '[04] 长期毛利',
                  val: '> 80%',
                  sub: 'V2 专用时序模型将单店月算力压至 ¥10 以内',
                },
              ].map((m) => (
                <div
                  key={m.idx}
                  className="rounded-[10px] border border-[#34353c] bg-[#2a2b30] p-4"
                >
                  <div className="font-mono text-[10px] text-[#9b9ba4]">{m.idx}</div>
                  <div className="mt-2 font-mono text-xl font-bold text-[#d4ee7e]">{m.val}</div>
                  <div className="mt-1.5 text-[11.5px] leading-relaxed text-[#bcbcc4]">{m.sub}</div>
                </div>
              ))}
            </div>
          </section>

          {/* 01 EXECUTIVE SUMMARY */}
          <section
            id="bp-summary"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              01 // EXECUTIVE SUMMARY · 执行摘要
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              用外挂式 AI 补货引擎，把大厂算法红利普惠给中小连锁
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              全球生鲜与便利店补货 AI 已被海外独角兽 Afresh（融资超 1.8 亿美元）及国内头部自研体系（便利蜂、罗森、美宜佳）验证为高
              ROI 刚需；但在 1–200 家店的中小连锁与即时零售闪电仓之间，存在显著的「哑铃型能力断层」。
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { val: '¥399 / ¥699', lbl: '单店 / 连锁月订阅定价', sub: '前 4 周免费影子对照试点', accent: true },
                { val: '0 硬件改造', lbl: '不换现有 POS / 收银', sub: '原生导入牵牛花 / 银豹 / 闪购' },
                { val: '↓ 90%+', lbl: 'V2 专用模型算力降幅', sub: '单店月成本从 ¥200 降至 < ¥10' },
                { val: '24 个月+', lbl: '80 万种子轮安全跑道', sub: '1–2 人极简团队严控烧钱' },
              ].map((k) => (
                <div
                  key={k.lbl}
                  className={`rounded-[11px] border p-4 ${
                    k.accent
                      ? 'border-[#d3e2b2] bg-[#f4f8e8]'
                      : 'border-[#eae8e1] bg-[#faf9f6]'
                  }`}
                >
                  <div className="font-mono text-lg font-bold text-[#18181b]">{k.val}</div>
                  <div className="mt-1 text-xs font-semibold text-[#27272a]">{k.lbl}</div>
                  <div className="mt-1 text-[11.5px] text-[#71717a]">{k.sub}</div>
                </div>
              ))}
            </div>

            <h3 className="mt-7 text-[15px] font-bold text-[#18181b]">
              核心投资逻辑（Why FreshCast &amp; Why Now）
            </h3>
            <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {[
                {
                  title: '1. 真客群验证：克制放弃伪需求，精准切入高周转夹心层',
                  body: '基于海南一线零售市场穿透调研，我们明确放弃“账实不符、无鲜食的夫妻小店”与“被总部锁死的全国加盟店”，精准锁定即时零售闪电仓（1–30 仓，100% 线上干净流水、3000–5000 SKU）作为首批 P0 种子客群，再向 10–200 家区域本土连锁复制。',
                },
                {
                  title: '2. 反套壳架构：神经符号（Neurosymbolic）防算术幻觉',
                  body: '与海外估值最高的供应链 AI 巨头 o9 路线同源：底层采购箱规、在途防重拦截 100% 由可溯源确定性公式算账；大模型只负责实时气象弹性、台风/大促等非线性突发事件理解（系数受控在 0.2×–3.0×），经店长对比确认后生效。',
                },
                {
                  title: '3. V1 已实机上线，拒绝 PPT 造车',
                  body: '目前已独立部署上线官网（freshcast.cn）与多租户补货工作站（app.freshcast.cn），内置 5,000 SKU 毫秒级引擎、三大平台原生 Excel 自动识别与原格式采购单回导、3 位 AI 数字员工巡检与飞书/企微群自动晨报。',
                },
                {
                  title: '4. 极轻资产高毛利，绝不碰重资产包销坑',
                  body: '深刻汲取海外明星项目 Shelf Engine（因兜底包销过期生鲜拖垮 UE 最终被并购）和 Wasteless（重度改造电子价签导致集成摩擦极大）的教训，坚持纯软 SaaS 订阅 + 软出清策略 + IM 触达，毛利率长期保持 80%+。',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4"
                >
                  <div className="text-[13.5px] font-semibold text-[#18181b]">{card.title}</div>
                  <p className="mt-2 text-[13px] leading-[1.75] text-[#52525b]">{card.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-[11px] border border-[#d9e5c2] bg-[#f4f8e8] p-4 text-[13px] leading-[1.75] text-[#27272a]">
              <strong className="text-[#365314]">本轮融资目标与承诺：</strong>
              拟吸纳 <strong className="text-[#365314]">¥80 万种子轮资金</strong>
              ，专注完成「首批 10 家免费影子试点实证 → 转化并拓展至 30+ 付费门店（年末 ARR ¥25
              万+） → 启动 V2 轻量专用时序模型研发」三大核心里程碑，为下一轮天使轮（200–500
              万）奠定扎实 PMF 证据。
            </div>
          </section>

          {/* 02 MARKET VALIDATION */}
          <section
            id="bp-market"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              02 // MARKET VALIDATION · 行业痛点与客群穿透
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              零售补货的「哑铃型断层」：四类中小客群的真实需求穿透
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              调研显示，中国中小便利店并非铁板一块。“全国几百万夫妻店没用 AI
              补货”是典型的伪需求陷阱；真正具备强付费意愿的蓝海，集中在高周转、强波动且被重型 ERP
              抛弃的夹心层客群。
            </p>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">细分客群</th>
                    <th className="px-4 py-3 font-semibold">区域典型代表</th>
                    <th className="px-4 py-3 font-semibold">真伪需求判断</th>
                    <th className="px-4 py-3 font-semibold">核心商业结论与切入策略</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">1. 传统夫妻小店</strong>
                      <div className="text-[11.5px] text-[#78777e]">1–5 店</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#52525b]">社区/城中村烟酒槟榔杂货店</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-[11px] font-medium text-[#991b1b]">
                        伪需求 / 主动放弃
                      </span>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      鲜食占比 &lt;10%，以长保标品为主，无日盘习惯导致账实严重不符，免费软件内卷下付费意愿近乎为零。
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">2. 全国头部加盟店</strong>
                      <div className="text-[11.5px] text-[#78777e]">总部强管控</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#52525b]">
                      海南美宜佳(~620店) / 海南罗森(~200店)
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#f1f1ee] px-2.5 py-0.5 text-[11px] font-medium text-[#52525b]">
                        系统锁死 / 不切入
                      </span>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      订货系统由总部强绑定（美宜佳用华为云+大模型助手，罗森用日系 AI
                      订货），单店无权外接第三方软件。
                    </td>
                  </tr>
                  <tr className="bg-[#f5f9ea]">
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">3. 即时零售闪电仓</strong>
                      <div className="text-[11.5px] font-medium text-[#4d7c0f]">1–30 仓 · P0 种子</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#27272a]">
                      海口/三亚美团闪电仓、景区/高校高周转店
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#365314] px-2.5 py-0.5 text-[11px] font-semibold text-[#f6f5f1]">
                        P0 最佳种子蓝海
                      </span>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#27272a]">
                      <strong>100% 线上扫码出库、账实极准、单仓 3,000–5,000 SKU</strong>
                      ，多平台库存割裂，仓主多为年轻创业者，极度认可 AI 提效 ROI。
                    </td>
                  </tr>
                  <tr className="bg-[#fafcf4]">
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">4. 区域本土连锁</strong>
                      <div className="text-[11.5px] font-medium text-[#4d7c0f]">10–200 店 · P1 主力</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#27272a]">
                      宜之客、易买、旺佳旺/旺豪社区生鲜店
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#e2f0cb] px-2.5 py-0.5 text-[11px] font-semibold text-[#365314]">
                        P1 真实能力空白
                      </span>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#27272a]">
                      买不起多点/RELEX，现有银豹/科脉只有静态公式；受零食量贩挤压被迫发力鲜食短保，拿下
                      1 位老板即覆盖数十店。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  tag: 'PAIN // 01',
                  title: '极端气象与孤岛断供',
                  body: '以海南为例，台风前 24 小时水、泡面、面包销量暴涨 3–5 倍；琼州海峡停航导致补货交期从 1 天突变为 3–4 天。传统“近 7 天均值”完全滞后，造成旺季断货、灾后烂仓。',
                },
                {
                  tag: 'PAIN // 02',
                  title: '短保鲜食报损与潮汐波动',
                  body: '高温高湿 + 旅游/展会/开学潮汐叠加。鲜食便当、低温奶毛利高（40–55%）但保质期仅 1–3 天，多订 1 箱利润全亏；传统 POS 缺少临期出清联动，只能眼看过期扔掉。',
                },
                {
                  tag: 'PAIN // 03',
                  title: '算法黑盒导致店长乱改单',
                  body: '行业内不少连锁上了自动补货仍失败，根因在于系统只给冷冰冰的数字不给理由，店长怕断货凭感觉手动加倍下单。必须提供「透明公式溯源 + 人工可控微调」才能真正用起来。',
                },
              ].map((p) => (
                <div
                  key={p.tag}
                  className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4"
                >
                  <div className="font-mono text-[10px] font-semibold text-[#4d7c0f]">{p.tag}</div>
                  <div className="mt-1.5 text-[14px] font-semibold text-[#18181b]">{p.title}</div>
                  <p className="mt-2 text-[12.5px] leading-[1.75] text-[#52525b]">{p.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-[11px] border-l-4 border-[#4d7c0f] bg-[#f7f6f1] p-4 text-[13px] leading-[1.75] text-[#3f3f46]">
              <strong className="text-[#18181b]">市场空间锚点：</strong>
              截至 2026 年，全国美团闪电仓已突破数万仓并保持高速扩张，叠加全国数万家 10–200
              店规模的区域本土便利店与社区生鲜连锁（超百万家目标门店/前置仓底座）。即便仅在华南及全国高周转闪电仓拿下
              1% 渗透率（约 5,000 家店/仓），对应年订阅空间即超过{' '}
              <strong className="text-[#365314]">2.5 亿元人民币</strong>。
            </div>
          </section>

          {/* 03 LIVE PRODUCT */}
          <section
            id="bp-product"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              03 // LIVE PRODUCT · 已上线 V1 产品与业务闭环
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              V1 生产级多租户工作站已上线，3 分钟跑通从导表到下单
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              不同于停留在概念稿的早期项目，FreshCast 已在独立域名完成全链路部署（官网{' '}
              <code className="rounded bg-[#f4f3ee] px-1.5 py-0.5 font-mono text-xs text-[#365314]">
                freshcast.cn
              </code>{' '}
              + 工作站{' '}
              <code className="rounded bg-[#f4f3ee] px-1.5 py-0.5 font-mono text-xs text-[#365314]">
                app.freshcast.cn
              </code>
              ），具备多租户隔离、密钥审批、实时气象联动与全格式导出能力，可直接接纳真实客户试跑。
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  step: 'STEP 01 · 零阻力接入',
                  title: '原生多平台表格直导',
                  items: [
                    '原生兼容美团牵牛花、银豹 PosPal、美团闪购导出的 .xlsx / .csv',
                    '自动识别中文表头、修复 Excel 科学计数法损坏的 69 条码、剔除退款单',
                    '单账号支持最多 30 个独立分仓，一键自动拆分并云端隔离持久化',
                  ],
                },
                {
                  step: 'STEP 02 · 双轨精算',
                  title: '实时气象 + 突发调参',
                  items: [
                    '自动获取门店真实经纬度及周边点位实测气象（Open-Meteo 实时天气）',
                    '确定性公式基线与 AI 气象精算双轨并排对比，差值与箱规 100% 透明溯源',
                    '支持一句话输入突发情况（如台风+园区招聘会），AI 受控输出 0.2×–3.0× 试算对比',
                  ],
                },
                {
                  step: 'STEP 03 · 闭环执行',
                  title: 'AI 数字店助 + 原表回导',
                  items: [
                    '内置 3 位 AI 数字员工：盘点巡检员·小算、临期促销员·小清、晨报秘书·小播',
                    '巡检完成后自动推送结构化晨报至店长飞书 / 企业微信群',
                    '一键导出牵牛花 / 银豹原格式采购单 .xlsx，确认下单实时回写在途防重复订货',
                  ],
                },
              ].map((s) => (
                <div
                  key={s.step}
                  className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4"
                >
                  <span className="inline-block rounded-md bg-[#222327] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#d4ee7e]">
                    {s.step}
                  </span>
                  <div className="mt-2.5 text-[14px] font-bold text-[#18181b]">{s.title}</div>
                  <ul className="mt-2.5 space-y-2 text-[12.5px] leading-[1.7] text-[#52525b]">
                    {s.items.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">系统模块</th>
                    <th className="px-4 py-3 font-semibold">已上线能力实证</th>
                    <th className="px-4 py-3 font-semibold">商业与运营价值</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">大规模 SKU 算单引擎</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">
                      采用 Map 预索引聚合流水，单次处理 <strong>5,000 SKU + 35,000 条销售流水耗时 &lt; 150ms</strong>
                      ；在途库存强制扣减，极短保（≤3天）强制 1 天滚动补货。
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      直接满足大型美团闪电仓（3,000–5,000 SKU）日常算单性能要求。
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">AI 算力预算与风控</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">
                      超过 40 个 SKU 时自动筛选 Top 40 高危/核心 A 类品进入大模型推理，长尾沿用确定性公式；服务端按租户实施每日调用限额与自有上传权限开关。
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      彻底杜绝大仓刷爆 Token 账单的风险，单仓成本严格可控。
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">多租户 SaaS 商业闭环</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">
                      官网预约直连 /admin 管理员审批台，支持人工审核或一键自动发码、SMTP 自动下发 30 天试用密钥、招募进度条实时联动。
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      具备即刻面向首批 10–30 家真实客户开展冷启动交付的运营底座。
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 04 ARCHITECTURE & MOAT */}
          <section
            id="bp-arch"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              04 // ARCHITECTURE &amp; MOAT · 反套壳技术架构与 V2 降本路线
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              神经符号架构 + V2 专用时序模型：彻底告别「大模型套壳」
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              投资人对零售 AI 最核心的拷问有两个：① 算错箱数怎么办？② 千店规模 Token
              账单会不会吃光毛利？我们的两阶段架构给出了工程级回答。
            </p>

            {/* 柔和浅色矢量架构图 */}
            <div className="mt-6 overflow-x-auto rounded-[12px] border border-[#e5e3dc] bg-[#faf9f6] p-4">
              <svg
                viewBox="0 0 680 175"
                className="block h-auto w-full min-w-[580px]"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <marker
                    id="bp-arrow-soft"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#4d7c0f" />
                  </marker>
                </defs>
                {/* Left */}
                <rect x="6" y="14" width="160" height="146" rx="8" fill="#ffffff" stroke="#dfddd5" />
                <rect x="6" y="14" width="160" height="24" rx="8" fill="#27272a" />
                <text x="86" y="30" textAnchor="middle" fill="#f4f4f5" fontSize="9.5" fontWeight="700">
                  01 多源数据底座
                </text>
                <text x="18" y="58" fill="#18181b" fontSize="9" fontWeight="600">
                  • 牵牛花 / 银豹 / 闪购
                </text>
                <text x="26" y="72" fill="#71717a" fontSize="8">
                  商品、可用库存、销售流水
                </text>
                <text x="18" y="94" fill="#18181b" fontSize="9" fontWeight="600">
                  • 实时气象与定位
                </text>
                <text x="26" y="108" fill="#71717a" fontSize="8">
                  温度/降水/台风/节假日
                </text>
                <text x="18" y="130" fill="#18181b" fontSize="9" fontWeight="600">
                  • 在途与近 30 天报损
                </text>
                <text x="26" y="144" fill="#71717a" fontSize="8">
                  防重拦截与临期批次预警
                </text>

                <line x1="168" y1="87" x2="196" y2="87" stroke="#4d7c0f" strokeWidth="1.5" markerEnd="url(#bp-arrow-soft)" />

                {/* Middle */}
                <rect x="200" y="10" width="290" height="154" rx="10" fill="#232428" />
                <text x="345" y="29" textAnchor="middle" fill="#d4ee7e" fontSize="10" fontWeight="700">
                  02 神经符号双引擎（NEUROSYMBOLIC CORE）
                </text>
                <rect x="212" y="38" width="266" height="54" rx="6" fill="#2d2e34" stroke="#3f4048" />
                <text x="222" y="54" fill="#f4f4f5" fontSize="9" fontWeight="700">
                  符号层（Symbolic · 100% 确定性防幻觉）
                </text>
                <text x="222" y="69" fill="#c4c4cc" fontSize="8">
                  动态 ABC 分级 · 极短保 1 天滚动 · 安全库存 · 在途强制扣减 · 箱规取整
                </text>
                <text x="222" y="83" fill="#d4ee7e" fontSize="8">
                  → 零 Token 消耗 · 5,000 SKU 耗时 &lt;150ms · 每笔下单公式可回放审计
                </text>

                <rect x="212" y="100" width="266" height="54" rx="6" fill="#2d2e34" stroke="#65a30d" strokeOpacity="0.6" />
                <text x="222" y="116" fill="#d4ee7e" fontSize="9" fontWeight="700">
                  神经层（Neural · V1 大模型冷启动 → V2 专用时序模型）
                </text>
                <text x="222" y="131" fill="#e4e4e7" fontSize="8">
                  V1：Top 40 核心品气象精算 + 突发事件受控系数（0.2×–3.0× 安全护栏）
                </text>
                <text x="222" y="145" fill="#e4e4e7" fontSize="8">
                  V2：LightGBM / 时序模型周训接管 95% 日常预测，LLM 仅做异常解释与晨报
                </text>

                <line x1="492" y1="87" x2="520" y2="87" stroke="#4d7c0f" strokeWidth="1.5" markerEnd="url(#bp-arrow-soft)" />

                {/* Right */}
                <rect x="524" y="14" width="150" height="146" rx="8" fill="#ffffff" stroke="#dfddd5" />
                <rect x="524" y="14" width="150" height="24" rx="8" fill="#27272a" />
                <text x="599" y="30" textAnchor="middle" fill="#f4f4f5" fontSize="9.5" fontWeight="700">
                  03 人机协同闭环
                </text>
                <text x="536" y="58" fill="#18181b" fontSize="9" fontWeight="600">
                  • 店长 5 分钟复核
                </text>
                <text x="544" y="72" fill="#71717a" fontSize="8">
                  AI vs 公式对比确认采纳
                </text>
                <text x="536" y="94" fill="#18181b" fontSize="9" fontWeight="600">
                  • 企微 / 飞书晨报
                </text>
                <text x="544" y="108" fill="#71717a" fontSize="8">
                  断货红警 + 临期组合打折
                </text>
                <text x="536" y="130" fill="#18181b" fontSize="9" fontWeight="600">
                  • 原格式 PO 回导
                </text>
                <text x="544" y="144" fill="#71717a" fontSize="8">
                  牵牛花/银豹 .xlsx 一键导入
                </text>
              </svg>
            </div>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">演进阶段</th>
                    <th className="px-4 py-3 font-semibold">推理引擎组合</th>
                    <th className="px-4 py-3 font-semibold">单店月算力成本</th>
                    <th className="px-4 py-3 font-semibold">千店年算力支出</th>
                    <th className="px-4 py-3 font-semibold">核心商业作用</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">V1 冷启动期</strong>
                      <div className="mt-0.5 font-mono text-[10.5px] font-medium text-[#4d7c0f]">当前已就绪</div>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      确定性公式 + Top 40 核心品 DeepSeek-Flash + 3 Agent 巡检
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#18181b]">
                      <strong>¥30 – ¥180</strong>
                      <div className="text-[10.5px] text-[#78777e]">(高频全量上限 ¥300)</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[#52525b]">¥36 万 – ¥216 万</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#52525b]">
                      零历史数据冷启动，最快 1 周上线跑通客户付费 ROI
                    </td>
                  </tr>
                  <tr className="bg-[#f5f9ea]">
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">V2 规模化期</strong>
                      <div className="mt-0.5 font-mono text-[10.5px] font-semibold text-[#365314]">种子轮核心研发</div>
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#27272a]">
                      专用轻量时序模型（LightGBM / Prophet 周训）接管日常全店预测 + LLM 仅处理长尾突发与总结
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#365314]">
                      &lt; ¥10 / 店 / 月
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#365314]">
                      &lt; ¥12 万 / 年
                    </td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#27272a]">
                      Token 成本骤降 90%+，筑牢门店专属历史数据护城河，锁定 80%+ 软件毛利
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 05 COMPETITIVE LANDSCAPE */}
          <section
            id="bp-compete"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              05 // COMPETITIVE LANDSCAPE · 竞争格局与行业避坑铁律
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              错位切入巨头空白带：做中小 POS 的「外挂 AI 副店长」
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              我们不与多点、海鼎、RELEX 正面拼重型 ERP 替换，而是利用现有收银软件的渗透率，切入其「只记账、不算准、无临期策略」的能力盲区。
            </p>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">代表厂商</th>
                    <th className="px-4 py-3 font-semibold">目标客群</th>
                    <th className="px-4 py-3 font-semibold">交付与客单价</th>
                    <th className="px-4 py-3 font-semibold">核心强项</th>
                    <th className="px-4 py-3 font-semibold">短板 / 我们的机会</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">Afresh / RELEX / o9</td>
                    <td className="px-4 py-3.5 text-[#52525b]">欧美大型商超（千店级）</td>
                    <td className="px-4 py-3.5 text-[#52525b]">百万级实施 + 年费</td>
                    <td className="px-4 py-3.5 text-[#52525b]">生鲜 AI 预测、神经符号护栏、最高降损 25%</td>
                    <td className="px-4 py-3.5 text-[#52525b]">未本土化，不适配美团闪电仓与银豹/牵牛花生态</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">多点 / 海鼎</td>
                    <td className="px-4 py-3.5 text-[#52525b]">中国便利店百强、大型商超</td>
                    <td className="px-4 py-3.5 text-[#52525b]">数十万至数百万</td>
                    <td className="px-4 py-3.5 text-[#52525b]">全栈 OS、仓店一体、深度中后台 ERP</td>
                    <td className="px-4 py-3.5 text-[#52525b]">实施周期长、价格高，1–200 家区域连锁买不起</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">银豹 / 科脉 / 牵牛花</td>
                    <td className="px-4 py-3.5 text-[#52525b]">中小便利店、闪电仓</td>
                    <td className="px-4 py-3.5 text-[#52525b]">基础年费极低</td>
                    <td className="px-4 py-3.5 text-[#52525b]">收银、履约、库存台账普及率极高</td>
                    <td className="px-4 py-3.5 text-[#52525b]">生态竞合方：停留在静态均值公式，缺气象 AI 与临期闭环</td>
                  </tr>
                  <tr className="bg-[#f5f9ea]">
                    <td className="px-4 py-3.5 font-bold text-[#365314]">FreshCast 鲜算补货</td>
                    <td className="px-4 py-3.5 text-[#18181b]">1–30 闪电仓 &amp; 10–200 区域连锁</td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#365314]">¥399–699/店/月 · 0 实施费</td>
                    <td className="px-4 py-3.5 text-[#18181b]">不换 POS 轻挂载、神经符号防幻觉、临期软出清 + IM 晨报</td>
                    <td className="px-4 py-3.5 text-[#18181b]">天级接入、前 4 周零风险影子对照，天然成为 POS 增值插件</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  badge: '铁律 01 · 吸取 Shelf Engine 教训',
                  title: '绝不碰“包销兜底”重资产',
                  body: 'Shelf Engine 曾融资超 7,000 万美元，但因“替商超兜底赔偿过期生鲜”拖垮毛利最终被收购。我们坚守纯软件订阅 / 轻资产模式，绝不背负库存资产负债表。',
                  tone: 'text-[#991b1b] bg-[#fee2e2]',
                },
                {
                  badge: '铁律 02 · 吸取 Wasteless 教训',
                  title: '绝不依赖电子价签硬改造',
                  body: 'Wasteless 因强依赖改造老旧 POS 与昂贵电子价签导致销售周期极长。我们采用“临期软出清组合策略 + 企微/飞书直推店长”，零硬件门槛快速落地。',
                  tone: 'text-[#92400e] bg-[#fef3c7]',
                },
                {
                  badge: '铁律 03 · 顺应 Afresh / o9 路径',
                  title: '先算清净利账，不卖 AI 概念',
                  body: '中小零售老板不关心大模型参数，只关心“每月少扔多少钱、少断几单货”。因此我们以 4 周免费影子对照账本作为核心转化抓手。',
                  tone: 'text-[#365314] bg-[#e2f0cb]',
                },
              ].map((law) => (
                <div
                  key={law.title}
                  className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4"
                >
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${law.tone}`}>
                    {law.badge}
                  </span>
                  <div className="mt-2.5 text-[14px] font-semibold text-[#18181b]">{law.title}</div>
                  <p className="mt-2 text-[12.5px] leading-[1.75] text-[#52525b]">{law.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 06 BUSINESS MODEL & ROI */}
          <section
            id="bp-model"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              06 // BUSINESS MODEL &amp; UE · 商业模式、定价与客户侧 ROI
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              三阶轻订阅转化漏斗与透明客户 ROI 账本
            </h2>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4">
                <div className="font-mono text-[10.5px] text-[#78777e]">STAGE 01 · 冷启动抓手</div>
                <div className="mt-1 text-[15px] font-bold text-[#18181b]">种子影子试点版</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#18181b]">
                  ¥0 <span className="text-xs font-normal text-[#78777e]">/ 前 4 周</span>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-[1.7] text-[#52525b]">
                  首批限额 10 家免费试点店铺。不改原下单习惯，每日输出「系统建议 vs 人工订货」对照表与 4 周降损体检报告。
                </p>
              </div>
              <div className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4">
                <div className="font-mono text-[10.5px] text-[#78777e]">STAGE 02 · P0 闪电仓</div>
                <div className="mt-1 text-[15px] font-bold text-[#18181b]">单店 / 闪电仓标准版</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#18181b]">
                  ¥399 <span className="text-xs font-normal text-[#78777e]">/ 店·仓 / 月</span>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-[1.7] text-[#52525b]">
                  适用于 1–9 家单店/闪电仓。覆盖 5,000 SKU 补货算单、实时气象 AI 精算、临期出清方案、飞书/企微晨报与原格式 PO 导出。
                </p>
              </div>
              <div className="rounded-[11px] border border-[#c9dba5] bg-[#f4f8e8] p-4">
                <span className="inline-block rounded-md bg-[#365314] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#f6f5f1]">
                  STAGE 03 · P1 主力引擎
                </span>
                <div className="mt-1.5 text-[15px] font-bold text-[#18181b]">区域连锁专业版</div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#365314]">
                  ¥699 <span className="text-xs font-normal text-[#52525b]">/ 店 / 月</span>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-[1.7] text-[#3f3f46]">
                  适用于 ≥10 家高周转连锁与大型闪电仓群。增加 V2 专用时序模型周训、多店汇总看板、POS API 自动同步及专属客户成功陪跑。
                </p>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">典型客户画像</th>
                    <th className="px-4 py-3 text-right font-semibold">日营收 / 日损</th>
                    <th className="px-4 py-3 text-right font-semibold">年度释放净利</th>
                    <th className="px-4 py-3 text-right font-semibold">年度软件费</th>
                    <th className="px-4 py-3 text-right font-semibold">净利/费比</th>
                    <th className="px-4 py-3 text-right font-semibold">回本周期</th>
                    <th className="px-4 py-3 font-semibold">定价匹配度</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">单仓闪电仓（1 仓）</strong>
                      <div className="text-[11.5px] text-[#78777e]">标准版 ¥399/月 · 降损 25%</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#3f3f46]">¥8,000 / ¥180</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#18181b]">¥2.87 万</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#52525b]">¥4,788</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#365314]">6.0×</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#3f3f46]">61 天</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#e2f0cb] px-2.5 py-0.5 text-[11px] font-semibold text-[#365314]">极佳</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">中小连锁基准（30 店）</strong>
                      <div className="text-[11.5px] text-[#78777e]">专业版 ¥699/月 · 降损 18%</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#3f3f46]">¥5,500 / ¥160</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#18181b]">¥56.83 万</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#52525b]">¥25.16 万</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#92400e]">2.3×</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#3f3f46]">162 天</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]">偏紧·可选阶梯</span>
                    </td>
                  </tr>
                  <tr className="bg-[#f5f9ea]">
                    <td className="px-4 py-3.5">
                      <strong className="text-[#18181b]">高周转鲜食连锁（30 店）</strong>
                      <div className="text-[11.5px] font-medium text-[#4d7c0f]">专业版 ¥699/月 · 降损 25%</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#18181b]">¥10,000 / ¥280</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#365314]">¥122.6 万</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#3f3f46]">¥25.16 万</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[#365314]">4.9×</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[#18181b]">75 天</td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full bg-[#365314] px-2.5 py-0.5 text-[11px] font-semibold text-[#f6f5f1]">核心目标</span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-5 rounded-[11px] border-l-4 border-[#4d7c0f] bg-[#f7f6f1] p-4 text-[13px] leading-[1.75] text-[#3f3f46]">
              <strong className="text-[#18181b]">务实定价策略：</strong>
              ¥699 专业版优先主攻日营收 ≥ ¥8,000–10,000、鲜食/短保日损 ≥ ¥200+
              的高周转连锁与大仓（客户可享 ~5× 净回报、2–3 个月回本）；对日损偏低（¥150
              左右）的中小多仓客户，商务谈判中可灵活采用「¥399 标准版或按降损成效阶梯签约」，保障高成交率与
              ≥85% 续费率。
            </div>
          </section>

          {/* 07 GTM & MILESTONES */}
          <section
            id="bp-gtm"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              07 // GO-TO-MARKET &amp; ROADMAP · 12 个月落地路径与渠道飞轮
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              从首批 10 家免费试点到 30+ 付费门店：可验证的季度打法
            </h2>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {[
                {
                  phase: 'PHASE 1 · 0 → 10 仓',
                  title: '闪电仓冷启动与样板打造',
                  body: '通过官网首批 10 店免费试点招募 + 海口/三亚闪电仓社群直拓，1 对 1 协助导入牵牛花历史流水，4 周跑出 2–3 份真实可公开的「降损 18–25%、防断货挽回净利」标杆复盘报告。',
                },
                {
                  phase: 'PHASE 2 · 10 → 30+ 店',
                  title: '多仓仓主转化 + 区域小连锁',
                  body: '将首批免费试点转化为付费客户（1 位多仓仓主通常手握 3–10 仓），同时持真实账本切入 10–50 店区域便利店连锁的「鲜食/乳品短保专区」，一次签约锁定 10–20 店规模。',
                },
                {
                  phase: 'PHASE 3 · 30 → 200+ 店',
                  title: 'POS 服务商生态联合分润',
                  body: '打通银豹、科脉、牵牛花区域代理商与代运营服务商，以 15–20% 渠道分润成为其存量客户的「AI 补货增值插件」，大幅压低直销人力与获客成本，向全国高周转城市扩张。',
                },
              ].map((p) => (
                <div
                  key={p.phase}
                  className="rounded-[11px] border border-[#eae8e1] bg-[#faf9f6] p-4"
                >
                  <div className="font-mono text-[10.5px] font-semibold text-[#4d7c0f]">{p.phase}</div>
                  <div className="mt-1.5 text-[14px] font-bold text-[#18181b]">{p.title}</div>
                  <p className="mt-2 text-[12.5px] leading-[1.75] text-[#52525b]">{p.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">时间周期</th>
                    <th className="px-4 py-3 font-semibold">产品与技术交付</th>
                    <th className="px-4 py-3 font-semibold">商业与客户拓展</th>
                    <th className="px-4 py-3 font-semibold">可量化验收指标（80 万种子轮）</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono">
                      <strong className="text-[#18181b]">Q1 (M1–M3)</strong>
                      <div className="text-[11px] text-[#78777e]">种子验证期</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#52525b]">打磨真实客户脏数据清洗、上线影子对照报表</td>
                    <td className="px-4 py-3.5 text-[#52525b]">完成首批 10 家免费试点招募与 1 对 1 深度陪跑</td>
                    <td className="px-4 py-3.5 font-medium text-[#18181b]">10 家活跃试点仓；≥2 份实证降损报告</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono">
                      <strong className="text-[#18181b]">Q2 (M4–M6)</strong>
                      <div className="text-[11px] text-[#78777e]">付费转化期</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#52525b]">接入台风路径/停航交期插件；完善多仓汇总看板</td>
                    <td className="px-4 py-3.5 text-[#52525b]">首批试点转付费订阅；仓主转介绍拓展华南闪电仓</td>
                    <td className="px-4 py-3.5 font-medium text-[#18181b]">10–15 家付费门店；MRR ¥5,000–¥9,000</td>
                  </tr>
                  <tr>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono">
                      <strong className="text-[#18181b]">Q3 (M7–M9)</strong>
                      <div className="text-[11px] text-[#78777e]">V2 模型期</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#52525b]">上线 V2 轻量专用时序模型（周训），单店算力压至 ¥10 内</td>
                    <td className="px-4 py-3.5 text-[#52525b]">签约 1–2 家区域本土连锁（10–30 店）；启动 2–3 家 POS 服务商合作</td>
                    <td className="px-4 py-3.5 font-medium text-[#18181b]">20–25 家付费门店；Token 成本降幅 &gt;85%</td>
                  </tr>
                  <tr className="bg-[#f5f9ea]">
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono">
                      <strong className="text-[#365314]">Q4 (M10–M12)</strong>
                      <div className="text-[11px] text-[#4d7c0f]">规模起量期</div>
                    </td>
                    <td className="px-4 py-3.5 text-[#18181b]">开放银豹/牵牛花标准 API 自动拉取流水，全自动每日出单</td>
                    <td className="px-4 py-3.5 text-[#18181b]">标杆连锁全面扩店上线，启动天使轮（200–500 万）融资路演</td>
                    <td className="px-4 py-3.5 font-bold text-[#365314]">
                      ≥30 家付费门店；ARR ¥25 万+；季度留存 ≥85%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 08 FINANCIALS */}
          <section
            id="bp-finance"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              08 // FINANCIALS &amp; USE OF FUNDS · 财务测算与 80 万资金规划
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              80 万种子轮精益财务模型：24 个月安全跑道与清晰 ARR 爬坡
            </h2>
            <p className="mt-3 text-[14px] leading-[1.8] text-[#52525b]">
              坚持 1–2 人极简高人效团队运作，把每一分融资花在「真实客户接入与 V2 核心模型」上，同时严格区分年末年化收入（ARR）与当年实际回款现金流，拒绝乐观泡沫财务预测。
            </p>

            {/* 柔和浅色 12 个月门店与 MRR 爬坡图 */}
            <div className="mt-6 overflow-x-auto rounded-[12px] border border-[#e5e3dc] bg-[#faf9f6] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#18181b]">
                  首年 12 个月付费门店爬坡与 MRR / ARR 预测轨迹
                </span>
                <span className="font-mono text-[11px] text-[#78777e]">
                  柱状：活跃付费门店数 ｜ 折线：月经常性收入 MRR（万元）
                </span>
              </div>
              <svg
                viewBox="0 0 680 155"
                className="block h-auto w-full min-w-[540px]"
                xmlns="http://www.w3.org/2000/svg"
              >
                <line x1="42" y1="20" x2="650" y2="20" stroke="#e5e3dc" strokeDasharray="3,3" />
                <line x1="42" y1="55" x2="650" y2="55" stroke="#e5e3dc" strokeDasharray="3,3" />
                <line x1="42" y1="90" x2="650" y2="90" stroke="#e5e3dc" strokeDasharray="3,3" />
                <line x1="42" y1="125" x2="650" y2="125" stroke="#52525b" strokeWidth="1" />
                <text x="36" y="23" textAnchor="end" fill="#78777e" fontSize="8">30店</text>
                <text x="36" y="58" textAnchor="end" fill="#78777e" fontSize="8">20店</text>
                <text x="36" y="93" textAnchor="end" fill="#78777e" fontSize="8">10店</text>
                <text x="36" y="128" textAnchor="end" fill="#78777e" fontSize="8">0</text>
                <g fill="#3f3f46">
                  <rect x="56" y="125" width="24" height="0" rx="2" />
                  <rect x="106" y="125" width="24" height="0" rx="2" />
                  <rect x="156" y="118" width="24" height="7" rx="2" />
                  <rect x="206" y="107.5" width="24" height="17.5" rx="2" />
                  <rect x="256" y="97" width="24" height="28" rx="2" />
                  <rect x="306" y="83" width="24" height="42" rx="2" />
                  <rect x="356" y="72.5" width="24" height="52.5" rx="2" />
                  <rect x="406" y="62" width="24" height="63" rx="2" />
                  <rect x="456" y="48" width="24" height="77" rx="2" />
                  <rect x="506" y="37.5" width="24" height="87.5" rx="2" />
                  <rect x="556" y="27" width="24" height="98" rx="2" />
                  <rect x="606" y="20" width="24" height="105" rx="2" fill="#222327" />
                </g>
                <polyline
                  fill="none"
                  stroke="#65a30d"
                  strokeWidth="2.5"
                  points="68,125 118,125 168,121 218,115 268,109 318,86 368,75 418,64 468,50 518,39 568,28 618,20"
                />
                <circle cx="318" cy="86" r="3.5" fill="#ffffff" stroke="#4d7c0f" strokeWidth="2" />
                <circle cx="618" cy="20" r="4.5" fill="#ffffff" stroke="#4d7c0f" strokeWidth="2.5" />
                <text x="118" y="116" textAnchor="middle" fill="#78777e" fontSize="7.5">免费试点期</text>
                <text x="318" y="76" textAnchor="middle" fill="#27272a" fontSize="8" fontWeight="700">12店·跨连锁档</text>
                <text x="612" y="13" textAnchor="end" fill="#365314" fontSize="8.5" fontWeight="800">
                  30店 · MRR ¥2.1万 (ARR ¥25.2万)
                </text>
                <g fill="#78777e" fontSize="8" textAnchor="middle">
                  <text x="68" y="141">M1</text><text x="118" y="141">M2</text><text x="168" y="141">M3</text>
                  <text x="218" y="141">M4</text><text x="268" y="141">M5</text><text x="318" y="141">M6</text>
                  <text x="368" y="141">M7</text><text x="418" y="141">M8</text><text x="468" y="141">M9</text>
                  <text x="518" y="141">M10</text><text x="568" y="141">M11</text><text x="618" y="141">M12</text>
                </g>
              </svg>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="overflow-hidden rounded-[11px] border border-[#e5e3dc]">
                <div className="border-b border-[#e5e3dc] bg-[#f4f3ee] px-4 py-3 text-[13px] font-semibold text-[#18181b]">
                  80 万种子轮资金使用拆解（24 个月）
                </div>
                <table className="w-full border-collapse text-left text-[13px]">
                  <tbody className="divide-y divide-[#eceae3]">
                    <tr>
                      <td className="px-4 py-3">
                        <strong className="text-[#18181b]">产品与算法研发</strong>
                        <div className="text-[11.5px] text-[#78777e]">V2 时序模型、POS API、极端场景</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#52525b]">40%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#18181b]">¥32 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3">
                        <strong className="text-[#18181b]">首批样板与客户拓展</strong>
                        <div className="text-[11.5px] text-[#78777e]">10–30 店陪跑交付、地推差旅</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#52525b]">35%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#18181b]">¥28 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-3">
                        <strong className="text-[#18181b]">渠道生态与云算力运维</strong>
                        <div className="text-[11.5px] text-[#78777e]">POS 渠道返佣、服务器、Token、法务代账</div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#52525b]">25%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#18181b]">¥20 万</td>
                    </tr>
                    <tr className="bg-[#f5f9ea]">
                      <td className="px-4 py-3 font-semibold text-[#365314]">合计（安全跑道 24 个月+）</td>
                      <td className="px-3 py-3 text-right font-mono font-semibold text-[#365314]">100%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#365314]">¥80 万</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="overflow-hidden rounded-[11px] border border-[#e5e3dc]">
                <div className="border-b border-[#e5e3dc] bg-[#f4f3ee] px-4 py-3 text-[13px] font-semibold text-[#18181b]">
                  首年关键收支与现金流（保守口径）
                </div>
                <table className="w-full border-collapse text-left text-[13px]">
                  <tbody className="divide-y divide-[#eceae3]">
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[#18181b]">年末 ARR（30 店 × ¥699 × 12）</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-bold text-[#365314]">¥25.16 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5">
                        <strong className="text-[#18181b]">首年实际回款现金流</strong>
                        <div className="text-[11.5px] text-[#78777e]">考虑前 3 月试点 + 爬坡签约</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-[#15803d]">¥10–14 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#52525b]">云服务器 / 域名 / 邮件 / 公司合规</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[#52525b]">-¥2.0 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#52525b]">大模型 Token 与算力变动成本</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[#52525b]">-¥2.5 万</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 text-[#52525b]">核心团队精益薪酬与地推差旅</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[#52525b]">-¥36.0 万</td>
                    </tr>
                    <tr className="bg-[#f5f9ea]">
                      <td className="px-4 py-3 font-semibold text-[#365314]">年末预计现金结余（含 80 万融资）</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-[#365314]">¥49.5–53.5 万</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-5 rounded-[11px] border border-[#d9e5c2] bg-[#f4f8e8] p-4 text-[13px] leading-[1.75] text-[#27272a]">
              <strong className="text-[#365314]">财务纪律与盈亏平衡点：</strong>
              按 2 人精干团队（月均固定支出约 ¥3 万）测算，当活跃付费门店突破{' '}
              <strong className="text-[#18181b]">55–65 家</strong>
              （MRR ¥3.5–4.0 万，软件毛利 &gt;80%）时公司即可实现
              <strong className="text-[#365314]">单月经营性现金流打平</strong>
              ，具备极强的抗风险自造血能力。
            </div>
          </section>

          {/* 09 RISKS & FINANCING ASK */}
          <section
            id="bp-risk"
            className="scroll-mt-32 rounded-[16px] border border-[#e5e3dc] bg-white p-6 shadow-[0_1px_3px_rgba(24,24,27,0.04)] sm:p-9"
          >
            <div className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#4d7c0f]">
              09 // RISKS &amp; FINANCING ASK · 风险对策与融资对接
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#18181b]">
              正视一线落地风险，携手产业与资本共筑零售 AI 基础设施
            </h2>

            <div className="mt-6 overflow-x-auto rounded-[11px] border border-[#e5e3dc]">
              <table className="w-full min-w-[600px] border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#f4f3ee] text-[#52525b]">
                    <th className="px-4 py-3 font-semibold">核心风险</th>
                    <th className="px-4 py-3 font-semibold">现实挑战描述</th>
                    <th className="px-4 py-3 font-semibold">FreshCast 已落地 / 规划应对方案</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eceae3]">
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">1. 门店账实不符</td>
                    <td className="px-4 py-3.5 text-[#52525b]">传统线下店盘点不严，系统库存与货架实物偏差</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">优先切入 100% 线上扫码的闪电仓；线下连锁先切入鲜食短保专区，并提供一键盘点校准</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">2. 店长不信算法</td>
                    <td className="px-4 py-3.5 text-[#52525b]">黑盒推荐导致店长怕断货手动加倍改单</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">全链路公式溯源 + 人机协同试算：展示每箱推导与天气依据，支持一句话突发调参先试算再采纳</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">3. Token 成本失控</td>
                    <td className="px-4 py-3.5 text-[#52525b]">数千 SKU 大仓高频调用大模型吃掉毛利</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">已上线 Top 40 核心品裁剪 + 服务端每日次数限流；Q3 切换 V2 时序模型将单店月算力压至 ¥10 内</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3.5 font-semibold text-[#18181b]">4. POS 生态依赖</td>
                    <td className="px-4 py-3.5 text-[#52525b]">单一 POS 厂商推出竞品或收紧导出接口</td>
                    <td className="px-4 py-3.5 leading-relaxed text-[#3f3f46]">多平台原生适配（牵牛花 / 银豹 / 美团闪购 / 通用表），定位为 POS 服务商的联合分润增值插件</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-[12px] border border-[#c9dba5] bg-[#f4f8e8] p-5">
                <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#4d7c0f]">
                  FINANCING ASK // 本轮融资诉求
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#18181b]">¥80 万人民币</div>
                <ul className="mt-3 space-y-2 text-[13px] leading-[1.7] text-[#3f3f46]">
                  <li>• <strong className="text-[#18181b]">融资轮次：</strong>种子轮（Pre-Angel）</li>
                  <li>• <strong className="text-[#18181b]">估值与股权：</strong>具体估值与出让比例结合资源协同面议</li>
                  <li>• <strong className="text-[#18181b]">下轮预期：</strong>12 个月达成 30+ 付费店（ARR ¥25 万+）后启动 200–500 万天使轮</li>
                </ul>
              </div>
              <div className="rounded-[12px] border border-[#eae8e1] bg-[#faf9f6] p-5">
                <div className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#78777e]">
                  STRATEGIC RESOURCES // 期待协同资源
                </div>
                <ul className="mt-3 space-y-2 text-[13px] leading-[1.7] text-[#52525b]">
                  <li>• <strong className="text-[#18181b]">首批种子客户引荐：</strong>海口/三亚及全国 1–30 仓即时零售闪电仓仓主、高周转景区/园区便利店</li>
                  <li>• <strong className="text-[#18181b]">区域连锁标杆：</strong>10–100 店规模本土便利店连锁与社区生鲜超市资源</li>
                  <li>• <strong className="text-[#18181b]">POS 渠道伙伴：</strong>银豹、科脉、牵牛花区域服务商与零售供应链生态投资人</li>
                </ul>
              </div>
            </div>

            {/* 底部柔和深石墨直联卡片 */}
            <div className="mt-6 flex flex-col justify-between gap-4 rounded-[14px] bg-[#222327] p-6 text-[#ececee] sm:flex-row sm:items-center">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#d4ee7e]">
                  DIRECT CONTACT // 预约 15 分钟实机演示与深度交流
                </div>
                <div className="mt-1.5 text-base font-bold text-[#f4f4f5]">FreshCast · 鲜算补货</div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-[#c4c4cc]">
                  <button
                    type="button"
                    onClick={() => copyQuick('wx', 'Reason20230106')}
                    className="inline-flex items-center gap-1 transition hover:text-[#d4ee7e]"
                  >
                    <span>微信：Reason20230106</span>
                    {copiedKey === 'wx' ? (
                      <Check className="h-3 w-3 text-[#86efac]" />
                    ) : (
                      <Copy className="h-3 w-3 text-[#9b9ba4]" />
                    )}
                  </button>
                  <span>手机：13514518630</span>
                  <span>邮箱：wangziyang192@gmail.com</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onRequestMeeting('种子轮 / 天使轮投资意向沟通')}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4ee7e] px-4 py-2 text-xs font-semibold text-[#18181b] transition hover:bg-[#e0f59b]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>填写合作意向</span>
                </button>
                <a
                  href={SITE_CONFIG.contact.bpPdfUrl}
                  download={SITE_CONFIG.contact.bpPdfDownloadName}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#3a3b42] bg-[#2c2d33] px-3.5 py-2 text-xs font-medium text-[#ececee] transition hover:bg-[#35363d]"
                >
                  <Download className="h-3.5 w-3.5 text-[#d4ee7e]" />
                  <span>下载 PDF</span>
                </a>
              </div>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
