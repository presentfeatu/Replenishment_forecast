import { NextRequest, NextResponse } from "next/server";
import { createD03InitialState } from "@/data/d03Seed";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { runAiWeatherForecast } from "@/lib/aiForecastEngine";
import { LlmProtocol } from "@/lib/llmClient";
import { consumeAiQuota } from "@/lib/quotaStore";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import { readServerSettings } from "@/lib/serverSettings";
import { readWarehouseState } from "@/lib/tenantStore";
import { fetchRealWeather } from "@/lib/weatherService";
import {
  CopilotOverride,
  RealWeatherData,
  ScenarioKey,
  StoreState,
} from "@/types/inventory";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      warehouseId?: string;
      state?: StoreState;
      scenario?: ScenarioKey;
      horizonDays?: number;
      overrides?: CopilotOverride[];
      weather?: RealWeatherData;
      cityKey?: string;
      llmProtocol?: LlmProtocol;
      llmBaseUrl?: string;
      model?: string;
    };

    const session = await getVerifiedApiSession(request);
    const quota = consumeAiQuota(session, "forecast");
    if (!quota.allowed) {
      return NextResponse.json(
        { error: quota.error, quota: quota.snapshot },
        { status: 429 }
      );
    }
    let state: StoreState | null = null;
    if (body.warehouseId && session && session.role !== "demo") {
      state = readWarehouseState(session.tenantId, body.warehouseId);
    }
    if (!state) {
      state =
        body.state && Array.isArray(body.state.skus)
          ? body.state
          : createD03InitialState();
    }

    const weather = body.weather || (await fetchRealWeather(body.cityKey || "haikou"));
    const scenario = body.scenario || weather.mappedScenario;
    const horizonDays = body.horizonDays || 1;
    const headerKey =
      request.headers.get("x-llm-key") ||
      request.headers.get("x-deepseek-key") ||
      undefined;
    const serverSettings = readServerSettings();

    const formulaSummary = runReplenishmentEngine(state, {
      scenario,
      horizonDays,
      overrides: body.overrides || [],
    });

    const comparison = await runAiWeatherForecast(state, formulaSummary, weather, {
      protocol: body.llmProtocol || serverSettings?.protocol,
      baseUrl: body.llmBaseUrl || serverSettings?.baseUrl,
      apiKey: headerKey || serverSettings?.apiKey || undefined,
      model: body.model || serverSettings?.model,
    });

    return NextResponse.json({
      weather,
      comparison,
      quota: quota.snapshot,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI 真实气象预测失败" },
      { status: 500 }
    );
  }
}
