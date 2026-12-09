# 鲜算补货（FreshCast）商业计划展示网站实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在独立子目录 `pitch-site/` 内构建一个面向投资人与 OPC 需求提出方的商业计划展示网站，完整呈现从行业痛点、V1 实证、交互式 ROI 测算、哑铃型市场断层与三大避坑铁律、ML+LLM 双引擎演进到双通道留资的商业闭环。

**Architecture:** `pitch-site/` 采用完全独立的 Vite + React 19 + TypeScript + Tailwind CSS v4 工程，与根目录 Next.js 补货工作台零耦合，构建产物为纯静态 `pitch-site/dist/`。核心财务测算（`roiCalculator.ts`）与意向单格式化（`leadFormatter.ts`）抽离为纯函数并配单元测试；所有品牌、定价、联系方式与推演参数集中于 `src/config/siteConfig.ts`。

**Tech Stack:** Vite 6, React 19, TypeScript 5.7, Tailwind CSS 4 (`@tailwindcss/vite`), `lucide-react`, Node native test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-09-pitch-site-design.md`（已整合 `docs/06-market-research-report.md`）

## Global Constraints

- 所有新增代码、依赖与构建产物必须严格隔离在 `pitch-site/` 目录内，严禁修改根目录 `package.json`、`src/`、`next.config.ts` 或 `.env.local`。
- 视觉风格延续根目录 `DESIGN.md`：浅灰/纯白交替画布（`#f5f5f7` / `#ffffff`）、深碳黑文字（`#1d1d1f`）、行动蓝主色（`#0066cc`）、克制的翡翠绿（省钱/ROI）与琥珀橙（报损/风险），数字统一 `tabular-nums`。
- 禁止虚构未验证的实测数字：ROI 测算器必须公开公式与保守假设（防断货营收挽回严格乘以 `28%` 毛利率计入净利）；V1 vs V2 成本图须明确标注为“基于公开 API 单价的 1,500 SKU 规模推演”，V1 真实准确率诚实标注为“待 Phase 1 影子试点实测”。
- 留资闭环必须纯静态可用（一键生成意向摘要 + 一键复制 + `mailto:`），可选 `leadEndpointUrl` 仅对接支持 CORS 的中转表单服务，禁止前端直接请求企微/飞书原始 Webhook。

## Review Focus

- **ROI 极值与边界输入**：门店数为 `1` 或 `500`、日均报损为 `0`、或切换 `< 10` 家（`¥299/店/月`）与 `≥ 10` 家（`¥499/店/月`）定价档位时，不得出现 `NaN`、`Infinity` 或毛利/营收混淆（已在 Task 2 单元测试固定）。
- **表单空字段与特殊字符**：需求方/投资人提交含换行、中文标点或空选填项的表单时，意向单摘要与 `mailto:` URL 必须正确编码且无 `undefined` 字符串（已在 Task 2 单元测试固定）。
- **视角切换状态一致性**：在任意位置切换「综合视角 / 我是需求方 / 我是投资人」，Hero 标题、重点模块高亮徽章及底部默认表单 Tab 均同步响应且不破坏滚动位置。
- **独立静态构建与路径安全**：`pitch-site/dist/` 使用相对或根路径正常加载，根目录 `npm test` / `npm run build` 完全不受影响。
- **移动端窄屏布局**：投资人/需求方手机扫码浏览时，顶部导航、ROI 滑块看板、竞品对比矩阵与双通道表单无横向溢出或文字遮挡。

---

### Task 1: 搭建隔离的 `pitch-site/` 工程骨架与集中配置

**Files:**
- Create: `pitch-site/package.json`
- Create: `pitch-site/vite.config.ts`
- Create: `pitch-site/tsconfig.json`
- Create: `pitch-site/index.html`
- Create: `pitch-site/src/index.css`
- Create: `pitch-site/src/types/audience.ts`
- Create: `pitch-site/src/config/siteConfig.ts`

**Interfaces:**
- Produces:
  - `export type AudienceLens = 'all' | 'demand' | 'investor'` (`src/types/audience.ts`)
  - `export const SITE_CONFIG` (`src/config/siteConfig.ts`): 包含 `brand`（中英文名、副标题、团队名）、`contact`（微信、邮箱、电话、可选 `leadEndpointUrl`）、`pricing`（`singleStoreMonthly: 299`, `chainStoreMonthly: 499`, `chainThreshold: 10`, `pilotWeeks: 4`）、`roiDefaults`（`grossMarginRate: 0.28`, `stockoutRecoveryRate: 0.015`, `defaultWasteReductionRate: 0.25`, `defaultStores: 10`, `defaultDailyRevenue: 8000`, `defaultDailyWaste: 180`）、`v1v2Simulation`（`skuBaseline: 1500`, `v1MonthlyCostMin: 180`, `v1MonthlyCostMax: 300`, `v2MonthlyCostMax: 10`）、`financing`（阶段、资源诉求占位文本）。

- [ ] **Step 1: 创建 `pitch-site/package.json`、Vite/TS 配置与入口 HTML**
  - 配置 scripts：`dev` (`vite --port 5173`)、`build` (`tsc -b && vite build`)、`preview` (`vite preview`)、`test` (`node --test tests/*.test.ts`)。
  - `index.html` 设置 `lang="zh-CN"`、清晰标题 `鲜算补货 · FreshCast | 便利店 AI 智能补货商业计划与合作门户` 与 viewport。
- [ ] **Step 2: 创建 `pitch-site/src/index.css` 定义 Apple 极简视觉变量与基础排版**
  - 引入 `@import "tailwindcss";`，配置平滑滚动、抗锯齿字体栈（SF Pro / PingFang SC / system-ui）、`.tabular-nums` 及自定义滑块样式。
- [ ] **Step 3: 创建 `src/types/audience.ts` 与 `src/config/siteConfig.ts`**
  - 所有占位信息（微信、邮箱、定价、融资诉求）均带清晰的中文注释，方便用户 1 分钟替换。
- [ ] **Step 4: 在 `pitch-site/` 内安装依赖并验证 `tsc` 可运行**
  - Run: `cd pitch-site && npm install`
  - Expected: `pitch-site/node_modules` 安装完成，根目录 `package.json` 保持未修改。

---

### Task 2: TDD 实现核心财务 ROI 测算器与意向单格式化模块

**Files:**
- Create: `pitch-site/tests/businessLogic.test.ts`
- Create: `pitch-site/src/lib/roiCalculator.ts`
- Create: `pitch-site/src/lib/leadFormatter.ts`

**Interfaces:**
- Consumes: `SITE_CONFIG.pricing`, `SITE_CONFIG.roiDefaults`, `SITE_CONFIG.contact`
- Produces:
  - `export interface RoiInput { storeCount: number; dailyRevenue: number; dailyWaste: number; wasteReductionRate: number; }`
  - `export interface RoiResult { tierName: string; monthlyFeePerStore: number; annualSaasCost: number; annualWasteSavedPerStore: number; annualStockoutProfitPerStore: number; annualNetProfitTotal: number; paybackDays: number | null; roiMultiple: number; }`
  - `export function calculateRoi(input: RoiInput): RoiResult`
  - `export interface LeadFormPayload { role: 'demand' | 'investor'; name: string; organization: string; scaleOrStage: string; posSystem?: string; intent: string; contact: string; notes?: string; }`
  - `export function formatLeadSummary(payload: LeadFormPayload): string`
  - `export function buildMailtoUrl(email: string, payload: LeadFormPayload): string`

- [ ] **Step 1: 编写失败单元测试 `pitch-site/tests/businessLogic.test.ts`**
  - 断言单店（`storeCount: 1`, `dailyRevenue: 8000`, `dailyWaste: 180`, `wasteReductionRate: 0.25`）使用 `¥299/店/月` 档位：`annualWasteSavedPerStore === 180 * 0.25 * 365` (`16425`)，`annualStockoutProfitPerStore === Math.round(8000 * 0.015 * 0.28 * 365)` (`12264`)，严防把营收当净利算。
  - 断言连锁（`storeCount: 20`）自动切换 `¥499/店/月` 档位（`annualSaasCost === 20 * 499 * 12`）。
  - 断言边界情况：`dailyRevenue: 0` 且 `dailyWaste: 0` 时 `paybackDays === null` 且 `roiMultiple === 0`（无 `NaN`/`Infinity`）。
  - 断言 `formatLeadSummary` 与 `buildMailtoUrl` 对缺省选填项（`posSystem`、`notes` 为空）不输出 `undefined`，且正确 URL 编码。
- [ ] **Step 2: 运行测试确认失败**
  - Run: `cd pitch-site && npm test`
  - Expected: FAIL（模块尚未实现）。
- [ ] **Step 3: 实现 `roiCalculator.ts` 与 `leadFormatter.ts`**
  - 严格按 Spec 第 5.04 节公式实现净利、回本天数与 ROI 倍数计算；`leadFormatter.ts` 输出清晰结构化文本便于微信发送。
- [ ] **Step 4: 运行测试确认全部通过**
  - Run: `cd pitch-site && npm test`
  - Expected: PASS，所有测试用例通过。

---

### Task 3: 实现页面上半部分（导航、Hero、痛点、V1 实证、交互式 ROI 测算器）

**Files:**
- Create: `pitch-site/src/components/Navbar.tsx`
- Create: `pitch-site/src/components/HeroSection.tsx`
- Create: `pitch-site/src/components/PainPointsSection.tsx`
- Create: `pitch-site/src/components/ProductProofSection.tsx`
- Create: `pitch-site/src/components/RoiCalculatorSection.tsx`

**Interfaces:**
- Consumes: `AudienceLens`, `SITE_CONFIG`, `calculateRoi`
- Produces:
  - `Navbar({ lens, onLensChange, onJumpContact })`
  - `HeroSection({ lens, onSelectDemandCta, onSelectInvestorCta })`
  - `PainPointsSection({ lens })`
  - `ProductProofSection({ lens })`
  - `RoiCalculatorSection({ lens, onApplyPilotWithScale })`

- [ ] **Step 1: 实现 `Navbar.tsx` 与 `HeroSection.tsx`**
  - 顶部吸顶栏支持「综合视角 / 我是需求方 / 我是投资人」切换胶囊与移动端折叠菜单。
  - Hero 随 `lens` 切换主标语与重点标签，呈现 4 项核心事实指标卡片（`1–200 店`、`最高 25%`、`↓ 90%+`、`0 风险`）。
- [ ] **Step 2: 实现 `PainPointsSection.tsx` 与 `ProductProofSection.tsx`**
  - 四端省钱账卡片（降报损 / 防断货 / 省资金 / 省人力）。
  - 可切换查看的三层 V1 架构卡（数据底座 / 银豹确定性引擎 / DeepSeek 多 Agent + 受控副驾驶）及真实交付案例卡（农夫山泉在途 48 件拦截省 2 箱、临期酸奶 20:00 动态折扣套餐）。
- [ ] **Step 3: 实现 `RoiCalculatorSection.tsx`**
  - 含 `单店 1 家 / 区域小连锁 20 家 / 中型连锁 100 家` 快捷按钮、4 个实时滑块、右侧等宽数字看板、当前定价档位提示与可展开的透明公式说明（注明参考 Afresh 25% 行业实证上限）。
  - 点击「带着这组门店规模申请 4 周免费影子试点」可直接跳转并预填底部表单的门店规模。

---

### Task 4: 实现深度商业壁垒与闭环板块（哑铃断层、三大避坑、双引擎演进、商业模式、路线图、竞品矩阵）

**Files:**
- Create: `pitch-site/src/components/MarketAndGuardrailsSection.tsx`
- Create: `pitch-site/src/components/TechEvolutionSection.tsx`
- Create: `pitch-site/src/components/BusinessModelSection.tsx`
- Create: `pitch-site/src/components/RoadmapSection.tsx`
- Create: `pitch-site/src/components/CompetitiveMatrixSection.tsx`

**Interfaces:**
- Consumes: `AudienceLens`, `SITE_CONFIG`
- Produces: 上述 5 个纯展示/轻量交互区块组件，均接收 `{ lens: AudienceLens }` 并在匹配对应视角时展示专属高亮角标（如「投资人核心关注」「需求方零风险保障」）。

- [ ] **Step 1: 实现 `MarketAndGuardrailsSection.tsx`**
  - 视觉化呈现「哑铃型市场断层」（千店巨头 RELEX/多点/海鼎/Afresh vs 1–200 店银豹/科脉静态底座 vs 鲜算补货 POS 外挂大脑切入点）。
  - 全球标杆背书卡片（Afresh 1.8 亿美元融资与 25% 降损、o9 Neurosymbolic AI、Blue Yonder Human-in-the-loop）。
  - 「三大商业避坑铁律」卡片（Shelf Engine 教训拒做包销兜底、Wasteless 教训拒做重硬件改造、直面账实不符痛点）。
- [ ] **Step 2: 实现 `TechEvolutionSection.tsx`**
  - 展示 V1（确定性公式 + LLM 冷启动）→ V2（LightGBM/Prophet 主算 99% + LLM 低频副驾驶 1%）双引擎架构。
  - 轻量 SVG 对比可视化图：展示 1,500 SKU 规模推演下的单店月推理成本对比（纯 LLM ¥180–300 vs V2 < ¥10，明确标注推演前提），以及 SKU 上限与精度演进（V1 诚实标注“待 Phase 1 影子试点实测”）。
- [ ] **Step 3: 实现 `BusinessModelSection.tsx`、`RoadmapSection.tsx` 与 `CompetitiveMatrixSection.tsx`**
  - 三层定价梯队（4 周免费影子试点 / ¥299 单店版 / ¥499 区域连锁专业版）+ 单店 UE 拆解（>80% 毛利率逻辑与 POS 生态渠道杠杆）。
  - 四阶段落地时间轴（第 1–4 周影子对照 → 第 2–3 月数据建模赛马 → 第 4–6 月正式上线 ROI 样板 → 第 6–12 月区域连锁复制）。
  - 实名竞品对比矩阵（横向可滚适配移动端）：企业级巨头 vs 传统中小 POS vs 海外重资产/重硬件前车之鉴 vs 鲜算补货。

---

### Task 5: 实现双通道留资闭环、整页装配与全量构建验证

**Files:**
- Create: `pitch-site/src/components/ContactSection.tsx`
- Create: `pitch-site/src/components/Footer.tsx`
- Create: `pitch-site/src/App.tsx`
- Create: `pitch-site/src/main.tsx`

**Interfaces:**
- Consumes: 全部区块组件、`AudienceLens`、`SITE_CONFIG`、`formatLeadSummary`、`buildMailtoUrl`

- [ ] **Step 1: 实现 `ContactSection.tsx` 与 `Footer.tsx`**
  - 双 Tab 切换：「我是需求提出方（申请 4 周免费影子试点 / 15 分钟实机演示）」与「我是投资人（获取完整 BP / 预约深度交流）」，支持从外部按钮联动预选 Tab 与预填门店规模。
  - 表单提交后生成结构化意向单，支持一键复制到剪贴板（发微信）、一键 `mailto:` 唤起邮件；若用户在 `siteConfig.ts` 配置了 `leadEndpointUrl`，额外执行静默 `fetch POST` 并展示提交状态。
  - 展示清晰的联系方式卡（带“一键复制微信号/邮箱”）。
- [ ] **Step 2: 装配 `App.tsx` 与 `main.tsx`**
  - 管理全局 `lens` 状态、平滑滚动跳转与联系表单预选联动。
- [ ] **Step 3: 运行全量验证（测试 + 类型检查 + 生产构建 + 隔离性检查）**
  - Run: `cd pitch-site && npm test && npm run build`
  - Expected: 单元测试 100% 通过，`tsc -b` 零错误，`vite build` 成功输出 `pitch-site/dist/`。
  - Run: `git status --short`（或检查根目录文件）确认根目录业务代码与 `package.json` 零修改。
  - 启动本地预览并检查无运行时报错。
