import { NextRequest, NextResponse } from "next/server";
import { createD03InitialState } from "@/data/d03Seed";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { runAiWeatherForecast } from "@/lib/aiForecastEngine";
import { runDeepSeekMultiAgentWorkflow } from "@/lib/deepseekAgents";
import { LlmProtocol } from "@/lib/llmClient";
import { consumeAiQuota } from "@/lib/quotaStore";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import { readServerSettings } from "@/lib/serverSettings";
import { readWarehouseState } from "@/lib/tenantStore";
import { fetchRealWeather } from "@/lib/weatherService";
import {
  AiForecastComparisonResult,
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
      aiComparison?: AiForecastComparisonResult | null;
      weather?: RealWeatherData | null;
      cityKey?: string;
      llmProtocol?: LlmProtocol;
      llmBaseUrl?: string;
      model?: string;
    };

    const session = await getVerifiedApiSession(request);
    const quota = consumeAiQuota(session, "agents");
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

    const scenario = body.scenario || "sunny_weekend";
    const horizonDays = body.horizonDays || 1;
    const headerKey =
      request.headers.get("x-llm-key") ||
      request.headers.get("x-deepseek-key") ||
      undefined;
    const serverSettings = readServerSettings();
    const resolvedProtocol = body.llmProtocol || serverSettings?.protocol;
    const resolvedBaseUrl = body.llmBaseUrl || serverSettings?.baseUrl;
    const resolvedApiKey = headerKey || serverSettings?.apiKey || undefined;
    const resolvedModel = body.model || serverSettings?.model;

    const summary = runReplenishmentEngine(state, {
      scenario,
      horizonDays,
      overrides: body.overrides || [],
    });

    let resolvedAiComparison = body.aiComparison ?? null;
    if (!resolvedAiComparison) {
      const weather = body.weather || (await fetchRealWeather(body.cityKey || "haikou"));
      resolvedAiComparison = await runAiWeatherForecast(state, summary, weather, {
        protocol: resolvedProtocol,
        baseUrl: resolvedBaseUrl,
        apiKey: resolvedApiKey,
        model: resolvedModel,
      });
    }

    const workflow = await runDeepSeekMultiAgentWorkflow(state, summary, {
      protocol: resolvedProtocol,
      baseUrl: resolvedBaseUrl,
      apiKey: resolvedApiKey,
      model: resolvedModel,
      aiComparison: resolvedAiComparison,
    });

    return NextResponse.json({
      aiComparison: resolvedAiComparison,
      workflow,
      quota: quota.snapshot,
      hasEnvApiKey: Boolean(
        process.env.LLM_API_KEY?.trim() || process.env.DEEPSEEK_API_KEY?.trim()
      ),
      hasServerApiKey: Boolean(serverSettings?.apiKey),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "多 Agent 推理失败" },
      { status: 500 }
    );
  }
}
