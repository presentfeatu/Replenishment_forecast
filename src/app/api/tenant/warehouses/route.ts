import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { createWarehouse, getOrInitTenantMeta } from "@/lib/tenantStore";
import type { PlatformPresetKey } from "@/types/inventory";

export async function GET(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  if (session.role === "demo") {
    return NextResponse.json({
      mode: "demo_local",
      meta: null,
    });
  }
  const meta = getOrInitTenantMeta(session.tenantId);
  return NextResponse.json({
    mode: "server_persisted",
    meta,
  });
}

export async function POST(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json(
      { error: "请使用专属访问密钥登录后创建多仓" },
      { status: 403 }
    );
  }
  try {
    const body = (await request.json()) as {
      name?: string;
      cityKey?: string;
      platformPreset?: PlatformPresetKey;
      seedD03?: boolean;
    };
    const warehouse = createWarehouse(session.tenantId, body.name || "", {
      cityKey: body.cityKey,
      platformPreset: body.platformPreset,
      seedD03: Boolean(body.seedD03),
    });
    const meta = getOrInitTenantMeta(session.tenantId);
    return NextResponse.json({ ok: true, warehouse, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "创建仓库失败" },
      { status: 400 }
    );
  }
}
