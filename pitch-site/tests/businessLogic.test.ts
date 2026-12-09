import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRoi } from '../src/lib/roiCalculator.ts';
import { formatLeadSummary, buildMailtoUrl } from '../src/lib/leadFormatter.ts';
import {
  applyRoleSwitch,
  applyPrefillRequest,
  DEMAND_INTENTS,
  INVESTOR_INTENTS,
} from '../src/lib/contactState.ts';

test('calculateRoi computes single-store net profit using gross margin on recovered revenue', () => {
  const result = calculateRoi({
    storeCount: 1,
    dailyRevenue: 8000,
    dailyWaste: 180,
    wasteReductionRate: 0.25,
  });

  // 180 * 0.25 * 365 = 16425
  assert.equal(result.annualWasteSavedPerStore, 16425);
  // 8000 * 0.015 * 0.28 * 365 = 12264 (strictly gross margin, not top-line revenue)
  assert.equal(result.annualStockoutProfitPerStore, 12264);
  assert.equal(result.annualNetProfitTotal, 16425 + 12264);
  assert.equal(result.monthlyFeePerStore, 299);
  assert.equal(result.tierName, '单店标准 SaaS 版');
  assert.equal(result.annualSaasCost, 299 * 12);
  assert.ok(result.paybackDays !== null && result.paybackDays > 0 && result.paybackDays < 60);
  assert.ok(result.roiMultiple > 5);
});

test('calculateRoi switches to regional chain pricing at 10+ stores', () => {
  const result = calculateRoi({
    storeCount: 20,
    dailyRevenue: 8000,
    dailyWaste: 180,
    wasteReductionRate: 0.25,
  });

  assert.equal(result.monthlyFeePerStore, 499);
  assert.equal(result.tierName, '区域连锁专业版');
  assert.equal(result.annualSaasCost, 20 * 499 * 12);
  assert.equal(result.annualNetProfitTotal, (16425 + 12264) * 20);
});

test('calculateRoi handles zero revenue and zero waste without NaN or Infinity', () => {
  const result = calculateRoi({
    storeCount: 1,
    dailyRevenue: 0,
    dailyWaste: 0,
    wasteReductionRate: 0.25,
  });

  assert.equal(result.annualWasteSavedPerStore, 0);
  assert.equal(result.annualStockoutProfitPerStore, 0);
  assert.equal(result.annualNetProfitTotal, 0);
  assert.equal(result.paybackDays, null);
  assert.equal(result.roiMultiple, 0);
  assert.equal(Number.isNaN(result.roiMultiple), false);
});

test('formatLeadSummary and buildMailtoUrl handle missing optional fields and Chinese characters safely', () => {
  const summary = formatLeadSummary({
    role: 'demand',
    name: '张总',
    organization: '星辰便利连锁',
    scaleOrStage: '20 家门店',
    intent: '申请 4 周免费影子试点',
    contact: 'wx_zhang_123',
  });

  assert.ok(summary.includes('张总'));
  assert.ok(summary.includes('星辰便利连锁'));
  assert.ok(summary.includes('申请 4 周免费影子试点'));
  assert.equal(summary.includes('undefined'), false);

  const mailto = buildMailtoUrl('founder@freshcast.cn', {
    role: 'investor',
    name: '李明',
    organization: '启明消费基金',
    scaleOrStage: '天使/种子轮',
    intent: '获取完整 BP 与实机演示',
    contact: 'li@fund.example',
    notes: '重点关注单店 UE\n以及银豹渠道进展',
  });

  assert.ok(mailto.startsWith('mailto:founder@freshcast.cn?subject='));
  assert.ok(mailto.includes('&body='));
  assert.equal(mailto.includes('undefined'), false);
});

test('applyPrefillRequest preserves ROI store scale when switching from investor to demand', () => {
  const next = applyPrefillRequest(
    {
      role: 'investor',
      scaleOrStage: '种子轮 / 早期天使',
      intent: INVESTOR_INTENTS[0],
    },
    {
      id: 1,
      role: 'demand',
      scaleOrStage: '20 家门店',
      intent: DEMAND_INTENTS[0],
    },
  );

  assert.equal(next.role, 'demand');
  assert.equal(next.scaleOrStage, '20 家门店');
  assert.equal(next.intent, DEMAND_INTENTS[0]);
});

test('applyRoleSwitch resets cross-role intent and scale without leaking stale demand intent', () => {
  const next = applyRoleSwitch(
    {
      role: 'demand',
      scaleOrStage: '20 家门店',
      intent: DEMAND_INTENTS[0],
    },
    'investor',
  );

  assert.equal(next.role, 'investor');
  assert.equal(next.scaleOrStage, '种子轮 / 早期天使');
  assert.equal(next.intent, INVESTOR_INTENTS[0]);
});
