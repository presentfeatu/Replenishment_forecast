# 鲜算补货 · 便利店库存智能预测与自动补货系统（OPC 2026 · M1-03）

基于 **React 19 + Next.js 15 App Router + TypeScript + Tailwind CSS + Recharts + DeepSeek** 构建的企业级便利店智能进销存闭环系统，严格遵循 OPC Hackathon 2026 官方 `D03` 统一数据包（v4.2 脱敏模拟数据）与银豹零售官方补货公式。

## 核心特性

1. **销售流水真驱动的银豹确定性引擎**：彻底移除静态销量常量，100% 由销售流水实时聚合基准日均与极短保“近 3 日工作日均值 × 1.05”；支持在途防重复下单拦截、3 天内断货红警、临期积压预警与全链路公式溯源。
2. **DeepSeek 三步多 Agent + 场景指令副驾驶**：
   - 三步多 Agent 依次完成「断货与报损归因 → 临期动态出清与套餐 → 企微/飞书晨报卡片」。
   - 场景指令副驾驶支持自然语言输入突发场景，生成受控系数（`0.2× ~ 3.0×`）并展示调整前后对比，人工采纳生效。
3. **浏览器会话隔离 + 无状态后端**：动态库存、流水、订货单按浏览器 `localStorage` 隔离，多评委并发演示零串台；支持行内改库存、录入新流水、导入盘点 CSV 与一键重置 D03。
4. **仅本机安全访问**：`npm run dev` 与 `npm run start` 强制绑定 `-H 127.0.0.1`，禁止局域网内其他人员访问。

## 功能说明文档

详细模块说明见 [`docs/`](./docs/README.md)：
- [01 · D03 数据包、流水真驱动聚合与银豹补货公式](./docs/01-data-and-sales-engine.md)
- [02 · DeepSeek 三步多 Agent 管线与场景指令副驾驶](./docs/02-deepseek-agents-and-copilot.md)
- [03 · React 智能补货工作台、会话隔离与下单闭环](./docs/03-workbench-and-closed-loop.md)
- [04 · 动销可视化图表、报损台账与企微/飞书晨报推送](./docs/04-analytics-and-wecom-notify.md)
- [05 · 仅本机运行规范、API Key 安全与部署指引](./docs/05-deployment-and-security.md)

## 快速启动（仅限本机访问）

```bash
npm install
npm test
# 在 .env.local 填入你的 DEEPSEEK_API_KEY（或启动后在页面右上角直接填写）
npm run dev
```

启动后仅限本机访问 `http://127.0.0.1:3000`。
