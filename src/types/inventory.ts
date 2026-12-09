export type AbcClass = "A" | "B" | "C";

export type ScenarioKey =
  | "normal_weekday"
  | "sunny_weekend"
  | "storm_weekday"
  | "park_expo";

export interface ScenarioConfig {
  key: ScenarioKey;
  label: string;
  shortLabel: string;
  factor: number;
  weatherText: string;
  description: string;
}

export interface CopilotOverride {
  targetType: "category" | "sku";
  targetKey: string;
  multiplier: number; // 强制钳制在 [0.2, 3.0]
  reason: string;
}

export interface CopilotProposal {
  mode: "deepseek_live" | "rule_fallback";
  modelUsed: string;
  instruction: string;
  interpretation: string;
  recommendedScenario?: ScenarioKey;
  overrides: CopilotOverride[];
  actionNote: string;
  warningMessage?: string;
}

export type PlatformPresetKey =
  | "qianniuhua"
  | "pospal"
  | "meituan_shangou"
  | "custom";

export interface CustomColumnMapping {
  preset: PlatformPresetKey;
  dataKind: "catalog_stock" | "sales";
  mapping: Record<string, string>;
  updatedAt: string;
}

export interface WarehouseMeta {
  id: string;
  name: string;
  cityKey: string;
  platformPreset: PlatformPresetKey;
  skuCount: number;
  updatedAt: string;
}

export interface TenantMeta {
  tenantId: string;
  warehouses: WarehouseMeta[];
  webhookUrl: string;
  customMappings: Record<string, CustomColumnMapping>;
  updatedAt: string;
}

export interface SkuItem {
  skuCode: string;
  barcode?: string; // 69 商品条码（用于采购单回导与销售流水匹配回退）
  name: string;
  category: string;
  officialAbcHint: string;
  shelfLifeDays: number;
  casePack: number; // 最小装箱数（箱规）
  price: number; // 售价(元)
  cost: number; // 进货成本(元)
  isShortShelfLife: boolean; // 保质期 <= 3天（极短保鲜食/即食）
  // 实时库存与在途台账
  onHandQty: number; // 当前在架库存
  inTransitQty: number; // 在途采购数量
  etaText: string; // 预计到货时间
  safetyStockBase: number; // 表3官方安全库存下限
  remainingShelfDays: number; // 当前批次预计剩余保质期(天)，用于临期识别
  inOfficialStockTable: boolean; // 是否在D03表3核心台账中
}

export interface SalesRecord {
  id: string;
  date: string;
  weekday: string;
  weather: string;
  skuCode: string;
  skuName: string;
  qty: number;
  revenue: number;
  isOfficialSample?: boolean;
}

export interface WasteRecord {
  id: string;
  date: string;
  skuCode: string;
  skuName: string;
  qty: number;
  reason: string;
  lossAmount: number;
}

export type RiskLevel =
  | "stockout_critical"
  | "stockout_warning"
  | "expiry_risk"
  | "in_transit_protected"
  | "healthy";

export interface ReplenishmentResult {
  skuCode: string;
  barcode?: string;
  name: string;
  category: string;
  abcClass: AbcClass;
  abcRevenueShare: number;
  shelfLifeDays: number;
  isShortShelfLife: boolean;
  casePack: number;
  price: number;
  cost: number;
  onHandQty: number;
  inTransitQty: number;
  etaText: string;
  remainingShelfDays: number;

  // 流水真驱动聚合结果与副驾驶系数
  derivedBaseDailyDemand: number; // 从销售流水实时聚合得出的基准日均
  salesSampleCount: number; // 参与本次聚合的有效流水条数
  appliedOverrideMultiplier: number; // 副驾驶已采纳系数（默认 1.0）
  appliedOverrideReason?: string;

  // 预测与银豹公式拆解
  predictedDailyDemand: number;
  horizonDays: number;
  predictedHorizonDemand: number;
  effectiveSafetyStock: number;
  rawGapWithoutInTransit: number;
  netGap: number; // 预计需求 + 安全库存 - 在架 - 在途
  suggestedCases: number;
  suggestedUnits: number;
  estimatedOrderCost: number;
  estimatedGrossProfit: number;

  // 风险与埋点识别
  daysOfSupplyOnHand: number;
  daysOfSupplyTotal: number;
  inTransitBlocked: boolean;
  inTransitSavedCases: number;
  inTransitSavedCost: number;
  isStockoutHighRisk: boolean;
  isExpiryOrOverstockRisk: boolean;
  wasteCount30d: number;
  wasteLoss30d: number;
  riskLevel: RiskLevel;
  riskBadges: string[];
  formulaTrace: string;
  ruleReason: string;
}

export interface PurchaseOrderLine {
  skuCode: string;
  barcode?: string;
  name: string;
  casePack: number;
  cases: number;
  units: number;
  unitCost: number;
  lineCost: number;
  reason: string;
}

export interface PurchaseOrder {
  orderId: string;
  createdAt: string;
  scenarioLabel: string;
  horizonDays: number;
  totalCases: number;
  totalUnits: number;
  totalCost: number;
  status: "confirmed";
  lines: PurchaseOrderLine[];
}

export interface StoreState {
  storeName: string;
  dataNotice: string;
  skus: SkuItem[];
  sales: SalesRecord[];
  wastes: WasteRecord[];
  orders: PurchaseOrder[];
  lastUpdatedAt: string;
}

export interface AgentStepOutput {
  stepId: string;
  agentName: string;
  role: string;
  status: "completed" | "fallback";
  durationMs: number;
  summary: string;
  highlights: string[];
}

export interface AiClearanceAction {
  skuCode: string;
  skuName: string;
  urgency: "高" | "中";
  issue: string;
  discountPlan: string;
  bundleSuggestion: string;
  expectedRecovery: string;
}

export interface AiReplenishInsight {
  skuCode: string;
  reason: string;
  riskTip: string;
}

export interface MultiAgentWorkflowResult {
  mode: "deepseek_live" | "deterministic_fallback";
  modelUsed: string;
  generatedAt: string;
  warningMessage?: string;
  steps: AgentStepOutput[];
  executiveSummary: string;
  skuInsights: Record<string, AiReplenishInsight>;
  clearanceActions: AiClearanceAction[];
  wecomBriefing: {
    title: string;
    markdown: string;
  };
}

export interface DailyWeatherForecast {
  date: string;
  weekday: string;
  isWeekend: boolean;
  weatherCode: number;
  condition: string;
  tempMax: number;
  tempMin: number;
  precipitationMm: number;
  precipProb: number;
}

export interface RealWeatherData {
  city: string;
  cityKey: string;
  latitude: number;
  longitude: number;
  fetchedAt: string;
  source: "open_meteo_live" | "local_fallback";
  currentTemp: number;
  currentHumidity: number;
  currentCondition: string;
  todayDate: string;
  todayWeekday: string;
  isTodayWeekend: boolean;
  mappedScenario: ScenarioKey;
  daily: DailyWeatherForecast[];
}

export interface SkuAiForecast {
  skuCode: string;
  formulaDailyDemand: number;
  formulaCases: number;
  aiPredictedDailyDemand: number;
  aiSuggestedCases: number;
  aiSuggestedUnits: number;
  aiOrderCost: number;
  deltaDaily: number;
  deltaCases: number; // aiSuggestedCases - formulaCases
  confidence: "高" | "中" | "低";
  reasoning: string;
}

export interface AiForecastComparisonResult {
  mode: "llm_live" | "weather_model_fallback";
  modelUsed: string;
  generatedAt: string;
  warningMessage?: string;
  weatherSummary: string;
  overallRationale: string;
  formulaTotalCases: number;
  formulaTotalCost: number;
  aiTotalCases: number;
  aiTotalCost: number;
  deltaCases: number;
  deltaCost: number;
  increasedSkuCount: number;
  decreasedSkuCount: number;
  bySku: Record<string, SkuAiForecast>;
}
