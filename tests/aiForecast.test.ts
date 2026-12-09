import test from "node:test";
import assert from "node:assert/strict";
import { createD03InitialState } from "../src/data/d03Seed.ts";
import {
  runAiWeatherForecast,
  selectTopPrioritySkus,
} from "../src/lib/aiForecastEngine.ts";
import { runReplenishmentEngine } from "../src/lib/replenishmentEngine.ts";
import {
  decodeWmoWeatherCode,
  mapWeatherToScenario,
} from "../src/lib/weatherService.ts";
import type { RealWeatherData } from "../src/types/inventory.ts";

test("WMO 天气码解析与银豹情景映射准确", () => {
  assert.equal(decodeWmoWeatherCode(0), "晴朗");
  assert.equal(decodeWmoWeatherCode(82), "暴雨 / 雷阵雨");
  assert.equal(mapWeatherToScenario("暴雨 / 雷阵雨", 22, false), "storm_weekday");
  assert.equal(mapWeatherToScenario("晴朗", 0, true), "sunny_weekend");
  assert.equal(mapWeatherToScenario("多云", 0, false), "normal_weekday");
});

test("AI 气象预测与银豹公式基线对比：输出全店 12 SKU 且差值数学精确", async () => {
  const prevLlm = process.env.LLM_API_KEY;
  const prevDs = process.env.DEEPSEEK_API_KEY;
  delete process.env.LLM_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;
  try {
    const state = createD03InitialState();
    const hotWeather: RealWeatherData = {
      city: "海口（海南数据谷）",
      cityKey: "haikou",
      latitude: 20.044,
      longitude: 110.1999,
      fetchedAt: "2026-12-05T13:00:00+08:00",
      source: "open_meteo_live",
      currentTemp: 31,
      currentHumidity: 75,
      currentCondition: "晴朗",
      todayDate: "2026-12-05",
      todayWeekday: "周六",
      isTodayWeekend: true,
      mappedScenario: "sunny_weekend",
      daily: [
        {
          date: "2026-12-05",
          weekday: "周六",
          isWeekend: true,
          weatherCode: 0,
          condition: "晴朗",
          tempMax: 32,
          tempMin: 23,
          precipitationMm: 0,
          precipProb: 10,
        },
      ],
    };

    const formulaSummary = runReplenishmentEngine(state, {
      scenario: "sunny_weekend",
      horizonDays: 1,
    });
    const result = await runAiWeatherForecast(state, formulaSummary, hotWeather);

    assert.equal(Object.keys(result.bySku).length, 12, "应覆盖全部 12 个 SKU");
    assert.equal(
      result.deltaCases,
      result.aiTotalCases - result.formulaTotalCases,
      "总箱数差值必须精确等于 AI总箱数 - 公式总箱数"
    );
    const cola = result.bySku["SKU-1002"];
    assert.ok(cola.aiPredictedDailyDemand > cola.formulaDailyDemand, "31℃ 高温下可乐 AI 预测应高于公式参考");
  } finally {
    if (prevLlm !== undefined) process.env.LLM_API_KEY = prevLlm;
    if (prevDs !== undefined) process.env.DEEPSEEK_API_KEY = prevDs;
  }
});

test("超过 40 个 SKU 时仅对 Top 40 高风险/核心品预算模型推理，长尾沿用银豹公式且总箱数精确", async () => {
  const prevLlm = process.env.LLM_API_KEY;
  const prevDs = process.env.DEEPSEEK_API_KEY;
  delete process.env.LLM_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;
  try {
    const base = createD03InitialState();
    const skus = Array.from({ length: 100 }, (_, i) => ({
      ...base.skus[i % base.skus.length],
      skuCode: `BIG-${String(i + 1).padStart(3, "0")}`,
      name: `大仓商品-${i + 1}`,
      onHandQty: i < 10 ? 1 : 25,
      inTransitQty: 0,
    }));
    const sales = skus.map((s) => ({
      id: `s-${s.skuCode}`,
      date: "2026-12-08",
      weekday: "周二",
      weather: "多云",
      skuCode: s.skuCode,
      skuName: s.name,
      qty: 12,
      revenue: 60,
    }));
    const bigState = { ...base, skus, sales, wastes: [] };
    const formulaSummary = runReplenishmentEngine(bigState, {
      scenario: "normal_weekday",
      horizonDays: 1,
    });

    const top40 = selectTopPrioritySkus(formulaSummary.results, 40);
    assert.equal(top40.length, 40);
    const top40Set = new Set(top40.map((r) => r.skuCode));

    const weather: RealWeatherData = {
      city: "海口",
      cityKey: "haikou",
      latitude: 20.04,
      longitude: 110.2,
      fetchedAt: "2026-12-09T08:00:00+08:00",
      source: "open_meteo_live",
      currentTemp: 31,
      currentHumidity: 70,
      currentCondition: "晴朗",
      todayDate: "2026-12-09",
      todayWeekday: "周三",
      isTodayWeekend: false,
      mappedScenario: "normal_weekday",
      daily: [
        {
          date: "2026-12-09",
          weekday: "周三",
          isWeekend: false,
          weatherCode: 0,
          condition: "晴朗",
          tempMax: 32,
          tempMin: 24,
          precipitationMm: 0,
          precipProb: 10,
        },
      ],
    };

    const result = await runAiWeatherForecast(bigState, formulaSummary, weather);
    assert.equal(Object.keys(result.bySku).length, 100);
    assert.equal(result.deltaCases, result.aiTotalCases - result.formulaTotalCases);

    // 非 Top 40 的长尾 SKU 必须严格沿用银豹公式（deltaCases === 0）
    for (const r of formulaSummary.results) {
      if (!top40Set.has(r.skuCode)) {
        const aiRow = result.bySku[r.skuCode];
        assert.equal(aiRow.aiSuggestedCases, r.suggestedCases);
        assert.equal(aiRow.deltaCases, 0);
      }
    }
  } finally {
    if (prevLlm !== undefined) process.env.LLM_API_KEY = prevLlm;
    if (prevDs !== undefined) process.env.DEEPSEEK_API_KEY = prevDs;
  }
});
