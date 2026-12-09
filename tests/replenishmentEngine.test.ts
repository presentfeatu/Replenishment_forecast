import test from "node:test";
import assert from "node:assert/strict";
import { createD03InitialState } from "../src/data/d03Seed.ts";
import { runReplenishmentEngine } from "../src/lib/replenishmentEngine.ts";

test("D03 埋点：SKU-1001 农夫山泉在途 48 件触发防重复下单拦截且保留 10 条官方流水", () => {
  const state = createD03InitialState();
  const officialSales = state.sales.filter((s) => s.isOfficialSample);
  assert.equal(officialSales.length, 10, "应完整保留 10 条 D03 官方流水样本");

  const summary = runReplenishmentEngine(state, {
    scenario: "sunny_weekend",
    horizonDays: 1,
  });
  const water = summary.results.find((r) => r.skuCode === "SKU-1001");
  assert.ok(water, "应存在 SKU-1001");
  assert.equal(water.inTransitBlocked, true, "SKU-1001 在途 48 件应触发在途拦截");
  assert.ok(water.inTransitSavedCases >= 1, "应拦截至少 1 箱重复下单");
  assert.ok(water.derivedBaseDailyDemand > 0, "应由流水推导出正数日均销量");
});

test("流水真驱动：新增高销量工作日流水后预测日销量与建议下单箱数立即联动上升", () => {
  const state = createD03InitialState();
  const before = runReplenishmentEngine(state, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const beforeSandwich = before.results.find((r) => r.skuCode === "SKU-2002")!;

  const updatedState = {
    ...state,
    sales: [
      ...state.sales,
      {
        id: "T-NEW-001",
        date: "2026-12-04",
        weekday: "周五",
        weather: "多云 24℃",
        skuCode: "SKU-2002",
        skuName: "奥尔良烤鸡腿三明治",
        qty: 60,
        revenue: 594,
        isOfficialSample: false,
      },
    ],
  };

  const after = runReplenishmentEngine(updatedState, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const afterSandwich = after.results.find((r) => r.skuCode === "SKU-2002")!;

  assert.ok(
    afterSandwich.derivedBaseDailyDemand > beforeSandwich.derivedBaseDailyDemand,
    "新增高销量流水后，聚合基准日均必须上升"
  );
  assert.ok(
    afterSandwich.predictedDailyDemand > beforeSandwich.predictedDailyDemand,
    "预测日销量必须随新流水同步上升"
  );
  assert.ok(
    afterSandwich.suggestedCases > beforeSandwich.suggestedCases,
    "建议下单箱数必须同步上升"
  );
  assert.match(afterSandwich.formulaTrace, /流水均值/);
});

test("极短保过滤极端天气：暴雨异常日流水不会拉低极短保常规工作日均值", () => {
  const state = createD03InitialState();
  const base = runReplenishmentEngine(state, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const baseOnigiri = base.results.find((r) => r.skuCode === "SKU-2001")!;

  const withStorm = {
    ...state,
    sales: [
      ...state.sales,
      {
        id: "T-STORM-TEST",
        date: "2026-12-04",
        weekday: "周五",
        weather: "暴雨 20℃",
        skuCode: "SKU-2001",
        skuName: "照烧脆骨丸大口饭团",
        qty: 2,
        revenue: 17.6,
        isOfficialSample: false,
      },
    ],
  };

  const after = runReplenishmentEngine(withStorm, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const afterOnigiri = after.results.find((r) => r.skuCode === "SKU-2001")!;

  assert.equal(
    afterOnigiri.derivedBaseDailyDemand,
    baseOnigiri.derivedBaseDailyDemand,
    "暴雨异常流水不应污染极短保常规工作日基准均值"
  );
});

test("副驾驶系数安全钳制：[0.2, 3.0] 越界自动钳制且 SKU 优先于品类", () => {
  const state = createD03InitialState();
  const base = runReplenishmentEngine(state, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const baseCoffee = base.results.find((r) => r.skuCode === "SKU-5001")!;
  const baseWater = base.results.find((r) => r.skuCode === "SKU-1001")!;

  const overridden = runReplenishmentEngine(state, {
    scenario: "normal_weekday",
    horizonDays: 1,
    overrides: [
      {
        targetType: "category",
        targetKey: "常温软饮",
        multiplier: 0.01, // 越下界，应钳制为 0.2
        reason: "测试下界钳制",
      },
      {
        targetType: "sku",
        targetKey: "SKU-5001",
        multiplier: 9.9, // 越上界，应钳制为 3.0
        reason: "测试上界钳制",
      },
    ],
  });

  const coffee = overridden.results.find((r) => r.skuCode === "SKU-5001")!;
  const water = overridden.results.find((r) => r.skuCode === "SKU-1001")!;

  assert.equal(coffee.appliedOverrideMultiplier, 3.0);
  assert.equal(water.appliedOverrideMultiplier, 0.2);
  assert.ok(coffee.predictedDailyDemand > baseCoffee.predictedDailyDemand * 2.5);
  assert.ok(water.predictedDailyDemand < baseWater.predictedDailyDemand * 0.5);
});

test("空流水安全回退：某 SKU 无任何历史流水时不产生 NaN 或 0 除错", () => {
  const state = createD03InitialState();
  const emptySalesState = {
    ...state,
    sales: state.sales.filter((s) => s.skuCode !== "SKU-4002"),
  };

  const summary = runReplenishmentEngine(emptySalesState, {
    scenario: "normal_weekday",
    horizonDays: 1,
  });
  const battery = summary.results.find((r) => r.skuCode === "SKU-4002")!;

  assert.ok(Number.isFinite(battery.derivedBaseDailyDemand));
  assert.ok(battery.derivedBaseDailyDemand >= 1);
  assert.ok(Number.isFinite(battery.predictedDailyDemand));
  assert.ok(Number.isFinite(battery.daysOfSupplyOnHand));
});
