import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  MAX_WAREHOUSES_PER_TENANT,
  getOrInitTenantMeta,
  createWarehouse,
  readWarehouseState,
  mergeImportedData,
  updateTenantSettings,
} from "../src/lib/tenantStore.ts";
import { runReplenishmentEngine } from "../src/lib/replenishmentEngine.ts";
import type { SkuItem, SalesRecord, StoreState } from "../src/types/inventory.ts";

function makeSku(code: string, barcode: string, onHandQty = 10): SkuItem {
  return {
    skuCode: code,
    barcode,
    name: `测试商品-${code}`,
    category: "饮料",
    officialAbcHint: "B",
    shelfLifeDays: 180,
    casePack: 12,
    price: 5,
    cost: 3,
    isShortShelfLife: false,
    onHandQty,
    inTransitQty: 0,
    etaText: "-",
    safetyStockBase: 6,
    remainingShelfDays: 180,
    inOfficialStockTable: true,
  };
}

test("tenantStore initializes empty default warehouse, supports upsert/sales dedup by skuCode+barcode, and enforces 30-warehouse cap", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xs-tenant-test-"));
  const prev = process.env.DATA_DIR;
  process.env.DATA_DIR = tmpDir;

  try {
    const meta = getOrInitTenantMeta("t_demo_01");
    assert.equal(meta.warehouses.length, 1);
    const defaultWhId = meta.warehouses[0].id;
    const initialState = readWarehouseState("t_demo_01", defaultWhId);
    assert.ok(initialState);
    assert.equal(initialState.skus.length, 0);

    // Import 2 SKUs into default warehouse + 1 new warehouse
    const res1 = mergeImportedData("t_demo_01", defaultWhId, {
      mode: "upsert",
      warehouseBatches: [
        {
          skus: [
            makeSku("QN-1001", "6901234567890", 15),
            makeSku("QN-1002", "6901234567891", 8),
          ],
        },
        {
          warehouseName: "三亚湾2号仓",
          skus: [makeSku("QN-2001", "6909999999999", 20)],
        },
      ],
    });
    assert.equal(res1.skusAdded, 3);
    assert.equal(res1.affectedWarehouses.length, 2);

    // Import sales referencing skuCode AND barcode fallback + 1 unmatched
    const salesBatch: SalesRecord[] = [
      {
        id: "s1",
        date: "2026-12-08",
        weekday: "周二",
        weather: "多云",
        skuCode: "QN-1001",
        skuName: "测试商品-QN-1001",
        qty: 12,
        revenue: 60,
      },
      {
        id: "s2",
        date: "2026-12-08",
        weekday: "周二",
        weather: "多云",
        skuCode: "6901234567891", // matches QN-1002 via barcode fallback!
        skuName: "测试商品-QN-1002",
        qty: 7,
        revenue: 35,
      },
      {
        id: "s3",
        date: "2026-12-08",
        weekday: "周二",
        weather: "多云",
        skuCode: "UNKNOWN-999",
        skuName: "未知商品",
        qty: 3,
        revenue: 15,
      },
    ];
    const resSales = mergeImportedData("t_demo_01", defaultWhId, {
      mode: "upsert",
      warehouseBatches: [{ sales: salesBatch }],
    });
    assert.equal(resSales.salesMerged, 2);
    assert.equal(resSales.salesUnmatched, 1);

    // Re-importing same date + skuCode deduplicates instead of duplicating
    const resSalesDup = mergeImportedData("t_demo_01", defaultWhId, {
      mode: "upsert",
      warehouseBatches: [
        {
          sales: [{ ...salesBatch[0], qty: 18, revenue: 90 }],
        },
      ],
    });
    assert.equal(resSalesDup.salesMerged, 1);
    const updatedState = readWarehouseState("t_demo_01", defaultWhId);
    assert.ok(updatedState);
    assert.equal(updatedState.sales.length, 2);
    const qn1Sale = updatedState.sales.find((s) => s.skuCode === "QN-1001");
    assert.equal(qn1Sale?.qty, 18);

    // Per-tenant webhook settings
    const updatedMeta = updateTenantSettings("t_demo_01", {
      webhookUrl: "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=tenant1",
    });
    assert.equal(
      updatedMeta.webhookUrl,
      "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=tenant1"
    );

    // Enforce 30 warehouse cap
    for (let i = 3; i <= MAX_WAREHOUSES_PER_TENANT; i++) {
      createWarehouse("t_demo_01", `分仓-${i}`);
    }
    assert.throws(() => createWarehouse("t_demo_01", "超出上限仓"), /30/);
  } finally {
    if (prev === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = prev;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("runReplenishmentEngine processes 5,000 SKUs and 35,000 sales rows under 500ms", () => {
  const skus: SkuItem[] = [];
  const sales: SalesRecord[] = [];
  const dates = [
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
    "2026-12-06",
    "2026-12-07",
  ];
  for (let i = 0; i < 5000; i++) {
    const code = `SKU-${String(i).padStart(5, "0")}`;
    skus.push(makeSku(code, `6900000${String(i).padStart(6, "0")}`, i % 30));
    for (const d of dates) {
      sales.push({
        id: `${code}-${d}`,
        date: d,
        weekday: "周三",
        weather: "多云",
        skuCode: code,
        skuName: `商品-${i}`,
        qty: (i % 15) + 1,
        revenue: ((i % 15) + 1) * 5,
      });
    }
  }
  const state: StoreState = {
    storeName: "5000SKU压测仓",
    dataNotice: "压测",
    skus,
    sales,
    wastes: [],
    orders: [],
    lastUpdatedAt: new Date().toISOString(),
  };

  const t0 = performance.now();
  const summary = runReplenishmentEngine(state, {
    scenario: "normal_weekday",
    horizonDays: 2,
  });
  const elapsed = performance.now() - t0;

  assert.equal(summary.results.length, 5000);
  assert.ok(elapsed < 500, `Expected < 500ms for 5,000 SKUs, got ${elapsed.toFixed(1)}ms`);
});
