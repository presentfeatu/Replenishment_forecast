# 项目功能说明文档目录（M1-03 便利店智能补货系统）

本目录沉淀了 **鲜算补货 · 便利店库存智能预测与自动补货系统**（OPC Hackathon 2026 全国总决赛 M1-03）各核心模块的设计逻辑、公式规范、接口契约与安全运行指引。

## 技术栈总览

- **前端框架**：React 19 + TypeScript + Tailwind CSS 4 + Recharts（依托 Next.js 15 App Router）
- **后端形态**：无状态 Next.js API Route Handlers（纯计算与 DeepSeek 代理，不落盘敏感数据）
- **大模型接入**：DeepSeek OpenAI 兼容接口（`deepseek-chat` / `deepseek-reasoner`），支持 `.env.local` 或页面本地填写 Key
- **网络安全**：本地运行强制绑定 `127.0.0.1:3000`，禁止局域网内其他人员访问

## 模块文档索引

| 文档 | 覆盖模块 | 对应核心代码 |
| :--- | :--- | :--- |
| [01-data-and-sales-engine.md](./01-data-and-sales-engine.md) | D03 数据包、流水真驱动聚合算法与银豹补货公式 | `src/data/d03Seed.ts`、`src/lib/replenishmentEngine.ts` |
| [02-deepseek-agents-and-copilot.md](./02-deepseek-agents-and-copilot.md) | DeepSeek 三步多 Agent 管线 & 场景指令副驾驶 | `src/lib/deepseekAgents.ts`、`src/lib/deepseekCopilot.ts`、`src/app/api/agents/run/route.ts`、`src/app/api/copilot/route.ts` |
| [03-workbench-and-closed-loop.md](./03-workbench-and-closed-loop.md) | React 补货工作台、会话隔离、流水/CSV 导入与下单回写闭环 | `src/components/ReplenishWorkbench.tsx`、`src/components/CopilotBar.tsx`、`src/components/Modals.tsx` |
| [04-analytics-and-wecom-notify.md](./04-analytics-and-wecom-notify.md) | 动销可视化图表、历史报损台账与企微/飞书晨报推送 | `src/components/AnalyticsView.tsx`、`src/components/AgentsPanel.tsx`、`src/app/api/notify/route.ts` |
| [05-deployment-and-security.md](./05-deployment-and-security.md) | 仅本机 `127.0.0.1` 访问控制、Key 安全与公网部署指引 | `package.json`、`.env.example` |
