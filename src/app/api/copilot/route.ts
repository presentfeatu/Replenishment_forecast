import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { runDeepSeekCopilot } from "@/lib/deepseekCopilot";
import { LlmProtocol } from "@/lib/llmClient";
import { consumeAiQuota } from "@/lib/quotaStore";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import { readServerSettings } from "@/lib/serverSettings";
import { readWarehouseState } from "@/lib/tenantStore";
import { CopilotOverride, ScenarioKey, StoreState } from "@/types/inventory";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      warehouseId?: string;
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

    const session = await getVerifiedApiSession(request);
    const quota = consumeAiQuota(session, "copilot");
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
    if (!state && body.state && Array.isArray(body.state.skus)) {
      state = body.state;
    }
    if (!state) {
      return NextResponse.json({ error: "缺少当前仓库数据" }, { status: 400 });
    }

    const scenario = body.scenario || "sunny_weekend";
    const horizonDays = body.horizonDays || 1;
    const headerKey =
      request.headers.get("x-llm-key") ||
      request.headers.get("x-deepseek-key") ||
      undefined;
    const serverSettings = readServerSettings();

    const beforeSummary = runReplenishmentEngine(state, {
      scenario,
      horizonDays,
      overrides: body.currentOverrides || [],
    });

    const proposal = await runDeepSeekCopilot(body.instruction, state, scenario, {
      protocol: body.llmProtocol || serverSettings?.protocol,
      baseUrl: body.llmBaseUrl || serverSettings?.baseUrl,
      apiKey: headerKey || serverSettings?.apiKey || undefined,
      model: body.model || serverSettings?.model,
    });

    const afterSummary = runReplenishmentEngine(state, {
      scenario: proposal.recommendedScenario || scenario,
      horizonDays,
      overrides: proposal.overrides,
    });

    return NextResponse.json({
      proposal,
      quota: quota.snapshot,
      beforeSummary: {
        totalCases: beforeSummary.totalCases,
        totalOrderCost: beforeSummary.totalOrderCost,
        stockoutCriticalCount: beforeSummary.stockoutCriticalCount,
      },
      afterSummary: {
        totalCases: afterSummary.totalCases,
        totalOrderCost: afterSummary.totalOrderCost,
        stockoutCriticalCount: afterSummary.stockoutCriticalCount,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "副驾驶解析失败" },
      { status: 500 }
    );
  }
}
