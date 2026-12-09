import { NextRequest, NextResponse } from "next/server";
import { LlmProtocol } from "@/lib/llmClient";
import {
  getPublicServerSettings,
  saveServerSettings,
} from "@/lib/serverSettings";

export async function GET() {
  return NextResponse.json({
    settings: getPublicServerSettings(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      protocol?: LlmProtocol;
      baseUrl?: string;
      apiKey?: string;
      model?: string;
      webhookUrl?: string;
      clearApiKey?: boolean;
    };

    saveServerSettings({
      protocol: body.protocol,
      baseUrl: body.baseUrl,
      apiKey: body.apiKey,
      model: body.model,
      webhookUrl: body.webhookUrl,
      clearApiKey: body.clearApiKey,
    });

    return NextResponse.json({
      ok: true,
      settings: getPublicServerSettings(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存服务端配置失败" },
      { status: 500 }
    );
  }
}
