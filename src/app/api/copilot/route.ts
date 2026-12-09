import { NextRequest, NextResponse } from "next/server";
import { runDeepSeekCopilot } from "@/lib/deepseekCopilot";
import { LlmProtocol } from "@/lib/llmClient";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import { readServerSettings } from "@/lib/serverSettings";
import { CopilotOverride, ScenarioKey, StoreState } from "@/types/inventory";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      instruction?: string;
      state?: StoreState;
      scenario?: ScenarioKey;
      horizonDays?: number;
      currentOverrides?: CopilotOverride[];
      llmProtocol?: LlmProtocol;
      llmBaseUrl?: string;
      model?: string;
    };

    if (!body.instruction?.trim()) {
      return NextResponse.json({ error: "请输入突发经营场景指令" }, { status: 400 });
    }
    if (!body.state || !Array.isArray(body.state.skus)) {
      return NextResponse.json({ error: "缺少当前门店会话状态 state" }, { status: 400 });
    }

    const scenario = body.scenario || "sunny_weekend";
    const horizonDays = body.horizonDays || 1;
    const headerKey =
      request.headers.get("x-llm-key") ||
      request.headers.get("x-deepseek-key") ||
      undefined;
    const serverSettings = readServerSettings();

    const beforeSummary = runReplenishmentEngine(body.state, {
      scenario,
      horizonDays,
      overrides: body.currentOverrides || [],
    });

    const proposal = await runDeepSeekCopilot(body.instruction, body.state, scenario, {
      protocol: body.llmProtocol || serverSettings?.protocol,
      baseUrl: body.llmBaseUrl || serverSettings?.baseUrl,
      apiKey: headerKey || serverSettings?.apiKey || undefined,
      model: body.model || serverSettings?.model,
    });

    const afterSummary = runReplenishmentEngine(body.state, {
      scenario: proposal.recommendedScenario || scenario,
      horizonDays,
      overrides: proposal.overrides,
    });

    return NextResponse.json({
      proposal,
      beforeSummary,
      afterSummary,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "副驾驶解析失败" },
      { status: 500 }
    );
  }
}
