# 鲜算补货 · 即时零售前置仓 / 景区园区高周转小店（1–30 店）首批试用改造设计文档

> **设计日期**：2026-12-09  
> **目标客群**：`docs/07-hainan-smb-validation-report.md` 第 4 类客群——即时零售前置仓（美团闪电仓 1–30 仓）与景区/酒店/高校/产业园区高周转小店（1–30 店）  
> **部署模式**：独立部署至服务器，由管理员通过管理后台审批试用申请、生成专属访问密钥（Access Key）并自动发送至客户邮箱，客户凭密钥登录并跨设备访问自己的多仓数据。

---

## 1. 背景与核心目标

当前项目是面向 OPC 2026 比赛的 D03 演示版（12 个写死 SKU、4 列英文库存 CSV、单密码登录、`localStorage` 本地存储）。要真正交给第一批 1–30 店即时零售仓主/店长试跑，必须打通**「申请试用 → 邮件发密钥 → 原生 Excel 零门槛导数 → 3,000–5,000 SKU 流畅算单 → 原格式采购单 `.xlsx` 回导」**全链路。

### 目标（Goals）
1. **一客一密多租户体系与邮件发码**：
   - 登录页支持「访问密钥登录」与「申请试用（填邮箱/店铺/平台）」双标签。
   - 管理员凭 `ADMIN_ACCESS_KEY` 进入 `/admin` 管理后台，查看待审申请、一键批准生成客户专属 Access Key 并通过 SMTP 邮件发送给客户（未配 SMTP 时提供兜底复制文案）；支持停用、恢复、设置有效期。
2. **服务端多租户 + 多仓持久化（1–30 仓）**：
   - 数据按 `tenantId` 物理隔离存放在服务器 `.data/tenants/<tenantId>/`，无需额外安装数据库，支持客户跨电脑/手机登录共享同一套仓库数据。
   - 支持单租户管理 1–30 个仓库/门店，导入表格含 `仓库/门店名称` 列时自动拆仓。
3. **多平台原生 Excel（`.xlsx / .xls / .csv`）智能导入引擎**：
   - 内置 **美团牵牛花 / 银豹 PosPal / 美团闪购商家端 / 自定义映射** 4 套模板，自动识别中文表头 + 可视化列映射确认页。
   - 自动处理真实脏数据：修复 `69` 条码科学计数法、牵牛花优先取 `可用库存`、缺失 `箱规` 尝试从规格正则提取（兜底 `1`）、缺失 `保质期` 按品类推断、销售流水自动过滤 `已退款/已取消` 并按 `日期 + SKU` 聚合与增量去重。
4. **3,000–5,000 SKU 性能与 AI 上下文限流**：
   - 引擎聚合从嵌套过滤重构为 `Map` 预索引（`O(N + M)`）；工作台表格支持搜索、风险/ABC 筛选与分页（每页 50 条）。
   - DeepSeek 预测与多 Agent 归因仅发送 **Top 40 高风险/核心 A 类 SKU + 品类汇总**，确保大仓场景不爆 token、不超时。
5. **采购单原格式 `.xlsx` 回导 + 3 套仿真测试包**：
   - 一键导出 **牵牛花采购单 / 银豹采购单 / 通用供应商发单清单** `.xlsx`。
   - 提供 3 套基于即时零售真实动销规律 + 69 条码的仿真 `.xlsx` 样本一键下载，便于零样本自测与客户演示。

### 非目标（Non-Goals）
- 首批不直接对接美团闪购/牵牛花/饿了么/京东官方 OpenAPI（ISV 等保二级与保证金审批周期长，留待有 5–10 家付费种子客户后再推进）。
- 不引入 MySQL / PostgreSQL / Redis 等外部数据库依赖，保持单机服务器一键部署能力。
- 不做租户内部多员工细粒度权限（一个试用客户共用一把 Access Key，管理员随时可吊销）。

### 底线约束（Anti-Goals）
- **严禁跨租户数据泄漏**：所有租户读写 API 必须从服务端签名 Cookie 解析 `tenantId`，绝不信任前端传入的 `tenantId`。
- **严禁大文件卡死页面或爆内存**：5,000 SKU + 30 天流水必须在浏览器与服务端都能秒级处理。
- **严禁邮件失败阻塞发码**：即使 SMTP 未配置或发送超时，密钥也应落盘并展示给管理员手动复制或重试发送。

---

## 2. 方案对比与选型

| 方案 | 说明 | 权衡与结论 |
| :--- | :--- | :--- |
| **方案 A（纯前端 IndexedDB + `.env` 静态密钥）** | 数据只存客户本地浏览器，密钥写死环境变量 | 无法跨设备同步，且不支持客户在线申请与邮件自动发码 → **不选用** |
| **方案 B（PostgreSQL + 完整账号密码体系 + 后台任务队列）** | 引入重型数据库与注册登录体系 | 运维与部署成本高，首批试用周期拉长 2–3 倍 → **不选用** |
| **方案 C（已选定）：服务端 `.data/` 多租户文件存储 + 管理页邮件发码 + 原生 Excel 导入导出闭环** | 复用现有 Next.js + `.data/` 架构，新增多租户 Access Key、`/admin` 审批发信、SheetJS Excel 适配、分页与 Top-40 AI 限流 | 零外部数据库依赖、单机可直接部署上线、满足跨设备与多客户隔离、交付最快 → **选用** |

---

## 3. 核心架构与数据契约

### 3.1 身份认证、访问密钥与邮件发码

1. **角色与密钥来源**：
   - **管理员（`admin`）**：由环境变量 `ADMIN_ACCESS_KEY` 指定（未设置时默认禁止进入 `/admin` 并在登录页提示）。
   - **试用客户（`tenant`）**：存储在 `.data/access-keys.json`，每条记录包含：
     - `keyId`, `tenantId`, `companyName`, `email`, `platform` (`qianniuhua | pospal | meituan_shangou | other`), `storeCount`, `keyHash`（SHA-256）, `keyPreview`（脱敏如 `XS-8F2A****9C1E`）, `status` (`active | revoked`), `expiresAt`（可选）, `createdAt`, `lastLoginAt`。
   - **兼容演示账号**：继续兼容 `DEMO_ACCESS_PASSWORD`（默认 `1103`），登录后映射为只读/可重置的 `demo` 租户，保留原有 D03 演示体验。

2. **签名 Cookie（Edge Middleware 兼容）**：
   - `opc_demo_auth` Cookie 格式：`v2.<role>.<tenantId>.<keyId>.<exp>.<sig>`，使用 Web Crypto HMAC-SHA256（密钥来自 `AUTH_COOKIE_SECRET || ADMIN_ACCESS_KEY || DEMO_ACCESS_PASSWORD`）。
   - `middleware.ts` 校验签名与过期时间，并将 `x-auth-role` / `x-auth-tenant-id` 注入给内部校验；Node API 路由二次校验 Cookie 签名并核对 `.data/access-keys.json` 中密钥未被 `revoked`（确保管理员停用后立即生效）。

3. **试用申请与邮件发送流程**：
   - `POST /api/trial-requests`（公开接口，带基础频控与邮箱格式校验）：客户在 `/login` 切换到「申请试用」填表提交，写入 `.data/trial-requests.json`（`status: "pending"`）。
   - `/admin` 管理页（仅 `admin` 角色访问）：
     - Tab 1：**试用申请审批**——展示 `pending / approved / rejected` 列表，点击「批准并发送密钥」调用 `POST /api/admin/trial-requests/[id]/approve`。
     - Tab 2：**已发放密钥管理**——支持「手动新建密钥并发送邮件」、一键「停用 / 恢复」、查看最后登录时间与仓库数。
     - Tab 3：**SMTP 邮件状态检查**——展示环境变量配置状态，支持发一封测试邮件给管理员自己。
   - **邮件发送（`nodemailer`）**：读取 `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `APP_PUBLIC_URL`；批准时自动发送包含「专属访问密钥 + 登录地址 + 3 步快速导入指引」的中文邮件；返回 `{ keyPlaintext, emailSent, emailError }`，前端弹窗展示一次明文密钥与邮件发送结果（支持一键复制）。

### 3.2 服务端多租户与多仓存储结构

```text
.data/
├── llm-settings.json                # 现有全局 LLM 与 Webhook 配置
├── access-keys.json                 # 客户访问密钥索引（仅存 keyHash）
├── trial-requests.json              # 试用申请队列
└── tenants/
    └── <tenantId>/
        ├── meta.json                # 仓库列表、自定义列映射方案、最后更新时间
        └── warehouses/
            └── <warehouseId>.json   # 单个仓库的 StoreState（skus / sales / wastes / orders）
```

- **租户数据 API**（均校验已登录且 `tenantId` 来自签名 Cookie）：
  - `GET /api/tenant/warehouses`：获取当前客户所有仓库列表、当前激活仓摘要与已保存的列映射方案。
  - `POST /api/tenant/warehouses`：新建空白仓或导入初始化仓。
  - `GET /api/tenant/warehouses/[warehouseId]`：拉取指定仓库完整数据（或初始化 D03 演示仓）。
  - `PUT /api/tenant/warehouses/[warehouseId]`：保存库存修改、单条流水录入、确认采购单等状态更新（原子写文件：先写 `.tmp` 再 `rename`）。
  - `POST /api/tenant/warehouses/[warehouseId]/import`：接收前端解析并标准化后的商品/库存或销售流水批次，执行服务端去重合并并持久化（若导入含多个 `warehouseName`，可自动创建并分仓落盘）。
  - `DELETE /api/tenant/warehouses/[warehouseId]`：删除指定仓库（至少保留 1 个仓或允许重置）。

### 3.3 多平台原生 Excel（`.xlsx / .xls / .csv`）导入引擎

- **依赖**：引入 `xlsx`（SheetJS），在浏览器端解析 `.xlsx / .xls / .csv`（零文件上传体积焦虑，且支持即时预览前 5 行与交互式列映射）。
- **4 套预设适配器（`src/lib/excelAdapters.ts`）**：
  1. **美团牵牛花（`qianniuhua`）**：识别 `商品编码/系统编码`、`商品条码/69条码`、`仓库名称/店铺名称`、`可用库存`（优先于 `当前库存数量`）、`在途库存`、`箱规/转换系数`、`保质期天数`、`成交时间/下单时间`、`销售数量/销量`、`实收金额/销售额`。
  2. **银豹 PosPal（`pospal`）**：识别 `商品条码/条形码`、`商品名称`、`商品分类`、`销售价/零售价`、`进货价/成本价`、`规格`、`当前库存/实际库存`、`预警库存/最低库存`、`销售时间/交易时间`、`门店名称`。
  3. **美团闪购商家端（`meituan_shangou`）**：识别 `条形码/UPC`、`商家自定义编码`、`SKU ID`、`库存数量`、`当前售价`、`原价/进货价`、`下单时间`、`订单状态`、`购买数量`、`实付金额`。
  4. **自定义映射（`custom`）**：用户下拉框手动指定每列对应字段，并可一键保存到租户 `meta.json` 复用。
- **脏数据清洗与智能兜底**：
  - **69 条码修复**：读取单元格优先取格式化文本；若出现 `6.90123E+12` 科学计数法或 `.0` 后缀自动还原为纯数字字符串。
  - **退款/取消过滤**：若存在 `订单状态` 列，自动剔除包含 `退款 / 取消 / 退货 / 关闭` 的行并在导入报告中展示剔除条数。
  - **缺失字段智能补齐**：
    - 缺 `casePack`：尝试从 `规格` 正则提取（如 `24瓶/箱`、`*12` → `24`/`12`），否则默认 `1`。
    - 缺 `inTransitQty`：默认 `0`。
    - 缺 `shelfLifeDays`：按分类关键词推断（鲜食/烘焙/低温奶 → `3–7` 天，饮料/零食/日百 → `180–365` 天）。
    - 缺 `remainingShelfDays`：默认等于 `shelfLifeDays`（不误报临期），仅当显式导入或手动填写时触发临期红警。
  - **销售流水聚合与增量去重**：导入逐单流水时按 `date (YYYY-MM-DD) + skuCode` 聚合成日维度 `SalesRecord`；再次导入新日期流水时按 `date + skuCode` 覆盖/合并，不重复翻倍。

### 3.4 3,000–5,000 SKU 性能与 AI 限流

- **补货引擎（`src/lib/replenishmentEngine.ts`）**：将原先循环内 `.filter()` 重构为 `Map<skuCode, SalesRecord[]>` 与 `Map<skuCode, WasteRecord[]>` 预索引，5,000 SKU 端到端重算耗时控制在 `< 50ms`。
- **工作台分页与筛选（`src/components/ReplenishWorkbench.tsx`）**：
  - 新增顶部**仓库切换器**（支持 1–30 仓快速切换、新建仓、展示当前仓 SKU 数）。
  - 表格增加**条码/品名/分类实时搜索** + **每页 50 条分页器**，杜绝一次性渲染数千行 DOM。
- **LLM 上下文裁剪（`/api/forecast`, `/api/agents/run`, `/api/copilot`）**：
  - 当仓库 SKU > 40 时，按优先级选取 **Top 40 核心 SKU**（断货红警 → 临期风险 → 建议订货额最高的 A 类 SKU）连同全仓品类汇总统计一起发送给 DeepSeek；其余 SKU 保持确定性银豹公式结果，确保响应时间与 token 消耗稳定。

### 3.5 采购单原格式 `.xlsx` 回导 + 仿真测试包

- **采购单导出（`src/lib/poExporter.ts`）**：
  - 支持 3 种 `.xlsx` 格式选择：
    1. **牵牛花采购单格式**（`SKU编码 / 商品条码 / 商品名称 / 箱规 / 采购箱数 / 采购件数 / 采购单价 / 采购金额 / 备注`）
    2. **银豹采购单格式**（`商品条码 / 商品名称 / 单位 / 采购数量 / 进货价 / 金额 / 备注`）
    3. **供应商发单清单**（简洁中文清单，方便直接发微信/企微给供货商）
- **3 套高保真仿真测试包（`GET /api/samples/[preset]`）**：
  - 动态生成并下载 `.xlsx`（多 Sheet：`商品与库存` + `近14天销售流水`），模拟海口/三亚即时零售前置仓与景区便利店场景（含真实 69 条码格式、台风/周末销量波动、极短保乳品/烘焙、退款单脏数据、多仓列），供零样本自测与试用客户演练。

---

## 4. 关键边界决策与实施约定（已明确）

1. **全局 LLM 配置与租户 Webhook 严格隔离**：
   - `POST /api/settings`（全局 DeepSeek/LLM API Key、Base URL、Model）**仅限 `admin` 角色修改**（同时在 `/admin` 管理页提供配置入口），防止试用客户互相覆盖全局模型与计费密钥。
   - 每个租户自己的企微/飞书 `webhookUrl` 独立存放在 `.data/tenants/<tenantId>/meta.json`，通过 `PUT /api/tenant/settings` 修改，不同客户推送互不干扰。
2. **5,000 SKU 下的 AI 接口载荷与长尾行为**：
   - `/api/forecast`、`/api/agents/run`、`/api/copilot` 支持传入 `warehouseId`：真实 `tenant` 角色由服务端直接读取 `.data/tenants/<tenantId>/warehouses/<warehouseId>.json`，避免浏览器上传 20–30MB JSON；`demo` 角色仍兼容原有 `state` 载荷。
   - 当仓库 SKU > 40 时，仅将 Top 40 高风险/核心 A 类 SKU 送入 LLM 预测与归因；其余长尾 SKU 在对比结果中直接沿用确定性银豹公式（`aiSuggestedCases = suggestedCases`, `deltaCases = 0`），保证总箱数与成本汇总口径一致且响应迅速。
3. **SKU 主键（`skuCode` + `barcode`）、导入合并与新租户初始态**：
   - `SkuItem` 新增可选 `barcode?: string` 字段（保留 69 条码供采购单回导）；导入销售流水时优先按 `skuCode` 匹配，未命中则回退按 `barcode` 匹配；仍未命中的行不静默丢弃也不建残缺空档，而是跳过并在导入结果报告中提示未匹配条码数。
   - 商品/库存表导入默认采用 **Upsert 合并模式**（更新已有 SKU 库存/价格、新增未建档 SKU，保留已有 `sales / wastes / orders`），并在导入弹窗提供可选的「清空并重建当前仓商品档案」开关。
   - 新开通的真实试用租户首次登录进入**空默认仓 + 引导卡片**（支持「上传 Excel」「下载 3 套仿真样本」「一键载入 D03 演示数据」），避免真实老板把演示商品误认为自己的库存。
4. **`demo` 账号并发隔离与多仓上限**：
   - 兼容的 `demo` 账号（`DEMO_ACCESS_PASSWORD`）保持浏览器 `localStorage` 隔离 + 一键重置 D03，避免多人同时体验演示账号时互相覆盖磁盘文件；真实 `tenant` 密钥全部走服务端 `.data/tenants/<tenantId>/` 持久化。
   - 密钥记录中的 `storeCount` 仅作申请规模备注，服务端统一设置单租户最多 **30 个仓库** 的安全上限（契合 1–30 店客群）。
5. **原子写盘与测试要求**：
   - 所有 `.data/` JSON 写入采用「写 `.tmp` 临时文件 + `fs.renameSync`」原子替换，防止并发写坏文件。
   - 现有 `npm test` 单元测试保持 100% 通过，并为新增的 Excel 适配器、脏数据清洗、多租户鉴权、邮件发码与采购单导出补齐单元测试。
   - 在「导入数据」弹窗中保留「平台连接器」说明区，展示当前已就绪的 3 套 Excel 模板以及后续可升级的「银豹 OpenAPI V3 自动同步（联系开通）」入口。
