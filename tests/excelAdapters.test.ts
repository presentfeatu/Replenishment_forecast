import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeBarcode,
  extractCasePackFromSpec,
  inferShelfLifeDays,
  detectPresetAndMapping,
  parseWorkbookBuffer,
  transformCatalogStockRows,
  transformSalesRows,
} from "../src/lib/excelAdapters.ts";
import { buildPurchaseOrderWorkbook } from "../src/lib/poExporter.ts";
import { generateSampleWorkbook } from "../src/lib/sampleKits.ts";

test("normalizeBarcode repairs Excel scientific notation and trailing .0", () => {
  assert.equal(normalizeBarcode("6.90123456789E+12"), "6901234567890");
  assert.equal(normalizeBarcode(6901234567890), "6901234567890");
  assert.equal(normalizeBarcode("6921168593910.0"), "6921168593910");
  assert.equal(normalizeBarcode(" SKU-1001 "), "SKU-1001");
});

test("extractCasePackFromSpec & inferShelfLifeDays handle real retail strings", () => {
  assert.equal(extractCasePackFromSpec("550ml*24瓶/箱"), 24);
  assert.equal(extractCasePackFromSpec("12盒/箱"), 12);
  assert.equal(extractCasePackFromSpec("500ml/瓶"), 1);
  assert.equal(inferShelfLifeDays("短保烘焙", "全麦三明治"), 3);
  assert.equal(inferShelfLifeDays("低温乳品", "每日鲜语鲜牛奶"), 7);
  assert.equal(inferShelfLifeDays("瓶装饮料", "农夫山泉"), 365);
});

test("Qianniuhua prioritizes 可用库存 over 当前库存数量 and splits multi-warehouse", () => {
  const headers = [
    "商品编码",
    "商品条码",
    "商品名称",
    "一级分类",
    "仓库名称",
    "当前库存数量",
    "可用库存",
    "在途库存",
    "箱规",
    "门店售价",
    "成本价",
    "保质期天数",
  ];
  const detected = detectPresetAndMapping(headers);
  assert.equal(detected.preset, "qianniuhua");
  assert.equal(detected.dataKind, "catalog_stock");
  assert.equal(detected.mapping.onHandQty, "可用库存");

  const transformed = transformCatalogStockRows(
    [
      {
        商品编码: "QN-01",
        商品条码: "6.92116859391E+12",
        商品名称: "农夫山泉550ml",
        一级分类: "饮料",
        仓库名称: "海口国贸仓",
        当前库存数量: 50,
        可用库存: 42,
        在途库存: 24,
        箱规: 24,
        门店售价: 2.5,
        成本价: 1.2,
        保质期天数: 365,
      },
      {
        商品编码: "QN-02",
        商品条码: "6901028180566",
        商品名称: "每日鲜语鲜奶",
        一级分类: "低温乳品",
        仓库名称: "三亚湾仓",
        当前库存数量: 12,
        可用库存: 10,
        在途库存: 0,
        箱规: 6,
        门店售价: 16.9,
        成本价: 10.5,
        保质期天数: 7,
      },
    ],
    detected.mapping
  );

  assert.equal(Object.keys(transformed.byWarehouse).length, 2);
  assert.equal(transformed.byWarehouse["海口国贸仓"][0].onHandQty, 42);
  assert.equal(transformed.byWarehouse["海口国贸仓"][0].barcode, "6921168593910");
  assert.equal(transformed.repairedBarcodes, 1);
});

test("Meituan Shangou sales rows filter refunds/cancellations and aggregate by date + skuCode", () => {
  const headers = [
    "订单编号",
    "下单时间",
    "订单状态",
    "条形码/UPC",
    "商品名称",
    "购买数量",
    "实付金额",
  ];
  const detected = detectPresetAndMapping(headers, "meituan_shangou");
  assert.equal(detected.dataKind, "sales");

  const transformed = transformSalesRows(
    [
      {
        订单编号: "MT-1",
        下单时间: "2026-12-08 10:15:00",
        订单状态: "已完成",
        "条形码/UPC": "6921168593910",
        商品名称: "农夫山泉",
        购买数量: 4,
        实付金额: 10,
      },
      {
        订单编号: "MT-2",
        下单时间: "2026-12-08 14:22:00",
        订单状态: "已完成",
        "条形码/UPC": "6921168593910",
        商品名称: "农夫山泉",
        购买数量: 6,
        实付金额: 15,
      },
      {
        订单编号: "MT-3",
        下单时间: "2026-12-08 18:00:00",
        订单状态: "已退款",
        "条形码/UPC": "6921168593910",
        商品名称: "农夫山泉",
        购买数量: 10,
        实付金额: 25,
      },
    ],
    detected.mapping
  );

  assert.equal(transformed.filteredRefundRows, 1);
  const rows = transformed.byWarehouse[""];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].date, "2026-12-08");
  assert.equal(rows[0].qty, 10);
  assert.equal(rows[0].revenue, 25);
});

test("sample kits round-trip cleanly and PO exporter builds valid xlsx for all 3 formats", () => {
  for (const preset of ["qianniuhua", "pospal", "meituan_shangou"] as const) {
    const sample = generateSampleWorkbook(preset);
    assert.ok(sample.buffer.byteLength > 1000);
    const parsed = parseWorkbookBuffer(sample.buffer);
    assert.ok(parsed.sheetNames.length >= 2);
    const stockSheet = parsed.sheets[parsed.sheetNames[0]];
    assert.ok(stockSheet.rows.length >= 15);
    const detected = detectPresetAndMapping(stockSheet.headers, preset);
    const transformed = transformCatalogStockRows(stockSheet.rows, detected.mapping);
    const totalSkus = Object.values(transformed.byWarehouse).reduce(
      (sum, arr) => sum + arr.length,
      0
    );
    assert.ok(totalSkus >= 15);
  }

  for (const fmt of ["qianniuhua", "pospal", "supplier"] as const) {
    const buf = buildPurchaseOrderWorkbook(
      [
        {
          skuCode: "QN-01",
          barcode: "6921168593910",
          name: "农夫山泉550ml",
          casePack: 24,
          cases: 3,
          units: 72,
          unitCost: 1.2,
          reason: "断货红警补货",
        },
      ],
      fmt,
      { warehouseName: "海口国贸仓", date: "2026-12-09" }
    );
    const parsed = parseWorkbookBuffer(buf);
    const sheet = parsed.sheets[parsed.sheetNames[0]];
    assert.equal(sheet.rows.length, 1);
    assert.ok(sheet.headers.includes("商品条码") || sheet.headers.includes("商品名称"));
  }
});
