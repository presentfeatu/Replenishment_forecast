import { SCENARIOS } from "../data/d03Seed.ts";
import type {
  AbcClass,
  CopilotOverride,
  ReplenishmentResult,
  RiskLevel,
  SalesRecord,
  ScenarioKey,
  SkuItem,
  StoreState,
} from "../types/inventory.ts";

export interface EngineOptions {
  scenario: ScenarioKey;
  horizonDays: number; // 1 | 2 | 3
  overrides?: CopilotOverride[];
}

export interface EngineSummary {
  scenarioKey: ScenarioKey;
  scenarioLabel: string;
  factor: number;
  horizonDays: number;
  activeOverrideCount: number;
  totalSkus: number;
  orderSkuCount: number;
  totalCases: number;
  totalUnits: number;
  totalOrderCost: number;
  totalEstimatedProfit: number;
  stockoutCriticalCount: number;
  expiryRiskCount: number;
  inTransitBlockedCount: number;
  inTransitSavedCost: number;
  abcCounts: Record<AbcClass, number>;
  results: ReplenishmentResult[];
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function clampMultiplier(raw: number): number {
  if (!Number.isFinite(raw)) return 1.0;
  return Math.min(3.0, Math.max(0.2, round2(raw)));
}

function isExtremeWeatherOrEvent(weather: string): boolean {
  return /暴雨|台风|极端|展会|停电/.test(weather);
}

function isWeekday(weekday: string): boolean {
  return /周一|周二|周三|周四|周五/.test(weekday);
}

/**
 * 从历史销售流水表实时聚合 SKU 基准日均销量：
 * - 极短保（<=3天）：按银豹官方规则取最近 3 条常规工作日流水均值（过滤暴雨/展会异常日）
 * - 常规品：优先取最近 7 条常规天气流水均值；若无则回退到全量流水均值；若完全无流水则安全保底 1 件/天
 */
function deriveDailyDemandFromSkuSales(
  sku: SkuItem,
  rawSkuSales: SalesRecord[]
): { baseDaily: number; sampleCount: number; basisLabel: string } {
  const skuSales = rawSkuSales
    .filter((s) => Number.isFinite(s.qty) && s.qty >= 0)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (skuSales.length === 0) {
    return { baseDaily: 1, sampleCount: 0, basisLabel: "无流水保底" };
  }

  if (sku.isShortShelfLife) {
    const regularWeekdays = skuSales.filter(
      (s) => isWeekday(s.weekday) && !isExtremeWeatherOrEvent(s.weather)
    );
    const pool = (regularWeekdays.length > 0 ? regularWeekdays : skuSales).slice(0, 3);
    const avg = pool.reduce((acc, s) => acc + s.qty, 0) / pool.length;
    return {
      baseDaily: Math.max(1, round1(avg)),
      sampleCount: pool.length,
      basisLabel: `近${pool.length}日工作日流水均值`,
    };
  }

  const regularSales = skuSales.filter((s) => !isExtremeWeatherOrEvent(s.weather));
  const pool = (regularSales.length > 0 ? regularSales : skuSales).slice(0, 7);
  const avg = pool.reduce((acc, s) => acc + s.qty, 0) / pool.length;
  return {
    baseDaily: Math.max(1, round1(avg)),
    sampleCount: pool.length,
    basisLabel: `近${pool.length}日有效流水均值`,
  };
}

function resolveOverrideForSku(
  sku: SkuItem,
  overrides: CopilotOverride[]
): { multiplier: number; reason?: string } {
  if (!overrides || overrides.length === 0) {
    return { multiplier: 1.0 };
  }
  const skuMatch = overrides.find(
    (o) => o.targetType === "sku" && o.targetKey.toUpperCase() === sku.skuCode.toUpperCase()
  );
  if (skuMatch) {
    return {
      multiplier: clampMultiplier(skuMatch.multiplier),
      reason: skuMatch.reason,
    };
  }
  const catMatch = overrides.find(
    (o) => o.targetType === "category" && o.targetKey === sku.category
  );
  if (catMatch) {
    return {
      multiplier: clampMultiplier(catMatch.multiplier),
      reason: catMatch.reason,
    };
  }
  return { multiplier: 1.0 };
}

/**
 * 严格遵循 D03 银豹零售推荐补货公式与风控参数：
 * 1. 100% 由销售流水实时聚合基准日均（彻底无静态常量）
 * 2. ABC 动销分类：按流水聚合日销售额占比累计（<=72% A类，72%-92% B类，>92% C类）
 * 3. 极短保鲜食（<=3天）：日销量 = 近3日工作日流水均值 × 1.05 × 情景系数 × 副驾驶系数；安全库存 = 0.3天销量，强制1天滚动订货
 * 4. 建议补货量 = 预计未来需求量 + 安全库存 - 当前在架库存 - 在途数量
 * 5. 最终下单箱数 = CEILING(建议补货量 / 最小装箱数, 1)
 */
export function runReplenishmentEngine(
  state: StoreState,
  options: EngineOptions
): EngineSummary {
  const scenario = SCENARIOS[options.scenario] ?? SCENARIOS.normal_weekday;
  const horizonDays = Math.min(3, Math.max(1, Math.round(options.horizonDays)));
  const overrides = options.overrides ?? [];

  // Step 1: 预索引销售流水 Map (O(N+M))，支持 5,000+ SKU 毫秒级计算
  const salesBySku = new Map<string, SalesRecord[]>();
  for (const s of state.sales) {
    const bucket = salesBySku.get(s.skuCode);
    if (bucket) {
      bucket.push(s);
    } else {
      salesBySku.set(s.skuCode, [s]);
    }
  }

  const derivedMap = new Map<
    string,
    { baseDaily: number; sampleCount: number; basisLabel: string }
  >();
  for (const sku of state.skus) {
    derivedMap.set(
      sku.skuCode,
      deriveDailyDemandFromSkuSales(sku, salesBySku.get(sku.skuCode) ?? [])
    );
  }

  // Step 2: 基于流水聚合日销售额执行动态 ABC 动销分类
  const skuRevenues = state.skus.map((sku) => {
    const derived = derivedMap.get(sku.skuCode)!;
    return {
      skuCode: sku.skuCode,
      dailyRev: derived.baseDaily * sku.price,
    };
  });
  const totalDailyRev = skuRevenues.reduce((acc, item) => acc + item.dailyRev, 0) || 1;
  const sortedByRev = [...skuRevenues].sort((a, b) => b.dailyRev - a.dailyRev);

  const abcMap = new Map<string, { abc: AbcClass; share: number }>();
  let cumulative = 0;
  for (const item of sortedByRev) {
    const share = item.dailyRev / totalDailyRev;
    let abc: AbcClass = "C";
    if (cumulative < 0.72) {
      abc = "A";
    } else if (cumulative < 0.92) {
      abc = "B";
    }
    cumulative += share;
    abcMap.set(item.skuCode, { abc, share: round1(share * 100) });
  }

  // 统计近30天各 SKU 报损情况
  const wasteMap = new Map<string, { count: number; loss: number }>();
  for (const w of state.wastes) {
    const prev = wasteMap.get(w.skuCode) ?? { count: 0, loss: 0 };
    wasteMap.set(w.skuCode, {
      count: prev.count + w.qty,
      loss: round2(prev.loss + w.lossAmount),
    });
  }

  const results: ReplenishmentResult[] = state.skus.map((sku: SkuItem) => {
    const derived = derivedMap.get(sku.skuCode)!;
    const abcInfo = abcMap.get(sku.skuCode) ?? { abc: "C" as AbcClass, share: 0 };
    const wasteInfo = wasteMap.get(sku.skuCode) ?? { count: 0, loss: 0 };
    const overrideInfo = resolveOverrideForSku(sku, overrides);

    const shortShelfMultiplier = sku.isShortShelfLife ? 1.05 : 1.0;
    const predictedDailyDemand = Math.max(
      1,
      round1(
        derived.baseDaily *
          shortShelfMultiplier *
          scenario.factor *
          overrideInfo.multiplier
      )
    );

    // 极短保鲜食（<=3天）强制 1 天滚动补货
    const effectiveHorizon = sku.isShortShelfLife ? 1 : horizonDays;
    const predictedHorizonDemand = Math.ceil(predictedDailyDemand * effectiveHorizon);

    const effectiveSafetyStock = sku.isShortShelfLife
      ? Math.max(2, Math.ceil(predictedDailyDemand * 0.3))
      : sku.safetyStockBase;

    const rawGapWithoutInTransit =
      predictedHorizonDemand + effectiveSafetyStock - sku.onHandQty;

    const netGap = rawGapWithoutInTransit - sku.inTransitQty;

    const suggestedCases = netGap > 0 ? Math.ceil(netGap / sku.casePack) : 0;
    const suggestedUnits = suggestedCases * sku.casePack;
    const estimatedOrderCost = round2(suggestedUnits * sku.cost);
    const estimatedGrossProfit = round2(suggestedUnits * (sku.price - sku.cost));

    const casesWithoutInTransit =
      rawGapWithoutInTransit > 0
        ? Math.ceil(rawGapWithoutInTransit / sku.casePack)
        : 0;
    const inTransitSavedCases = Math.max(0, casesWithoutInTransit - suggestedCases);
    const inTransitBlocked = sku.inTransitQty > 0 && inTransitSavedCases > 0;
    const inTransitSavedCost = round2(inTransitSavedCases * sku.casePack * sku.cost);

    const daysOfSupplyOnHand = round1(sku.onHandQty / predictedDailyDemand);
    const daysOfSupplyTotal = round1(
      (sku.onHandQty + sku.inTransitQty) / predictedDailyDemand
    );

    const isStockoutHighRisk =
      (sku.inTransitQty === 0 && sku.onHandQty < effectiveSafetyStock * 0.6) ||
      (sku.isShortShelfLife ? daysOfSupplyTotal < 0.8 : daysOfSupplyTotal < 1.5);

    const isExpiryOrOverstockRisk =
      (sku.remainingShelfDays <= 3 &&
        sku.onHandQty >= 6 &&
        daysOfSupplyOnHand >= sku.remainingShelfDays * 0.55) ||
      (!sku.isShortShelfLife &&
        sku.shelfLifeDays <= 30 &&
        sku.onHandQty > effectiveSafetyStock * 2 &&
        sku.remainingShelfDays <= 5);

    const riskBadges: string[] = [];
    let riskLevel: RiskLevel = "healthy";

    if (isStockoutHighRisk) {
      riskLevel = daysOfSupplyOnHand < 0.5 ? "stockout_critical" : "stockout_warning";
      riskBadges.push(
        daysOfSupplyOnHand < 0.5
          ? `高危断货（仅剩约 ${Math.max(1, Math.round(daysOfSupplyOnHand * 14))} 小时销量）`
          : `3天内断货预警（可售 ${daysOfSupplyTotal} 天）`
      );
    }
    if (inTransitBlocked) {
      if (riskLevel === "healthy") riskLevel = "in_transit_protected";
      riskBadges.push(`在途拦截（扣减 ${sku.inTransitQty} 件，防误订 ${inTransitSavedCases} 箱）`);
    }
    if (isExpiryOrOverstockRisk) {
      if (riskLevel === "healthy") riskLevel = "expiry_risk";
      riskBadges.push(`临期积压预警（剩 ${sku.remainingShelfDays} 天保质期）`);
    }
    if (overrideInfo.multiplier !== 1.0) {
      riskBadges.push(`副驾驶调参 ${overrideInfo.multiplier}×`);
    }
    if (wasteInfo.count > 0) {
      riskBadges.push(`近30天报损 ${wasteInfo.count} 件`);
    }
    if (riskBadges.length === 0) {
      riskBadges.push("库存健康");
    }

    const overrideText =
      overrideInfo.multiplier !== 1.0 ? ` × ${overrideInfo.multiplier}(副驾驶)` : "";
    const shortText = sku.isShortShelfLife ? " × 1.05(极短保)" : "";
    const formulaTrace = `[${derived.basisLabel} ${derived.baseDaily}${shortText} × ${scenario.factor}(情景)${overrideText} = ${predictedDailyDemand}/天] ⇒ ${predictedHorizonDemand}(${effectiveHorizon}天预测) + ${effectiveSafetyStock}(安全) - ${sku.onHandQty}(在架) - ${sku.inTransitQty}(在途) = ${netGap} → ${
      netGap > 0
        ? `CEILING(${netGap}/${sku.casePack}) = ${suggestedCases}箱 (${suggestedUnits}件)`
        : "≤0 无需补货"
    }`;

    let ruleReason = "";
    if (inTransitBlocked && suggestedCases === 0) {
      ruleReason = `当前在架虽仅 ${sku.onHandQty} 件，但已有 ${sku.inTransitQty} 件在途（${sku.etaText}），按银豹公式扣减在途后无需补货，成功拦截 ${inTransitSavedCases} 箱重复压仓。`;
    } else if (isStockoutHighRisk && suggestedCases > 0) {
      ruleReason = `${sku.isShortShelfLife ? "极短保高频品" : "核心动销品"}在架仅 ${sku.onHandQty} 件且无在途缓冲，预计 ${daysOfSupplyOnHand} 天内售罄；建议立即下单 ${suggestedCases} 箱（${suggestedUnits}件）。`;
    } else if (isExpiryOrOverstockRisk) {
      ruleReason = `当前在架 ${sku.onHandQty} 件充盈，批次仅剩 ${sku.remainingShelfDays} 天保质期，禁止继续补货并建议立即启动临期折扣/组合出清。`;
    } else if (suggestedCases > 0) {
      ruleReason = `由${derived.basisLabel}（${derived.baseDaily}件/天）结合「${scenario.shortLabel}」推算净缺口 ${netGap} 件，按箱规 ${sku.casePack} 向上取整补货 ${suggestedCases} 箱。`;
    } else {
      ruleReason = `当前库存可覆盖 ${daysOfSupplyTotal} 天需求，库存健康无需补货。`;
    }

    return {
      skuCode: sku.skuCode,
      barcode: sku.barcode,
      name: sku.name,
      category: sku.category,
      abcClass: abcInfo.abc,
      abcRevenueShare: abcInfo.share,
      shelfLifeDays: sku.shelfLifeDays,
      isShortShelfLife: sku.isShortShelfLife,
      casePack: sku.casePack,
      price: sku.price,
      cost: sku.cost,
      onHandQty: sku.onHandQty,
      inTransitQty: sku.inTransitQty,
      etaText: sku.etaText,
      remainingShelfDays: sku.remainingShelfDays,
      derivedBaseDailyDemand: derived.baseDaily,
      salesSampleCount: derived.sampleCount,
      appliedOverrideMultiplier: overrideInfo.multiplier,
      appliedOverrideReason: overrideInfo.reason,
      predictedDailyDemand,
      horizonDays: effectiveHorizon,
      predictedHorizonDemand,
      effectiveSafetyStock,
      rawGapWithoutInTransit,
      netGap,
      suggestedCases,
      suggestedUnits,
      estimatedOrderCost,
      estimatedGrossProfit,
      daysOfSupplyOnHand,
      daysOfSupplyTotal,
      inTransitBlocked,
      inTransitSavedCases,
      inTransitSavedCost,
      isStockoutHighRisk,
      isExpiryOrOverstockRisk,
      wasteCount30d: wasteInfo.count,
      wasteLoss30d: wasteInfo.loss,
      riskLevel,
      riskBadges,
      formulaTrace,
      ruleReason,
    };
  });

  const priorityWeight: Record<RiskLevel, number> = {
    stockout_critical: 5,
    stockout_warning: 4,
    expiry_risk: 3,
    in_transit_protected: 2,
    healthy: 1,
  };

  results.sort((a, b) => {
    const diff = priorityWeight[b.riskLevel] - priorityWeight[a.riskLevel];
    if (diff !== 0) return diff;
    return b.suggestedCases - a.suggestedCases;
  });

  const abcCounts: Record<AbcClass, number> = { A: 0, B: 0, C: 0 };
  for (const r of results) {
    abcCounts[r.abcClass] += 1;
  }

  return {
    scenarioKey: scenario.key,
    scenarioLabel: scenario.label,
    factor: scenario.factor,
    horizonDays,
    activeOverrideCount: overrides.length,
    totalSkus: results.length,
    orderSkuCount: results.filter((r) => r.suggestedCases > 0).length,
    totalCases: results.reduce((acc, r) => acc + r.suggestedCases, 0),
    totalUnits: results.reduce((acc, r) => acc + r.suggestedUnits, 0),
    totalOrderCost: round2(results.reduce((acc, r) => acc + r.estimatedOrderCost, 0)),
    totalEstimatedProfit: round2(
      results.reduce((acc, r) => acc + r.estimatedGrossProfit, 0)
    ),
    stockoutCriticalCount: results.filter((r) => r.isStockoutHighRisk).length,
    expiryRiskCount: results.filter((r) => r.isExpiryOrOverstockRisk).length,
    inTransitBlockedCount: results.filter((r) => r.inTransitBlocked).length,
    inTransitSavedCost: round2(
      results.reduce((acc, r) => acc + r.inTransitSavedCost, 0)
    ),
    abcCounts,
    results,
  };
}
