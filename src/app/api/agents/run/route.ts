import { NextRequest, NextResponse } from "next/server";
import { createD03InitialState } from "@/data/d03Seed";
import { runAiWeatherForecast } from "@/lib/aiForecastEngine";
import { runDeepSeekMultiAgentWorkflow } from "@/lib/deepseekAgents";
import { LlmProtocol } from "@/lib/llmClient";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import { readServerSettings } from "@/lib/serverSettings";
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

    const state =
      body.state && Array.isArray(body.state.skus)
        ? body.state
        : createD03InitialState();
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

    // 若调用方尚未传入 AI 预测数据，自动先基于当日真实天气跑一遍 AI 预测，确保多 Agent 始终以 AI 数据为主口径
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
      summary,
      aiComparison: resolvedAiComparison,
      workflow,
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
