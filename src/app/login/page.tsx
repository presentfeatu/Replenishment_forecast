"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Store,
} from "lucide-react";

type LoginTab = "key" | "apply";

const PLATFORM_OPTIONS = [
  { value: "qianniuhua", label: "美团牵牛花", tag: "闪电仓主流" },
  { value: "pospal", label: "银豹 PosPal", tag: "便利店主流" },
  { value: "meituan_shangou", label: "美团闪购", tag: "商家后台" },
  { value: "other", label: "其他 ERP", tag: "自定义表格" },
];

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<LoginTab>("key");

  // Access Key login state
  const [accessKey, setAccessKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Trial application state
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [storeCount, setStoreCount] = useState(3);
  const [platform, setPlatform] = useState("qianniuhua");
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [note, setNote] = useState("");
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<{
    email: string;
    companyName: string;
  } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessKey.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "访问密钥无效，请核对后重试");
        setSubmitting(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get("next");
      const defaultTarget = data.role === "admin" ? "/admin" : "/";
      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : defaultTarget;

      router.replace(safeNext);
      router.refresh();
    } catch {
      setError("网络连接异常，请稍后重试");
      setSubmitting(false);
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (applySubmitting) return;
    setApplySubmitting(true);
    setApplyError(null);

    try {
      const res = await fetch("/api/trial-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName,
          storeCount,
          platform,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApplyError(data.error || "提交失败，请检查表单内容");
        setApplySubmitting(false);
        return;
      }
      setApplySuccess({ email: email.trim(), companyName: companyName.trim() });
      setApplySubmitting(false);
    } catch {
      setApplyError("网络连接异常，请稍后重试");
      setApplySubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#161618] text-[#ececee]">
      {/* Sticky Top Header — 56px hairline bar */}
      <header className="gd-header sticky top-0 z-30 h-14 w-full">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1.5">
              <span className="grid h-4 w-4 grid-cols-2 gap-[2px] rounded-[3px] bg-[#161618] p-[2.5px] ring-1 ring-[#29292e]">
                <span className="rounded-[1px] bg-[#ececee]" />
                <span className="rounded-[1px] bg-[#ceff00]" />
                <span className="rounded-[1px] bg-[#4d4d55]" />
                <span className="rounded-[1px] bg-[#ececee]" />
              </span>
              <span className="font-mono text-[13px] font-bold tracking-[0.14em] uppercase text-[#ececee]">
                fresh<span className="text-[#ceff00]">cast</span>
              </span>
            </div>
            <span className="hidden h-3.5 w-px bg-[#29292e] sm:inline-block" />
            <span className="hidden text-xs text-[#a0a0a8] sm:inline-block">
              鲜算补货 · 即时零售智能补货系统
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-[#29292e] bg-[#1d1d20] px-3 py-1 font-mono text-[11px] text-[#a0a0a8]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ceff00]" />
            <span>PILOT // 1–30 STORES</span>
          </div>
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 border-x border-[#29292e] lg:grid-cols-12">
        {/* Left: Editorial Value Prop with Signature Pinstripe */}
        <section className="gd-pinstripe flex flex-col justify-between border-b border-[#29292e] px-8 py-12 lg:col-span-7 lg:border-r lg:border-b-0 lg:px-14 lg:py-16">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#29292e] bg-[#1d1d20] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-[#a0a0a8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
              INSTANT RETAIL &amp; HIGH-TURNOVER STORES
            </div>
            <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-[-0.035em] text-[#ececee] sm:text-5xl">
              把 3,000+ SKU 补货，
              <br />
              缩成 <span className="text-[#ceff00]">3 分钟</span>。
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-[1.65] text-[#a0a0a8]">
              专为美团闪电仓、景区与园区高周转便利店（1–30 店）打造的轻量 AI 补货副驾驶。无需更换现有收银或 ERP，直接拖入导出表格即可输出采购单。
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] sm:grid-cols-3">
            <div className="bg-[#1d1d20] p-5">
              <div className="font-mono text-[11px] tracking-[0.08em] text-[#ceff00]">
                01 // ZERO FRICTION
              </div>
              <h2 className="mt-2 text-sm font-semibold text-[#ececee]">
                原表直导 · 零改造
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">
                原生适配牵牛花、银豹、美团闪购 `.xlsx` 导出表，自动修复 69 条码并过滤退款单。
              </p>
            </div>
            <div className="bg-[#1d1d20] p-5">
              <div className="font-mono text-[11px] tracking-[0.08em] text-[#ceff00]">
                02 // WEATHER AI
              </div>
              <h2 className="mt-2 text-sm font-semibold text-[#ececee]">
                气象与突发指令联动
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">
                实测天气 + 台风/周末/活动自然语言调参，透明展示公式对比与在途防重拦截。
              </p>
            </div>
            <div className="bg-[#1d1d20] p-5">
              <div className="font-mono text-[11px] tracking-[0.08em] text-[#ceff00]">
                03 // CLOSED LOOP
              </div>
              <h2 className="mt-2 text-sm font-semibold text-[#ececee]">
                一键回导采购单
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">
                支持按牵牛花 / 银豹 / 供应商清单导出 `.xlsx`，多仓云端隔离保存，换设备无缝衔接。
              </p>
            </div>
          </div>
        </section>

        {/* Right: Access Key Login / Trial Application Card */}
        <section className="flex flex-col justify-center bg-[#161618] px-6 py-12 sm:px-10 lg:col-span-5">
          <div className="mx-auto w-full max-w-[400px]">
            {/* Segmented Tab Switcher */}
            <div className="grid grid-cols-2 gap-1 rounded-[10px] border border-[#29292e] bg-[#1d1d20] p-1">
              <button
                type="button"
                onClick={() => {
                  setTab("key");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-[7px] py-2 text-xs font-semibold transition ${
                  tab === "key"
                    ? "bg-[#ceff00] text-[#161618]"
                    : "text-[#a0a0a8] hover:text-[#ececee]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                访问密钥登录
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("apply");
                  setApplyError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-[7px] py-2 text-xs font-semibold transition ${
                  tab === "apply"
                    ? "bg-[#ceff00] text-[#161618]"
                    : "text-[#a0a0a8] hover:text-[#ececee]"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                申请首批试用
              </button>
            </div>

            {tab === "key" ? (
              <div className="gd-card mt-5 p-6">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#82828b]">
                  ACCESS VERIFICATION
                </div>
                <h2 className="mt-1.5 text-xl font-semibold text-[#ececee]">
                  输入专属访问密钥
                </h2>
                <p className="mt-1 text-xs text-[#a0a0a8]">
                  支持试用客户密钥、管理员密钥或公共演示口令。
                </p>

                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="access-key-input"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.06em] text-[#a0a0a8]"
                    >
                      ACCESS KEY
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#82828b]" />
                      <input
                        id="access-key-input"
                        type={showKey ? "text" : "password"}
                        value={accessKey}
                        onChange={(e) => {
                          setAccessKey(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="如 XS-8F2A-4B1C-9D0E"
                        autoFocus
                        autoComplete="current-password"
                        className="gd-input h-11 w-full pr-10 pl-10 font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowKey((prev) => !prev)}
                        className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-[#82828b] hover:text-[#ececee]"
                        aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                      >
                        {showKey ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-[8px] border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2.5 text-xs text-[#fca5a5]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#ef4444]" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!accessKey.trim() || submitting}
                    className="gd-btn-primary flex h-11 w-full items-center justify-center gap-2 text-sm disabled:opacity-45"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在验证密钥…
                      </>
                    ) : (
                      <>
                        进入补货工作台
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 flex items-center justify-between border-t border-[#29292e] pt-4 text-xs text-[#82828b]">
                  <span>还没有专属密钥？</span>
                  <button
                    type="button"
                    onClick={() => setTab("apply")}
                    className="font-medium text-[#ceff00] hover:underline"
                  >
                    免费申请试用 →
                  </button>
                </div>
              </div>
            ) : (
              <div className="gd-card mt-5 p-6">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#ceff00]">
                  PILOT APPLICATION
                </div>
                <h2 className="mt-1.5 text-xl font-semibold text-[#ececee]">
                  申请首批试用密钥
                </h2>
                <p className="mt-1 text-xs text-[#a0a0a8]">
                  提交后管理员审核通过，系统将直接向您的邮箱发送专属访问密钥与登录链接。
                </p>

                {applySuccess ? (
                  <div className="mt-5 rounded-[10px] border border-[#22c55e]/40 bg-[#22c55e]/10 p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#22c55e]">
                      <CheckCircle2 className="h-4 w-4" />
                      申请已提交成功
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#ececee]">
                      我们已收到 <strong>{applySuccess.companyName}</strong> 的试用申请。审核通过后，专属访问密钥将自动发送至：
                    </p>
                    <div className="mt-2 rounded bg-[#161618] px-3 py-1.5 font-mono text-xs text-[#ceff00]">
                      {applySuccess.email}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setApplySuccess(null);
                        setTab("key");
                      }}
                      className="gd-btn-secondary mt-4 w-full py-2 text-xs"
                    >
                      返回密钥登录
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApply} className="mt-5 space-y-3.5">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
                        接收密钥的邮箱 *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="your-email@company.com"
                        className="gd-input h-10 w-full px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
                        前置仓 / 门店品牌名称 *
                      </label>
                      <div className="relative">
                        <Store className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#82828b]" />
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="如：海口国贸24h闪电仓"
                          className="gd-input h-10 w-full pr-3 pl-9 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-4">
                        <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
                          仓/店数量
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={storeCount}
                          onChange={(e) => setStoreCount(Number(e.target.value))}
                          className="gd-input h-10 w-full px-3 font-mono text-sm tabular-nums"
                        />
                      </div>
                      <div className="relative col-span-8">
                        <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
                          主力系统
                        </label>
                        {(() => {
                          const selected =
                            PLATFORM_OPTIONS.find((o) => o.value === platform) ||
                            PLATFORM_OPTIONS[0];
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => setPlatformMenuOpen((v) => !v)}
                                className={`gd-input flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-xs transition ${
                                  platformMenuOpen ? "border-[#ceff00]" : ""
                                }`}
                              >
                                <span className="flex min-w-0 items-center gap-2 truncate">
                                  <span className="truncate font-medium text-[#ececee]">
                                    {selected.label}
                                  </span>
                                  <span className="shrink-0 rounded bg-[#232327] px-1.5 py-0.5 font-mono text-[10px] text-[#82828b]">
                                    {selected.tag}
                                  </span>
                                </span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 shrink-0 text-[#82828b] transition-transform duration-150 ${
                                    platformMenuOpen ? "rotate-180 text-[#ceff00]" : ""
                                  }`}
                                />
                              </button>

                              {platformMenuOpen && (
                                <div className="absolute right-0 left-0 z-20 mt-1.5 overflow-hidden rounded-[10px] border border-[#383840] bg-[#1d1d20] p-1">
                                  {PLATFORM_OPTIONS.map((opt) => {
                                    const active = opt.value === platform;
                                    return (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => {
                                          setPlatform(opt.value);
                                          setPlatformMenuOpen(false);
                                        }}
                                        className={`flex w-full items-center justify-between rounded-[7px] px-2.5 py-2 text-left text-xs transition ${
                                          active
                                            ? "bg-[#ceff00]/12 text-[#ececee]"
                                            : "text-[#a0a0a8] hover:bg-[#232327] hover:text-[#ececee]"
                                        }`}
                                      >
                                        <span className="flex items-center gap-2">
                                          <span className="font-medium">{opt.label}</span>
                                          <span className="rounded bg-[#161618] px-1.5 py-0.5 font-mono text-[10px] text-[#82828b]">
                                            {opt.tag}
                                          </span>
                                        </span>
                                        {active && (
                                          <Check className="h-3.5 w-3.5 text-[#ceff00]" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
                        备注（选填，如所在城市或核心痛点）
                      </label>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="如：三亚景区3家店，短保鲜奶与防晒品波动大"
                        className="gd-input h-10 w-full px-3 text-xs"
                      />
                    </div>

                    {applyError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-[8px] border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs text-[#fca5a5]"
                      >
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ef4444]" />
                        <span>{applyError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={applySubmitting}
                      className="gd-btn-primary flex h-11 w-full items-center justify-center gap-2 text-sm disabled:opacity-45"
                    >
                      {applySubmitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          提交中…
                        </>
                      ) : (
                        <>
                          提交申请 · 邮件获取密钥
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Minimal Hairline Footer */}
      <footer className="border-t border-[#29292e] py-4 text-center font-mono text-[11px] text-[#82828b]">
        <span>鲜算补货 FRESHCAST</span>
        <span className="mx-2 text-[#29292e]">|</span>
        <a
          href="https://beian.miit.gov.cn/"
          target="_blank"
          rel="noopener noreferrer"
          className="transition hover:text-[#ececee]"
        >
          粤ICP备2026147530号
        </a>
      </footer>
    </div>
  );
}
