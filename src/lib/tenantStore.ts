import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createD03InitialState } from "../data/d03Seed.ts";
import { atomicWriteJson, getDataDir } from "./accessKeysStore.ts";
import type {
  CustomColumnMapping,
  PlatformPresetKey,
  SalesRecord,
  SkuItem,
  StoreState,
  TenantMeta,
  WarehouseMeta,
} from "../types/inventory.ts";

export const MAX_WAREHOUSES_PER_TENANT = 30;

function sanitizeSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
}

function getTenantDir(tenantId: string): string {
  return path.join(getDataDir(), "tenants", sanitizeSegment(tenantId));
}

function getTenantMetaPath(tenantId: string): string {
  return path.join(getTenantDir(tenantId), "meta.json");
}

function getWarehousePath(tenantId: string, warehouseId: string): string {
  return path.join(
    getTenantDir(tenantId),
    "warehouses",
    `${sanitizeSegment(warehouseId)}.json`
  );
}

function createEmptyStoreState(warehouseName: string): StoreState {
  return {
    storeName: warehouseName,
    dataNotice: "已开启多仓服务端持久化，上传牵牛花/银豹/美团闪购 Excel 即可开始智能补货。",
    skus: [],
    sales: [],
    wastes: [],
    orders: [],
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function getOrInitTenantMeta(tenantId: string): TenantMeta {
  const metaPath = getTenantMetaPath(tenantId);
  if (fs.existsSync(metaPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(metaPath, "utf-8")) as TenantMeta;
      if (parsed && Array.isArray(parsed.warehouses) && parsed.warehouses.length > 0) {
        return {
          tenantId: parsed.tenantId || tenantId,
          warehouses: parsed.warehouses,
          webhookUrl: typeof parsed.webhookUrl === "string" ? parsed.webhookUrl : "",
          customMappings: parsed.customMappings || {},
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // fall through to init
    }
  }

  const now = new Date().toISOString();
  const defaultWarehouseId = "wh_main";
  const defaultWarehouse: WarehouseMeta = {
    id: defaultWarehouseId,
    name: "默认主仓",
    cityKey: "haikou",
    platformPreset: "qianniuhua",
    skuCount: 0,
    updatedAt: now,
  };

  const meta: TenantMeta = {
    tenantId,
    warehouses: [defaultWarehouse],
    webhookUrl: "",
    customMappings: {},
    updatedAt: now,
  };

  atomicWriteJson(metaPath, meta);
  atomicWriteJson(
    getWarehousePath(tenantId, defaultWarehouseId),
    createEmptyStoreState(defaultWarehouse.name)
  );
  return meta;
}

export function createWarehouse(
  tenantId: string,
  name: string,
  options?: {
    cityKey?: string;
    platformPreset?: PlatformPresetKey;
    seedD03?: boolean;
  }
): WarehouseMeta {
  const meta = getOrInitTenantMeta(tenantId);
  if (meta.warehouses.length >= MAX_WAREHOUSES_PER_TENANT) {
    throw new Error(`单租户最多支持 ${MAX_WAREHOUSES_PER_TENANT} 个仓库/门店`);
  }

  const cleanName = name.trim() || `分仓 ${meta.warehouses.length + 1}`;
  const id = `wh_${crypto.randomBytes(4).toString("hex")}`;
  const now = new Date().toISOString();
  const state = options?.seedD03
    ? { ...createD03InitialState(), storeName: cleanName, lastUpdatedAt: now }
    : createEmptyStoreState(cleanName);

  const wh: WarehouseMeta = {
    id,
    name: cleanName,
    cityKey: options?.cityKey || "haikou",
    platformPreset: options?.platformPreset || "qianniuhua",
    skuCount: state.skus.length,
    updatedAt: now,
  };

  meta.warehouses.push(wh);
  meta.updatedAt = now;
  atomicWriteJson(getWarehousePath(tenantId, id), state);
  atomicWriteJson(getTenantMetaPath(tenantId), meta);
  return wh;
}

export function deleteWarehouse(tenantId: string, warehouseId: string): TenantMeta {
  const meta = getOrInitTenantMeta(tenantId);
  const nextWarehouses = meta.warehouses.filter((w) => w.id !== warehouseId);
  if (nextWarehouses.length === meta.warehouses.length) {
    throw new Error("仓库不存在");
  }

  const whPath = getWarehousePath(tenantId, warehouseId);
  if (fs.existsSync(whPath)) {
    fs.unlinkSync(whPath);
  }

  const now = new Date().toISOString();
  // 如果删除的是最后一个仓库，自动初始化一个干净的空「默认主仓」回到初始引导页
  if (nextWarehouses.length === 0) {
    const freshId = `wh_${crypto.randomBytes(4).toString("hex")}`;
    const freshWh: WarehouseMeta = {
      id: freshId,
      name: "默认主仓",
      cityKey: "haikou",
      platformPreset: "qianniuhua",
      skuCount: 0,
      updatedAt: now,
    };
    atomicWriteJson(
      getWarehousePath(tenantId, freshId),
      createEmptyStoreState(freshWh.name)
    );
    meta.warehouses = [freshWh];
  } else {
    meta.warehouses = nextWarehouses;
  }

  meta.updatedAt = now;
  atomicWriteJson(getTenantMetaPath(tenantId), meta);
  return meta;
}

export function readWarehouseState(
  tenantId: string,
  warehouseId: string
): StoreState | null {
  const meta = getOrInitTenantMeta(tenantId);
  const wh = meta.warehouses.find((w) => w.id === warehouseId);
  if (!wh) return null;

  const whPath = getWarehousePath(tenantId, warehouseId);
  if (!fs.existsSync(whPath)) {
    const empty = createEmptyStoreState(wh.name);
    atomicWriteJson(whPath, empty);
    return empty;
  }
  try {
    return JSON.parse(fs.readFileSync(whPath, "utf-8")) as StoreState;
  } catch {
    return createEmptyStoreState(wh.name);
  }
}

export function writeWarehouseState(
  tenantId: string,
  warehouseId: string,
  state: StoreState
): StoreState {
  const meta = getOrInitTenantMeta(tenantId);
  const idx = meta.warehouses.findIndex((w) => w.id === warehouseId);
  if (idx === -1) {
    throw new Error("仓库不存在");
  }
  const now = new Date().toISOString();
  const normalized: StoreState = {
    ...state,
    storeName: state.storeName || meta.warehouses[idx].name,
    lastUpdatedAt: now,
  };
  atomicWriteJson(getWarehousePath(tenantId, warehouseId), normalized);

  meta.warehouses[idx] = {
    ...meta.warehouses[idx],
    name: normalized.storeName,
    skuCount: normalized.skus.length,
    updatedAt: now,
  };
  meta.updatedAt = now;
  atomicWriteJson(getTenantMetaPath(tenantId), meta);
  return normalized;
}

export function updateTenantSettings(
  tenantId: string,
  patch: {
    webhookUrl?: string;
    customMappings?: Record<string, CustomColumnMapping>;
  }
): TenantMeta {
  const meta = getOrInitTenantMeta(tenantId);
  if (typeof patch.webhookUrl === "string") {
    meta.webhookUrl = patch.webhookUrl.trim();
  }
  if (patch.customMappings && typeof patch.customMappings === "object") {
    meta.customMappings = {
      ...meta.customMappings,
      ...patch.customMappings,
    };
  }
  meta.updatedAt = new Date().toISOString();
  atomicWriteJson(getTenantMetaPath(tenantId), meta);
  return meta;
}

export function mergeImportedData(
  tenantId: string,
  defaultWarehouseId: string,
  payload: {
    mode: "upsert" | "replace";
    warehouseBatches: Array<{
      warehouseName?: string;
      skus?: SkuItem[];
      sales?: SalesRecord[];
    }>;
  }
): {
  affectedWarehouses: WarehouseMeta[];
  skusAdded: number;
  skusUpdated: number;
  salesMerged: number;
  salesUnmatched: number;
} {
  let meta = getOrInitTenantMeta(tenantId);
  let skusAdded = 0;
  let skusUpdated = 0;
  let salesMerged = 0;
  let salesUnmatched = 0;
  const affectedIds = new Set<string>();

  for (const batch of payload.warehouseBatches) {
    let targetWh: WarehouseMeta | undefined;
    const whName = (batch.warehouseName || "").trim();

    if (whName) {
      targetWh = meta.warehouses.find((w) => w.name === whName);
      if (!targetWh) {
        targetWh = createWarehouse(tenantId, whName);
        meta = getOrInitTenantMeta(tenantId);
      }
    } else {
      targetWh =
        meta.warehouses.find((w) => w.id === defaultWarehouseId) ||
        meta.warehouses[0];
    }

    const current =
      readWarehouseState(tenantId, targetWh.id) ||
      createEmptyStoreState(targetWh.name);

    let nextSkus: SkuItem[] =
      payload.mode === "replace" && batch.skus && batch.skus.length > 0
        ? []
        : [...current.skus];

    if (batch.skus && batch.skus.length > 0) {
      const byCode = new Map<string, number>();
      const byBarcode = new Map<string, number>();
      nextSkus.forEach((s, idx) => {
        byCode.set(s.skuCode.toUpperCase(), idx);
        if (s.barcode) byBarcode.set(s.barcode, idx);
      });

      for (const incoming of batch.skus) {
        const keyCode = incoming.skuCode.toUpperCase();
        let existingIdx = byCode.get(keyCode);
        if (existingIdx === undefined && incoming.barcode) {
          existingIdx = byBarcode.get(incoming.barcode);
        }

        if (existingIdx !== undefined) {
          nextSkus[existingIdx] = {
            ...nextSkus[existingIdx],
            ...incoming,
            skuCode: nextSkus[existingIdx].skuCode,
            barcode: incoming.barcode || nextSkus[existingIdx].barcode,
          };
          skusUpdated += 1;
        } else {
          byCode.set(keyCode, nextSkus.length);
          if (incoming.barcode) byBarcode.set(incoming.barcode, nextSkus.length);
          nextSkus.push(incoming);
          skusAdded += 1;
        }
      }
    }

    const nextSales = [...current.sales];
    if (batch.sales && batch.sales.length > 0) {
      const codeSet = new Map<string, SkuItem>();
      const barcodeSet = new Map<string, SkuItem>();
      for (const s of nextSkus) {
        codeSet.set(s.skuCode.toUpperCase(), s);
        if (s.barcode) barcodeSet.set(s.barcode, s);
      }

      const saleIndex = new Map<string, number>();
      nextSales.forEach((row, idx) => {
        saleIndex.set(`${row.date}::${row.skuCode.toUpperCase()}`, idx);
      });

      for (const row of batch.sales) {
        const rawKey = row.skuCode.trim();
        const matchedSku =
          codeSet.get(rawKey.toUpperCase()) || barcodeSet.get(rawKey);
        if (!matchedSku) {
          salesUnmatched += 1;
          continue;
        }
        const canonicalRow: SalesRecord = {
          ...row,
          skuCode: matchedSku.skuCode,
          skuName: matchedSku.name,
        };
        const dedupKey = `${canonicalRow.date}::${canonicalRow.skuCode.toUpperCase()}`;
        const existingIdx = saleIndex.get(dedupKey);
        if (existingIdx !== undefined) {
          nextSales[existingIdx] = canonicalRow;
        } else {
          saleIndex.set(dedupKey, nextSales.length);
          nextSales.push(canonicalRow);
        }
        salesMerged += 1;
      }
    }

    writeWarehouseState(tenantId, targetWh.id, {
      ...current,
      skus: nextSkus,
      sales: nextSales,
    });
    affectedIds.add(targetWh.id);
  }

  const finalMeta = getOrInitTenantMeta(tenantId);
  return {
    affectedWarehouses: finalMeta.warehouses.filter((w) => affectedIds.has(w.id)),
    skusAdded,
    skusUpdated,
    salesMerged,
    salesUnmatched,
  };
}
