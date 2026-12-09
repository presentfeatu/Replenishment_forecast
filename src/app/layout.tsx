import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "鲜算补货 · 便利店库存智能预测与自动补货系统 (M1-03)",
  description:
    "OPC Hackathon 2026 M1-03 便利店智能补货：基于银豹进销存公式与 DeepSeek 多 Agent 协同，告别断货与临期报损。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] antialiased">
        {children}
      </body>
    </html>
  );
}
