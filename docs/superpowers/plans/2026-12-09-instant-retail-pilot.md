# 即时零售前置仓 / 景区园区小店（1–30 店）首批试用与暗黑编辑风重构实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将当前单店 D03 演示版改造为可独立部署服务器的多租户试用产品：支持客户在线申请试用、管理员后台审批并邮件发放专属访问密钥、服务端多仓持久化（1–30 仓）、美团牵牛花/银豹/美团闪购原生 `.xlsx` 智能导入与采购单回导、3,000–5,000 SKU 流畅计算与 AI 限流，并依据 `pitch-site/DESIGN.md` 全面升级为 GetDesign Dark Editorial 视觉与交互体验。

**Architecture:** 复用现有 Next.js 15 App Router + TypeScript + Tailwind CSS v4 架构，在 `.data/` 目录下以原子 JSON 文件实现零外部数据库依赖的多租户与多仓持久化；新增 `xlsx`（SheetJS）在浏览器与 API 侧解析/导出 Excel，新增 `nodemailer` 实现 SMTP 邮件发码；所有界面严格遵循 `pitch-site/DESIGN.md`（`#161618` 画布、`#1d1d20` 卡片、`1px #29292e` 细线、`#ceff00` 手术刀式荧光黄绿主操作色、`Geist Mono` + `tabular-nums`）。

**Tech Stack:** Next.js 15, React 19, TypeScript 5.7, Tailwind CSS v4, `xlsx` (SheetJS), `nodemailer`, Node.js `node:test`, Recharts, Lucide React.

**Spec:** `docs/superpowers/specs/2026-12-09-instant-retail-pilot-design.md`  
**Design System:** `pitch-site/DESIGN.md`

## Global Constraints

- 禁止引入外部数据库（MySQL/PostgreSQL/Redis），所有服务端持久化落在 `.data/` 并使用 `.tmp` + `fs.renameSync` 原子写盘。
- 所有租户读写 API 必须从签名 Cookie 解析 `tenantId`，绝不信任请求体或查询参数中的 `tenantId`。
- `POST /api/settings`（全局 LLM API Key/Model）仅限 `admin` 角色；各租户企微/飞书 `webhookUrl` 独立存在 `.data/tenants/<tenantId>/meta.json`。
- `demo` 账号（兼容 `DEMO_ACCESS_PASSWORD`）保持浏览器 `localStorage` 隔离，不写共享磁盘文件；真实 `tenant` 密钥走服务端 `.data/tenants/<tenantId>/` 持久化，单租户最多 30 仓。
- 所有页面样式严格遵守 `pitch-site/DESIGN.md`：`#161618` 画布、`#1d1d20` 卡片、`#29292e` 1px 细线、`#ececee` 主字、`#a0a0a8` 次字、`#ceff00` 主按钮配 `#161618` 深色字，禁止紫色渐变与厚重阴影。
- 现有 `npm test` 全部测试必须持续通过，最终 `npm run build` 零错误。

## Review Focus

1. **69 条码科学计数法与前导零丢失**：Excel 将 13 位条码转为 `6.90123E+12` 或带 `.0` 后缀 → `excelAdapters` 必须还原为纯数字字符串（Task 4 测试覆盖）。
2. **退款/取消订单污染销量均值**：美团闪购/牵牛花销售表含 `已退款`/`已取消` 行 → 必须在聚合前剔除并上报剔除条数（Task 4 测试覆盖）。
3. **管理员停用密钥后旧 Cookie 仍可调接口**：仅靠 Edge HMAC 验签无法感知吊销 → Node API 鉴权 helper 必须二次校验 `.data/access-keys.json` 中密钥状态为 `active`（Task 1 测试覆盖）。
4. **SMTP 未配置或发送失败阻塞审批**：无 SMTP 环境变量时，审批必须正常落盘密钥并返回 `emailSent: false` + 明确错误与明文密钥供人工复制（Task 2 测试覆盖）。
5. **5,000 SKU 大仓调用 AI 接口超时或爆 Token**：超过 40 个 SKU 时必须仅送 Top 40 高风险/核心 A 类 SKU 给 LLM，长尾沿用银豹公式且 `aiTotalCases` 口径一致（Task 5 测试覆盖）。

---

### Task 1: Dependencies, Multi-Tenant Auth, Access Keys Store & SMTP Mailer

**Files:**
- Modify: `package.json`（安装 `xlsx`, `nodemailer`, `@types/nodemailer`）
- Modify: `src/lib/auth.ts`
- Create: `src/lib/accessKeysStore.ts`
- Create: `src/lib/mailer.ts`
- Modify: `src/middleware.ts`
- Modify: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/auth/session/route.ts`
- Modify: `.env.example`
- Test: `tests/accessKeysAuth.test.ts`

**Interfaces:**
- Produces in `src/lib/auth.ts`:
  - `export type AuthRole = "admin" | "tenant" | "demo"`
  - `export interface SessionPayload { role: AuthRole; tenantId: string; keyId: string; exp: number }`
  - `export async function signSessionToken(payload: Omit<SessionPayload, "exp">, maxAgeSeconds?: number): Promise<string>`
  - `export async function verifySessionToken(token?: string | null): Promise<SessionPayload | null>`
  - `export function verifyAdminAccessKey(input: string): boolean`
- Produces in `src/lib/accessKeysStore.ts`:
  - `export interface AccessKeyRecord { keyId: string; tenantId: string; companyName: string; email: string; platform: string; storeCount: number; keyHash: string; keyPreview: string; status: "active" | "revoked"; expiresAt: string | null; createdAt: string; lastLoginAt: string | null }`
  - `export interface TrialRequestRecord { requestId: string; email: string; companyName: string; storeCount: number; platform: string; note: string; status: "pending" | "approved" | "rejected"; createdAt: string; handledAt: string | null; issuedKeyId: string | null }`
  - `export function createAccessKey(input: { companyName: string; email: string; platform: string; storeCount: number; expiresInDays?: number }): { record: AccessKeyRecord; plaintextKey: string }`
  - `export function verifyTenantAccessKey(plaintextKey: string): AccessKeyRecord | null`
  - `export function isAccessKeyActive(keyId: string): boolean`
  - `export function setAccessKeyStatus(keyId: string, status: "active" | "revoked"): AccessKeyRecord | null`
  - `export function createTrialRequest(input: { email: string; companyName: string; storeCount: number; platform: string; note?: string }): TrialRequestRecord`
  - `export function approveTrialRequest(requestId: string, expiresInDays?: number): { request: TrialRequestRecord; keyRecord: AccessKeyRecord; plaintextKey: string }`
- Produces in `src/lib/mailer.ts`:
  - `export function getSmtpStatus(): { configured: boolean; host: string; from: string }`
  - `export async function sendAccessKeyEmail(input: { to: string; companyName: string; plaintextKey: string; loginUrl: string }): Promise<{ sent: boolean; error?: string }>`

- [ ] **Step 1: 安装依赖**
  Run: `npm install xlsx nodemailer && npm install -D @types/nodemailer`
  Expected: 依赖写入 `package.json` 且退出码 0。
- [ ] **Step 2: 编写失败测试 `tests/accessKeysAuth.test.ts`**
  覆盖：签发 v2 Cookie 与验签、篡改 Cookie 拒绝、创建 Access Key 后验证通过、停用后 `isAccessKeyActive` 返回 `false` 且登录失败、提交试用申请并审批生成密钥、未配 SMTP 时 `sendAccessKeyEmail` 返回 `{ sent: false, error }` 而不抛异常。
- [ ] **Step 3: 运行测试确认失败**
  Run: `node --test tests/accessKeysAuth.test.ts`
  Expected: FAIL（模块或导出不存在）。
- [ ] **Step 4: 实现 `src/lib/auth.ts`, `src/lib/accessKeysStore.ts`, `src/lib/mailer.ts`, `src/middleware.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/session/route.ts` 及 `.env.example`**
  - `src/lib/auth.ts` 保持 Edge Web Crypto 兼容（不引入 Node `fs`），同时兼容旧 `DEMO_ACCESS_PASSWORD` 登录为 `demo` 租户；新增 Node 侧 `requireApiSession(request)` 工具供 API 路由验证签名 + `isAccessKeyActive`。
  - `src/lib/accessKeysStore.ts` 使用 `.tmp` + `fs.renameSync` 原子写盘，支持通过环境变量 `DATA_DIR` 重定向目录以便测试隔离。
  - `src/middleware.ts` 放行 `POST /api/trial-requests`、`GET /api/auth/session`（未登录返回 `{ authenticated: false }`），拦截非 `admin` 访问 `/admin` 与 `/api/admin/*`。
- [ ] **Step 5: 运行测试验证通过**
  Run: `node --test tests/accessKeysAuth.test.ts`
  Expected: PASS。
- [ ] **Step 6: 提交**
  `git commit -m "feat: add multi-tenant access keys, signed session cookies, and SMTP mailer"`

---

### Task 2: Trial Request & Admin Key Management APIs + Settings Isolation

**Files:**
- Create: `src/app/api/trial-requests/route.ts`
- Create: `src/app/api/admin/trial-requests/route.ts`
- Create: `src/app/api/admin/trial-requests/[requestId]/approve/route.ts`
- Create: `src/app/api/admin/keys/route.ts`
- Create: `src/app/api/admin/keys/[keyId]/route.ts`
- Create: `src/app/api/admin/email-test/route.ts`
- Modify: `src/app/api/settings/route.ts`
- Test: `tests/adminFlow.test.ts`

**Interfaces:**
- Consumes: `src/lib/auth.ts`, `src/lib/accessKeysStore.ts`, `src/lib/mailer.ts`
- Produces:
  - `POST /api/trial-requests` → `{ ok: true, request }`
  - `GET /api/admin/trial-requests` → `{ requests }`
  - `POST /api/admin/trial-requests/[requestId]/approve` → `{ ok: true, request, keyRecord, plaintextKey, emailSent, emailError }`
  - `GET/POST /api/admin/keys` → 列表 / 手动发码并发邮件
  - `PATCH /api/admin/keys/[keyId]` → `{ status: "active" | "revoked" }`
  - `POST /api/admin/email-test` → 发送测试邮件
  - `POST /api/settings` → 非 `admin` 返回 `403`

- [ ] **Step 1: 编写失败测试 `tests/adminFlow.test.ts`**
  覆盖：合法/非法邮箱校验、审批申请返回明文密钥且在无 SMTP 时不阻断、非 `admin` 无法修改全局 LLM 设置逻辑。
- [ ] **Step 2: 运行测试确认失败**
  Run: `node --test tests/adminFlow.test.ts`
- [ ] **Step 3: 实现上述 API 路由并锁定 `POST /api/settings` 为 `admin` 专属**
- [ ] **Step 4: 运行测试验证通过**
  Run: `node --test tests/adminFlow.test.ts`
- [ ] **Step 5: 提交**
  `git commit -m "feat: add trial request, admin key issuance APIs, and lock global LLM settings"`

---

### Task 3: Server-Side Multi-Warehouse Tenant Store & Engine Map Optimization

**Files:**
- Modify: `src/types/inventory.ts`（新增 `barcode?: string`, `PlatformPresetKey`, `WarehouseMeta`, `TenantMeta`, `CustomColumnMapping`）
- Create: `src/lib/tenantStore.ts`
- Modify: `src/lib/replenishmentEngine.ts`（预索引 `Map<skuCode, SalesRecord[]>` 与 `Map<skuCode, WasteRecord[]>`）
- Create: `src/app/api/tenant/warehouses/route.ts`
- Create: `src/app/api/tenant/warehouses/[warehouseId]/route.ts`
- Create: `src/app/api/tenant/warehouses/[warehouseId]/import/route.ts`
- Create: `src/app/api/tenant/settings/route.ts`
- Test: `tests/tenantStore.test.ts`

**Interfaces:**
- Produces in `src/lib/tenantStore.ts`:
  - `export const MAX_WAREHOUSES_PER_TENANT = 30`
  - `export function getOrInitTenantMeta(tenantId: string): TenantMeta`
  - `export function createWarehouse(tenantId: string, name: string, options?: { cityKey?: string; platformPreset?: PlatformPresetKey; seedD03?: boolean }): WarehouseMeta`
  - `export function readWarehouseState(tenantId: string, warehouseId: string): StoreState | null`
  - `export function writeWarehouseState(tenantId: string, warehouseId: string, state: StoreState): StoreState`
  - `export function mergeImportedData(tenantId: string, defaultWarehouseId: string, payload: { mode: "upsert" | "replace"; warehouseBatches: Array<{ warehouseName?: string; skus?: SkuItem[]; sales?: SalesRecord[] }> }): { affectedWarehouses: WarehouseMeta[]; skusAdded: number; skusUpdated: number; salesMerged: number; salesUnmatched: number }`
  - `export function updateTenantSettings(tenantId: string, patch: { webhookUrl?: string; customMappings?: Record<string, CustomColumnMapping> }): TenantMeta`

- [ ] **Step 1: 编写失败测试 `tests/tenantStore.test.ts`**
  覆盖：新租户默认空仓初始化、Upsert 合并保留历史订单与流水、销售流水按 `skuCode` 优先 + `barcode` 回退匹配并按 `date + skuCode` 去重、超过 30 仓上限报错、5,000 SKU 运行 `runReplenishmentEngine` 耗时 `< 200ms`。
- [ ] **Step 2: 运行测试确认失败**
  Run: `node --test tests/tenantStore.test.ts`
- [ ] **Step 3: 更新 `src/types/inventory.ts`，优化 `src/lib/replenishmentEngine.ts`，实现 `src/lib/tenantStore.ts` 与 `/api/tenant/*` 路由**
- [ ] **Step 4: 运行测试验证通过**
  Run: `node --test tests/tenantStore.test.ts tests/replenishmentEngine.test.ts`
- [ ] **Step 5: 提交**
  `git commit -m "feat: add multi-warehouse tenant store, APIs, and O(N+M) engine indexing"`

---

### Task 4: Multi-Platform Excel Adapter (`xlsx`), PO Exporter & 3 Realistic Sample Kits

**Files:**
- Create: `src/lib/excelAdapters.ts`
- Create: `src/lib/poExporter.ts`
- Create: `src/lib/sampleKits.ts`
- Create: `src/app/api/samples/[preset]/route.ts`
- Test: `tests/excelAdapters.test.ts`

**Interfaces:**
- Produces in `src/lib/excelAdapters.ts`:
  - `export function normalizeBarcode(raw: unknown): string`
  - `export function extractCasePackFromSpec(spec: unknown): number`
  - `export function inferShelfLifeDays(category: string, name: string): number`
  - `export function detectPresetAndMapping(headers: string[], preferredPreset?: PlatformPresetKey): { preset: PlatformPresetKey; dataKind: "catalog_stock" | "sales"; mapping: Record<string, string> }`
  - `export function parseWorkbookBuffer(buffer: ArrayBuffer | Uint8Array): { sheetNames: string[]; sheets: Record<string, { headers: string[]; rows: Record<string, unknown>[] }> }`
  - `export function transformCatalogStockRows(rows: Record<string, unknown>[], mapping: Record<string, string>): { byWarehouse: Record<string, SkuItem[]>; skippedRows: number; repairedBarcodes: number }`
  - `export function transformSalesRows(rows: Record<string, unknown>[], mapping: Record<string, string>): { byWarehouse: Record<string, SalesRecord[]>; filteredRefundRows: number; aggregatedDays: number }`
- Produces in `src/lib/poExporter.ts`:
  - `export type PoExportFormat = "qianniuhua" | "pospal" | "supplier"`
  - `export function buildPurchaseOrderWorkbook(lines: Array<{ skuCode: string; barcode?: string; name: string; casePack: number; cases: number; units: number; unitCost: number; reason: string }>, format: PoExportFormat, meta: { warehouseName: string; date: string }): Uint8Array`
- Produces in `src/lib/sampleKits.ts`:
  - `export function generateSampleWorkbook(preset: "qianniuhua" | "pospal" | "meituan_shangou"): { filename: string; buffer: Uint8Array }`

- [ ] **Step 1: 编写失败测试 `tests/excelAdapters.test.ts`**
  覆盖：科学计数法 `6.90123456789E+12` 还原、牵牛花优先取 `可用库存`、银豹缺箱规时从 `24瓶/箱` 正则提取 `24`、美团闪购剔除 `已退款/已取消` 行并按 `date + skuCode` 聚合、多仓列自动拆分、3 套仿真测试包生成后可被本模块无损重新解析、3 种采购单 `.xlsx` 导出表头正确。
- [ ] **Step 2: 运行测试确认失败**
  Run: `node --test tests/excelAdapters.test.ts`
- [ ] **Step 3: 实现 `src/lib/excelAdapters.ts`, `src/lib/poExporter.ts`, `src/lib/sampleKits.ts`, `src/app/api/samples/[preset]/route.ts`**
- [ ] **Step 4: 运行测试验证通过**
  Run: `node --test tests/excelAdapters.test.ts`
- [ ] **Step 5: 提交**
  `git commit -m "feat: add multi-platform Excel adapters, PO xlsx exporter, and sample kits"`

---

### Task 5: AI Routes Server-Side Warehouse Loading & Top-40 SKU Context Budgeting

**Files:**
- Modify: `src/lib/aiForecastEngine.ts`
- Modify: `src/lib/deepseekAgents.ts`
- Modify: `src/app/api/forecast/route.ts`
- Modify: `src/app/api/agents/run/route.ts`
- Modify: `src/app/api/copilot/route.ts`
- Modify: `src/app/api/notify/route.ts`
- Test: `tests/aiForecast.test.ts`

**Interfaces:**
- Consumes: `src/lib/auth.ts`, `src/lib/tenantStore.ts`
- Produces:
  - `export function selectTopPrioritySkus(results: ReplenishmentResult[], limit?: number): ReplenishmentResult[]`（默认 `40`，按断货红警 → 临期风险 → A 类建议采购额降序）
  - `/api/forecast`, `/api/agents/run`, `/api/copilot` 接受 `{ warehouseId?: string, state?: StoreState, ... }`，`tenant` 角色服务端读盘；`/api/notify` 优先读当前租户 `webhookUrl`。

- [ ] **Step 1: 在 `tests/aiForecast.test.ts` 新增 100-SKU 测试用例**
  验证：超过 40 个 SKU 时，`selectTopPrioritySkus` 返回 40 个且高风险排前；长尾 SKU（#41–100）在 `bySku` 中严格沿用银豹公式（`aiSuggestedCases === suggestedCases`, `deltaCases === 0`），总箱数汇总完全一致。
- [ ] **Step 2: 运行测试确认新增用例失败**
  Run: `node --test tests/aiForecast.test.ts`
- [ ] **Step 3: 更新 `aiForecastEngine.ts`, `deepseekAgents.ts` 及 4 个 API 路由**
- [ ] **Step 4: 运行测试验证通过**
  Run: `npm test`
  Expected: 所有单元测试 PASS。
- [ ] **Step 5: 提交**
  `git commit -m "feat: add Top-40 SKU AI context budgeting and server-side warehouse loading"`

---

### Task 6: GetDesign Dark Editorial Theme Overhaul — Global CSS, `/login` & `/admin`

**Files:**
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/login/page.tsx`
- Create: `src/app/admin/page.tsx`

**Interfaces:**
- Consumes: `pitch-site/DESIGN.md` tokens, `/api/auth/login`, `/api/trial-requests`, `/api/admin/*`, `/api/settings`

- [ ] **Step 1: 重构 `src/app/globals.css` 与 `src/app/layout.tsx`**
  - 全面切换为 `pitch-site/DESIGN.md` 暗黑编辑风 Token（`#161618` 画布、`#1d1d20` 卡片、`#232327` 悬浮态、`#29292e` 1px 细线、`#ececee` 主字、`#a0a0a8` 次字、`#ceff00` 主按钮 + `#161618` 字），定义语义化工具类（`.gd-card`, `.gd-btn-primary`, `.gd-btn-secondary`, `.gd-input`, `.gd-pinstripe`），确保 `focus-visible` 焦点环为 `#ceff00`。
- [ ] **Step 2: 重构 `src/app/login/page.tsx`**
  - 采用 Dark Editorial 左右非对称分栏（左：垂直细纹 + 3 条 Mono 编号核心卖点；右：`#1d1d20` 1px 细线表单卡片）。
  - 顶部分段胶囊切换「**访问密钥登录**」与「**申请首批试用**」（填写邮箱、仓库/门店名、门店数、主力系统、备注 → 提交后展示清晰确认态）。
  - 登录成功后若返回 `role === "admin"` 自动跳转 `/admin`（或遵循 `?next=`），普通客户跳转 `/`。
- [ ] **Step 3: 创建 `src/app/admin/page.tsx`**
  - 顶部 `56px` 吸顶导航栏（`fresh` + `#ceff00` `cast` 风格中文标识「鲜算**补货** · ADMIN」、切换至工作台按钮、退出登录）。
  - 顶部 4 格 hairline-divided KPI 条（待审申请 / 活跃密钥 / 累计租户 / SMTP 状态）。
  - 3 个清晰 Tab：「试用申请审批（一键批准并发邮件 + 展示明文密钥与复制按钮）」、「已发密钥管理（手动发码 / 停用 / 恢复）」、「系统配置（全局 LLM Key/Model + SMTP 测试发信）」。
- [ ] **Step 4: 验证构建无 TypeScript 错误**
  Run: `npx tsc --noEmit`
  Expected: 退出码 0。
- [ ] **Step 5: 提交**
  `git commit -m "feat: redesign global theme to Dark Editorial, add trial application and admin console"`

---

### Task 7: Workbench & Modals UX Overhaul — Multi-Warehouse Bar, Smart Excel Wizard, Pagination & PO Export

**Files:**
- Modify: `src/components/Modals.tsx`
- Modify: `src/components/ReplenishWorkbench.tsx`
- Modify: `src/components/RealWeatherForecastBar.tsx`
- Modify: `src/components/CopilotBar.tsx`
- Modify: `src/components/AgentsPanel.tsx`
- Modify: `src/components/AnalyticsView.tsx`
- Modify: `src/components/AutomationBar.tsx`

**Interfaces:**
- Consumes: `src/lib/excelAdapters.ts`, `src/lib/poExporter.ts`, `/api/tenant/*`, `/api/samples/[preset]`, `/api/auth/session`

- [ ] **Step 1: 重构 `src/components/Modals.tsx`**
  - `ImportDataModal` 升级为 3 步式暗黑编辑风「多平台数据导入向导」：
    1. 选择平台模板（美团牵牛花 / 银豹 PosPal / 美团闪购 / 自定义）+ 一键下载 3 套高保真 `.xlsx` 仿真样本；
    2. 拖拽上传 `.xlsx / .xls / .csv` → 实时展示自动识别结果、前 5 行预览、可下拉调整的列映射表、合并/重建开关、以及清洗预警（如修复条码数、剔除退款单数）；
    3. 确认导入并自动按 `仓库/门店名称` 分仓落盘；底部保留「平台连接器」区域（已就绪 Excel 零门槛导入 + 银豹 OpenAPI V3 升级通道说明），并保留快捷单条流水录入 Tab。
  - `SettingsModal` 区分角色：租户仅编辑自己的企微/飞书 `webhookUrl`（保存到 `/api/tenant/settings`）；管理员可见全局 LLM 配置入口（或直达 `/admin`）。
- [ ] **Step 2: 统一子组件暗黑编辑风样式**
  - 更新 `RealWeatherForecastBar.tsx`, `CopilotBar.tsx`, `AgentsPanel.tsx`, `AnalyticsView.tsx`（Recharts 坐标轴与 Tooltip 适配 `#1d1d20`/`#29292e`/`#ceff00`）, `AutomationBar.tsx`。
- [ ] **Step 3: 重构 `src/components/ReplenishWorkbench.tsx`**
  - 吸顶 `56px` 导航栏 + **多仓切换器**（支持 1–30 仓切换与新建仓）+ 醒目 `#ceff00`「导入 Excel」主 CTA + 管理员「管理后台」入口。
  - 真实 `tenant` 自动读写 `/api/tenant/warehouses/*`；`demo` 角色保持 `localStorage` + D03 重置。
  - 空仓首登态：展示清晰的 3 步快速开始引导卡片（上传 Excel / 下载仿真测试包 / 载入 D03 演示数据）。
  - 表格升级：新增**条码/品名/分类搜索框** + 风险筛选胶囊 + **50 条/页分页器** + 表格列宽与 `Geist Mono tabular-nums` 对齐优化。
  - 导出采购单升级：提供「牵牛花采购单 `.xlsx` / 银豹采购单 `.xlsx` / 供应商发单清单 `.xlsx`」下拉选择一键下载。
- [ ] **Step 4: 全量测试与生产构建验证**
  Run: `npm test && npm run build`
  Expected: 所有测试 PASS，Next.js 生产构建成功零报错。
- [ ] **Step 5: 提交**
  `git commit -m "feat: upgrade workbench UX to Dark Editorial with multi-warehouse, Excel wizard, pagination, and PO export"`
