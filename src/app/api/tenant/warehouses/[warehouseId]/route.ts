import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import {
  deleteWarehouse,
  getOrInitTenantMeta,
  readWarehouseState,
  writeWarehouseState,
} from "@/lib/tenantStore";
import type { StoreState } from "@/types/inventory";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ warehouseId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json({ error: "无权访问" }, { status: 403 });
  }
  const { warehouseId } = await context.params;
  const state = readWarehouseState(session.tenantId, warehouseId);
  if (!state) {
    return NextResponse.json({ error: "仓库不存在" }, { status: 404 });
  }
  return NextResponse.json({ state });
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ warehouseId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json({ error: "无权写入" }, { status: 403 });
  }
  try {
    const { warehouseId } = await context.params;
    const body = (await request.json()) as { state?: StoreState };
    if (!body.state) {
      return NextResponse.json({ error: "缺少 state 数据" }, { status: 400 });
    }
    const saved = writeWarehouseState(session.tenantId, warehouseId, body.state);
    const meta = getOrInitTenantMeta(session.tenantId);
    return NextResponse.json({ ok: true, state: saved, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "保存仓库失败" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ warehouseId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json({ error: "无权删除" }, { status: 403 });
  }
  try {
    const { warehouseId } = await context.params;
    const meta = deleteWarehouse(session.tenantId, warehouseId);
    return NextResponse.json({ ok: true, meta });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "删除仓库失败" },
      { status: 400 }
    );
  }
}
