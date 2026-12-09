import test from "node:test";
import assert from "node:assert/strict";
import { createD03InitialState } from "../src/data/d03Seed.ts";
import { runAiWeatherForecast } from "../src/lib/aiForecastEngine.ts";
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
