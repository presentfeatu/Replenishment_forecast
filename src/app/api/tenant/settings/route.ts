import { NextRequest, NextResponse } from "next/server";
import {
  getVerifiedApiSession,
  updateAccessKeyCompanyName,
} from "@/lib/accessKeysStore";
import { getOrInitTenantMeta, updateTenantSettings } from "@/lib/tenantStore";
import type { CustomColumnMapping } from "@/types/inventory";

export async function GET(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  if (session.role === "demo") {
    return NextResponse.json({ webhookUrl: "", customMappings: {} });
  }
  const meta = getOrInitTenantMeta(session.tenantId);
  return NextResponse.json({
    webhookUrl: meta.webhookUrl,
    customMappings: meta.customMappings,
  });
}

export async function PUT(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json(
      { error: "请使用专属访问密钥登录后保存租户配置" },
      { status: 403 }
    );
  }
  try {
    const body = (await request.json()) as {
      companyName?: string;
      webhookUrl?: string;
      customMappings?: Record<string, CustomColumnMapping>;
    };
    let updatedCompanyName: string | undefined;
    if (typeof body.companyName === "string" && body.companyName.trim()) {
      const trimmed = body.companyName.trim().slice(0, 40);
      updatedCompanyName = trimmed;
      if (session.role === "tenant") {
        updateAccessKeyCompanyName(session.keyId, trimmed);
      }
    }
    const meta = updateTenantSettings(session.tenantId, {
      webhookUrl: body.webhookUrl,
      customMappings: body.customMappings,
    });
    return NextResponse.json({
      ok: true,
      companyName: updatedCompanyName,
      webhookUrl: meta.webhookUrl,
      customMappings: meta.customMappings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存租户配置失败" },
      { status: 400 }
    );
  }
}
