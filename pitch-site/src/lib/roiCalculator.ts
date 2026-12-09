import { SITE_CONFIG } from '../config/siteConfig.ts';

export interface RoiInput {
  storeCount: number;
  dailyRevenue: number;
  dailyWaste: number;
  wasteReductionRate: number;
}

export interface RoiResult {
  tierName: string;
  monthlyFeePerStore: number;
  annualSaasCost: number;
  annualWasteSavedPerStore: number;
  annualStockoutProfitPerStore: number;
  annualNetProfitTotal: number;
  annualManagerHoursSaved: number;
  paybackDays: number | null;
  roiMultiple: number;
}

export function calculateRoi(input: RoiInput): RoiResult {
  const stores = Math.max(1, Math.round(input.storeCount));
  const dailyRevenue = Math.max(0, input.dailyRevenue);
  const dailyWaste = Math.max(0, input.dailyWaste);
  const reductionRate = Math.min(1, Math.max(0, input.wasteReductionRate));

  const isChain = stores >= SITE_CONFIG.pricing.chainThreshold;
  const monthlyFeePerStore = isChain
    ? SITE_CONFIG.pricing.chainStoreMonthly
    : SITE_CONFIG.pricing.singleStoreMonthly;
  const tierName = isChain ? '区域连锁专业版' : '单店标准 SaaS 版';

  const annualSaasCost = stores * monthlyFeePerStore * 12;

  // 过期报损减少直接 100% 转化为门店净利挽回
  const annualWasteSavedPerStore = Math.round(dailyWaste * reductionRate * 365);

  // 防断货挽回的营收严格乘以便利店综合毛利率（28%）折算为净利贡献
  const annualStockoutProfitPerStore = Math.round(
    dailyRevenue *
      SITE_CONFIG.roiDefaults.stockoutRecoveryRate *
      SITE_CONFIG.roiDefaults.grossMarginRate *
      365,
  );

  const annualNetProfitTotal =
    (annualWasteSavedPerStore + annualStockoutProfitPerStore) * stores;

  const annualManagerHoursSaved = Math.round(
    stores * SITE_CONFIG.roiDefaults.managerHoursSavedPerDay * 365,
  );

  const paybackDays =
    annualNetProfitTotal > 0
      ? Math.max(1, Math.round((annualSaasCost / annualNetProfitTotal) * 365))
      : null;

  const roiMultiple =
    annualSaasCost > 0 && annualNetProfitTotal > 0
      ? Number((annualNetProfitTotal / annualSaasCost).toFixed(1))
      : 0;

  return {
    tierName,
    monthlyFeePerStore,
    annualSaasCost,
    annualWasteSavedPerStore,
    annualStockoutProfitPerStore,
    annualNetProfitTotal,
    annualManagerHoursSaved,
    paybackDays,
    roiMultiple,
  };
}
