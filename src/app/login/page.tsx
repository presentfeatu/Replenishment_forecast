"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim() || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "访问密码不正确，请重新输入");
        setSubmitting(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextPath = params.get("next");
      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/";

      router.replace(safeNext);
      router.refresh();
    } catch {
      setError("网络连接异常，请稍后重试");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#ffffff] text-[#1d1d1f]">
      {/* Global Nav — DESIGN.md: surface-black (#000000), height 44px, nav-link (12px / 400 / -0.12px) */}
      <header className="h-[44px] w-full shrink-0 bg-[#000000] text-white">
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-6 sm:px-10 text-[12px] font-normal leading-none tracking-[-0.12px]">
          <span>鲜算补货 · OPC Hackathon 2026</span>
          <span className="text-[#cccccc]">M1-03 便利店智能补货系统</span>
        </div>
      </header>

      {/* 左右分栏主区域 — DESIGN.md: 近黑板块 (#272729) 与纯白板块 (#ffffff) 零边框无缝拼接，以色块切换作为分隔 */}
      <main className="grid flex-1 grid-cols-1 lg:grid-cols-12">
        {/* 左侧：深色品牌展示板块 (product-tile-dark #272729) */}
        <section className="flex flex-col justify-between bg-[#272729] px-8 py-12 text-white sm:px-14 sm:py-16 lg:col-span-7 lg:px-16 lg:py-20">
          <div className="max-w-[540px]">
            <p className="text-[14px] font-semibold leading-[1.29] tracking-[-0.224px] text-[#2997ff]">
              M1-03 公网演示环境
            </p>
            <h1 className="mt-4 text-[34px] font-semibold leading-[1.07] tracking-[-0.28px] text-white sm:text-[40px] lg:text-[56px]">
              鲜算补货
            </h1>
            <p className="mt-4 text-[21px] font-normal leading-[1.24] tracking-[0.196px] text-[#cccccc] sm:text-[28px] sm:leading-[1.14]">
              让每一次便利店补货，都有据可依。
            </p>
          </div>

          {/* 核心能力要点 — 纯排版层级，无装饰卡片与阴影 */}
          <div className="mt-12 max-w-[540px] divide-y divide-white/10 lg:mt-16">
            <div className="py-5 first:pt-0">
              <div className="text-[12px] font-normal leading-none tracking-[-0.12px] text-[#2997ff]">
                01 · 实时气象预测
              </div>
              <h2 className="mt-2 text-[17px] font-semibold leading-[1.24] tracking-[-0.374px] text-white">
                AI 气象对比银豹公式
              </h2>
              <p className="mt-1 text-[14px] font-normal leading-[1.43] tracking-[-0.224px] text-[#cccccc]">
                结合当日实时天气与未来 3 天预报，自动对比银豹基线输出精准建议箱数。
              </p>
            </div>

            <div className="py-5">
              <div className="text-[12px] font-normal leading-none tracking-[-0.12px] text-[#2997ff]">
                02 · 多 Agent 协同
              </div>
              <h2 className="mt-2 text-[17px] font-semibold leading-[1.24] tracking-[-0.374px] text-white">
                三步智能诊断联动
              </h2>
              <p className="mt-1 text-[14px] font-normal leading-[1.43] tracking-[-0.224px] text-[#cccccc]">
                顺序联动断货报损归因、临期出清策略与企微/飞书晨报自动播报。
              </p>
            </div>

            <div className="py-5 last:pb-0">
              <div className="text-[12px] font-normal leading-none tracking-[-0.12px] text-[#2997ff]">
                03 · 服务端共享配置
              </div>
              <h2 className="mt-2 text-[17px] font-semibold leading-[1.24] tracking-[-0.374px] text-white">
                一人配置，全员可用
              </h2>
              <p className="mt-1 text-[14px] font-normal leading-[1.43] tracking-[-0.224px] text-[#cccccc]">
                大模型接口与凭据托管于服务端，公网演示期间所有访客登录即享实时推理。
              </p>
            </div>
          </div>
        </section>

        {/* 右侧：纯白登录验证板块 (product-tile-light #ffffff) */}
        <section className="flex flex-col justify-between bg-[#ffffff] px-8 py-12 sm:px-14 sm:py-16 lg:col-span-5 lg:px-14">
          <div className="flex flex-1 items-center justify-center">
            <div className="w-full max-w-[380px]">
              <p className="text-[14px] font-semibold leading-[1.29] tracking-[-0.224px] text-[#0066cc]">
                演示访问验证
              </p>
              <h2 className="mt-2 text-[28px] font-semibold leading-[1.14] tracking-[-0.28px] text-[#1d1d1f] sm:text-[34px] sm:leading-[1.2]">
                进入工作台
              </h2>
              <p className="mt-2 text-[17px] font-normal leading-[1.47] tracking-[-0.374px] text-[#7a7a7a]">
                请输入访问密码以继续使用系统。
              </p>

              {/* Store Utility Card — DESIGN.md: #ffffff, 1px #e0e0e0 hairline, rounded-[18px], no shadow */}
              <div className="mt-8 rounded-[18px] border border-[#e0e0e0] bg-white p-6">
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label
                      htmlFor="demo-password"
                      className="mb-2 block text-[14px] font-semibold leading-[1.29] tracking-[-0.224px] text-[#1d1d1f]"
                    >
                      访问密码
                    </label>

                    {/* Pill Input — DESIGN.md search-input grammar: rounded-full, h-[44px], 17px body */}
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]" />
                      <input
                        id="demo-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="请输入演示密码"
                        autoFocus
                        autoComplete="current-password"
                        className="h-[44px] w-full rounded-full border border-black/[0.12] bg-white pr-11 pl-11 text-[17px] font-normal leading-[1.47] tracking-[-0.374px] text-[#1d1d1f] placeholder:text-[#7a7a7a]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute top-1/2 right-3.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#7a7a7a] transition active:scale-95"
                        aria-label={showPassword ? "隐藏密码" : "显示密码"}
                      >
                        {showPassword ? (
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
                      className="flex items-center gap-2 rounded-[11px] border border-[#e0e0e0] bg-[#f5f5f7] px-3.5 py-2.5 text-[14px] font-normal leading-[1.43] tracking-[-0.224px] text-[#1d1d1f]"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#0066cc]" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Primary Blue Pill CTA — DESIGN.md: #0066cc, rounded-full, weight 400, active scale 0.95 */}
                  <button
                    type="submit"
                    disabled={!password.trim() || submitting}
                    className="apple-btn-primary flex h-[48px] w-full items-center justify-center gap-2 px-7 text-[17px] font-normal leading-[1.47] tracking-[-0.374px] disabled:opacity-45"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        正在验证…
                      </>
                    ) : (
                      <>
                        进入工作台
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <p className="text-center text-[12px] font-normal leading-[1.4] tracking-[-0.12px] text-[#7a7a7a]">
                    登录后自动同步服务端共享模型配置
                  </p>
                </form>
              </div>
            </div>
          </div>

          {/* 底部备案信息 — 清晰可见 */}
          <footer className="mt-10 border-t border-[#f0f0f0] pt-5 text-center text-[12px] font-normal leading-[1.6] tracking-[-0.12px] text-[#7a7a7a]">
            <span>鲜算补货 (M1-03)</span>
            <span className="mx-2 text-[#e0e0e0]">|</span>
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#333333] transition hover:text-[#0066cc]"
            >
              粤ICP备2026147530号
            </a>
          </footer>
        </section>
      </main>
    </div>
  );
}
