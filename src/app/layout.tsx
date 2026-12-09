import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "鲜算补货 · 即时零售前置仓与高周转门店 AI 智能补货系统",
  description:
    "面向即时零售前置仓（闪电仓）与景区/园区高周转便利店（1–30 店）：原生支持牵牛花/银豹/美团闪购 Excel 导入、实时气象 AI 需求预测与原格式采购单回导。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-dvh bg-[#161618] text-[#ececee] antialiased selection:bg-[#ceff00] selection:text-[#161618]">
        {children}
      </body>
    </html>
  );
}
