import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import {
  getOrInitTenantMeta,
  mergeImportedData,
  readWarehouseState,
} from "@/lib/tenantStore";
import type { SalesRecord, SkuItem } from "@/types/inventory";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ warehouseId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role === "demo") {
    return NextResponse.json({ error: "无权导入到服务端仓" }, { status: 403 });
  }
  try {
    const { warehouseId } = await context.params;
    const body = (await request.json()) as {
      mode?: "upsert" | "replace";
      warehouseBatches?: Array<{
        warehouseName?: string;
        skus?: SkuItem[];
        sales?: SalesRecord[];
      }>;
    };

    if (!Array.isArray(body.warehouseBatches) || body.warehouseBatches.length === 0) {
      return NextResponse.json({ error: "导入批次为空" }, { status: 400 });
    }

    const report = mergeImportedData(session.tenantId, warehouseId, {
      mode: body.mode === "replace" ? "replace" : "upsert",
      warehouseBatches: body.warehouseBatches,
    });

    const meta = getOrInitTenantMeta(session.tenantId);
    const activeWarehouseId = report.affectedWarehouses[0]?.id || warehouseId;
    const state = readWarehouseState(session.tenantId, activeWarehouseId);

    return NextResponse.json({
      ok: true,
      report,
      meta,
      activeWarehouseId,
      state,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "导入合并失败" },
      { status: 400 }
    );
  }
}
