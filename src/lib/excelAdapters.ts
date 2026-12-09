import * as XLSX from "xlsx";
import type {
  PlatformPresetKey,
  SalesRecord,
  SkuItem,
} from "../types/inventory.ts";

export interface ParsedSheet {
  headers: string[];
  rows: Record<string, unknown>[];
}

export interface ParsedWorkbook {
  sheetNames: string[];
  sheets: Record<string, ParsedSheet>;
}

const CATALOG_FIELD_ALIASES: Record<string, string[]> = {
  skuCode: [
    "商品编码",
    "系统编码",
    "SKU编码",
    "商家自定义编码",
    "app_spu_code",
    "SKU ID",
    "skuCode",
    "货号",
    "商品条码",
    "69条码",
    "条形码",
    "条形码/UPC",
  ],
  barcode: [
    "商品条码",
    "69条码",
    "条形码",
    "条形码/UPC",
    "国际条码",
    "barcode",
    "UPC",
  ],
  name: ["商品名称", "品名", "SPU名称", "名称", "name"],
  category: ["一级分类", "商品分类", "店内分类", "分类", "二级分类", "品类", "category"],
  spec: ["规格", "包装规格", "规格型号", "规格说明", "单位"],
  warehouseName: ["仓库名称", "店铺名称", "门店名称", "仓库", "门店", "仓名"],
  // 牵牛花优先取 可用库存，再回退 当前库存数量/实际库存/可售库存
  onHandQty: [
    "可用库存",
    "可售库存",
    "当前库存数量",
    "当前库存",
    "实际库存",
    "库存数量",
    "库存",
    "初期库存",
    "onHandQty",
  ],
  inTransitQty: ["在途库存", "在途数量", "待入库", "在途采购数量", "inTransitQty"],
  casePack: ["箱规", "转换系数", "最小装箱数", "包装数", "casePack"],
  price: ["门店售价", "线上售价", "当前售价", "销售价", "零售价", "现价", "售价", "price"],
  cost: ["成本价", "进货价", "平均成本", "采购价", "进价", "cost"],
  safetyStockBase: ["安全库存", "预警库存", "最低库存", "最低库存警戒线", "safetyStockBase"],
  shelfLifeDays: ["保质期天数", "保质期", "效期天数", "shelfLifeDays"],
  remainingShelfDays: ["剩余保质期", "剩余效期", "剩余天数", "remainingShelfDays"],
};

const SALES_FIELD_ALIASES: Record<string, string[]> = {
  date: ["成交时间", "下单时间", "销售时间", "交易时间", "完成时间", "日期", "date"],
  skuCode: [
    "商品编码",
    "SKU编码",
    "商家自定义编码",
    "商品条码",
    "69条码",
    "条形码",
    "条形码/UPC",
    "skuCode",
  ],
  barcode: ["商品条码", "69条码", "条形码", "条形码/UPC", "barcode"],
  skuName: ["商品名称", "品名", "skuName"],
  qty: ["销售数量", "购买数量", "销量", "数量", "qty"],
  revenue: ["实收金额", "实付金额", "商品总额", "销售额", "应收金额", "订单总额", "revenue"],
  unitPrice: ["实际成交单价", "成交单价", "单价", "售价"],
  orderStatus: ["订单状态", "状态", "单据状态"],
  warehouseName: ["仓库名称", "店铺名称", "门店名称", "仓库", "门店"],
  weather: ["天气", "天气/事件", "weather"],
};

export function normalizeBarcode(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return "";
    return Math.round(raw).toString();
  }
  const str = String(raw).trim();
  if (!str) return "";

  // 修复 Excel 科学计数法（如 6.90123456789E+12）
  if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      return Math.round(num).toString();
    }
  }
  // 去掉 .0 尾缀
  if (/^\d+\.0+$/.test(str)) {
    return str.replace(/\.0+$/, "");
  }
  return str;
}

export function extractCasePackFromSpec(spec: unknown): number {
  if (spec === null || spec === undefined) return 1;
  const s = String(spec).trim();
  if (!s) return 1;
  // 匹配 *24 / ×12 / 24瓶/箱 / 12盒/件
  const starMatch = s.match(/[*×xX]\s*(\d{1,3})\b/);
  if (starMatch) {
    const n = Number(starMatch[1]);
    if (n >= 2 && n <= 200) return n;
  }
  const boxMatch = s.match(/(\d{1,3})\s*(?:瓶|罐|盒|袋|包|支|个|听)\s*\/\s*(?:箱|件|提|打)/);
  if (boxMatch) {
    const n = Number(boxMatch[1]);
    if (n >= 2 && n <= 200) return n;
  }
  return 1;
}

export function inferShelfLifeDays(category: string, name: string): number {
  const text = `${category} ${name}`;
  if (/鲜食|便当|饭团|三明治|寿司|热食|关东煮|包子|烤肠|短保烘焙|现烤/.test(text)) {
    return 3;
  }
  if (/鲜奶|低温乳品|酸奶|鲜乳|巴氏|冷藏奶|蛋糕|面包|吐司/.test(text)) {
    return 7;
  }
  if (/水果|蔬菜|生鲜|卤味|熟食/.test(text)) {
    return 5;
  }
  if (/糕点|零食|膨化|方便面|速食|泡面|啤酒/.test(text)) {
    return 180;
  }
  return 365;
}

function parseNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number") return Number.isFinite(val) ? val : fallback;
  if (val === null || val === undefined) return fallback;
  const cleaned = String(val).replace(/[¥￥,\s]/g, "").trim();
  if (!cleaned) return fallback;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseDateAndWeekday(raw: unknown): { date: string; weekday: string } {
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  let d: Date | null = null;

  if (typeof raw === "number" && raw > 25000 && raw < 80000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    d = new Date(utcDays * 86400 * 1000);
  } else if (raw !== null && raw !== undefined) {
    const str = String(raw).trim();
    const match = str.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]);
      const day = Number(match[3]);
      d = new Date(y, m - 1, day);
    }
  }

  if (!d || Number.isNaN(d.getTime())) {
    d = new Date();
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return {
    date: `${yyyy}-${mm}-${dd}`,
    weekday: weekdays[d.getDay()],
  };
}

function findHeaderByAliases(headers: string[], aliases: string[]): string {
  const normalizedMap = new Map<string, string>();
  for (const h of headers) {
    normalizedMap.set(h.trim().toLowerCase(), h);
  }
  // 1. 精确匹配优先（保留别名先后优先级，如 可用库存 > 当前库存数量）
  for (const alias of aliases) {
    const exact = normalizedMap.get(alias.toLowerCase());
    if (exact) return exact;
  }
  // 2. 包含匹配回退
  for (const alias of aliases) {
    const lower = alias.toLowerCase();
    const partial = headers.find((h) => h.trim().toLowerCase().includes(lower));
    if (partial) return partial;
  }
  return "";
}

export function detectPresetAndMapping(
  headers: string[],
  preferredPreset?: PlatformPresetKey
): {
  preset: PlatformPresetKey;
  dataKind: "catalog_stock" | "sales";
  mapping: Record<string, string>;
} {
  const joined = headers.join(" ");

  let preset: PlatformPresetKey = preferredPreset || "custom";
  if (!preferredPreset || preferredPreset === "custom") {
    if (/可用库存|在途库存|系统编码|转换系数|牵牛花/.test(joined)) {
      preset = "qianniuhua";
    } else if (/商家自定义编码|app_spu_code|SKU ID|条形码\/UPC|实付金额/.test(joined)) {
      preset = "meituan_shangou";
    } else if (/单据号|预警库存|进货价|销售价|商品条码/.test(joined)) {
      preset = "pospal";
    } else {
      preset = "qianniuhua";
    }
  }

  const hasOrderOrTime = /订单编号|单据号|交易流水号|成交时间|下单时间|销售时间|交易时间/.test(
    joined
  );
  const hasSalesQty = /销售数量|购买数量|销量/.test(joined);
  const dataKind: "catalog_stock" | "sales" =
    hasOrderOrTime || hasSalesQty ? "sales" : "catalog_stock";

  const aliasTable =
    dataKind === "sales" ? SALES_FIELD_ALIASES : CATALOG_FIELD_ALIASES;
  const mapping: Record<string, string> = {};
  for (const [field, aliases] of Object.entries(aliasTable)) {
    const matched = findHeaderByAliases(headers, aliases);
    if (matched) {
      mapping[field] = matched;
    }
  }

  return { preset, dataKind, mapping };
}

export function parseWorkbookBuffer(buffer: ArrayBuffer | Uint8Array): ParsedWorkbook {
  const wb = XLSX.read(buffer, { type: "array", raw: true });
  const sheets: Record<string, ParsedSheet> = {};

  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: true,
    });
    if (matrix.length === 0) {
      sheets[name] = { headers: [], rows: [] };
      continue;
    }
    const headers = (matrix[0] || [])
      .map((h) => String(h ?? "").trim())
      .filter((h) => h.length > 0);
    const rows: Record<string, unknown>[] = [];
    for (let r = 1; r < matrix.length; r++) {
      const line = matrix[r];
      if (!Array.isArray(line)) continue;
      const obj: Record<string, unknown> = {};
      let hasValue = false;
      for (let c = 0; c < headers.length; c++) {
        const val = line[c];
        if (val !== "" && val !== null && val !== undefined) {
          hasValue = true;
        }
        obj[headers[c]] = val ?? "";
      }
      if (hasValue) rows.push(obj);
    }
    sheets[name] = { headers, rows };
  }

  return { sheetNames: wb.SheetNames, sheets };
}

export function transformCatalogStockRows(
  rows: Record<string, unknown>[],
  mapping: Record<string, string>
): {
  byWarehouse: Record<string, SkuItem[]>;
  skippedRows: number;
  repairedBarcodes: number;
} {
  const byWarehouse: Record<string, SkuItem[]> = {};
  let skippedRows = 0;
  let repairedBarcodes = 0;

  for (const row of rows) {
    const rawCode = mapping.skuCode ? row[mapping.skuCode] : "";
    const rawBarcode = mapping.barcode ? row[mapping.barcode] : "";

    const rawBarcodeStr = String(rawBarcode ?? "").trim();
    if (/^\d+(\.\d+)?[eE][+-]?\d+$/.test(rawBarcodeStr) || /^\d+\.0+$/.test(rawBarcodeStr)) {
      repairedBarcodes += 1;
    }

    const barcode = normalizeBarcode(rawBarcode);
    const skuCode = normalizeBarcode(rawCode) || barcode;
    const name = mapping.name ? String(row[mapping.name] ?? "").trim() : "";

    if (!skuCode || !name) {
      skippedRows += 1;
      continue;
    }

    const category =
      (mapping.category ? String(row[mapping.category] ?? "").trim() : "") || "标品百货";
    const spec = mapping.spec ? row[mapping.spec] : "";
    const rawCasePack = mapping.casePack ? parseNumber(row[mapping.casePack], 0) : 0;
    const casePack =
      rawCasePack >= 1 ? Math.round(rawCasePack) : extractCasePackFromSpec(spec);

    const price = Math.max(
      0.1,
      parseNumber(mapping.price ? row[mapping.price] : 0, 5)
    );
    const rawCost = parseNumber(mapping.cost ? row[mapping.cost] : 0, 0);
    const cost = rawCost > 0 ? rawCost : Math.round(price * 0.65 * 100) / 100;

    const onHandQty = Math.max(
      0,
      Math.round(parseNumber(mapping.onHandQty ? row[mapping.onHandQty] : 0, 0))
    );
    const inTransitQty = Math.max(
      0,
      Math.round(parseNumber(mapping.inTransitQty ? row[mapping.inTransitQty] : 0, 0))
    );
    const safetyStockBase = Math.max(
      1,
      Math.round(
        parseNumber(
          mapping.safetyStockBase ? row[mapping.safetyStockBase] : 0,
          Math.max(4, Math.ceil(casePack * 0.5))
        )
      )
    );

    const rawShelf = mapping.shelfLifeDays
      ? parseNumber(row[mapping.shelfLifeDays], 0)
      : 0;
    const shelfLifeDays =
      rawShelf >= 1 ? Math.round(rawShelf) : inferShelfLifeDays(category, name);
    const isShortShelfLife = shelfLifeDays <= 3;

    const rawRemaining = mapping.remainingShelfDays
      ? parseNumber(row[mapping.remainingShelfDays], 0)
      : 0;
    const remainingShelfDays =
      rawRemaining >= 1 ? Math.round(rawRemaining) : shelfLifeDays;

    const warehouseName = mapping.warehouseName
      ? String(row[mapping.warehouseName] ?? "").trim()
      : "";

    const item: SkuItem = {
      skuCode,
      barcode: barcode || undefined,
      name,
      category,
      officialAbcHint: "B",
      shelfLifeDays,
      casePack,
      price: Math.round(price * 100) / 100,
      cost: Math.round(cost * 100) / 100,
      isShortShelfLife,
      onHandQty,
      inTransitQty,
      etaText: inTransitQty > 0 ? "在途预计次日达" : "-",
      safetyStockBase,
      remainingShelfDays,
      inOfficialStockTable: true,
    };

    if (!byWarehouse[warehouseName]) {
      byWarehouse[warehouseName] = [];
    }
    byWarehouse[warehouseName].push(item);
  }

  return { byWarehouse, skippedRows, repairedBarcodes };
}

export function transformSalesRows(
  rows: Record<string, unknown>[],
  mapping: Record<string, string>
): {
  byWarehouse: Record<string, SalesRecord[]>;
  filteredRefundRows: number;
  aggregatedDays: number;
} {
  let filteredRefundRows = 0;
  const aggMap = new Map<
    string,
    {
      warehouseName: string;
      date: string;
      weekday: string;
      weather: string;
      skuCode: string;
      skuName: string;
      qty: number;
      revenue: number;
    }
  >();
  const daySet = new Set<string>();

  for (const row of rows) {
    if (mapping.orderStatus) {
      const statusText = String(row[mapping.orderStatus] ?? "").trim();
      if (/退款|取消|退货|关闭|作废/.test(statusText)) {
        filteredRefundRows += 1;
        continue;
      }
    }

    const rawCode = mapping.skuCode ? normalizeBarcode(row[mapping.skuCode]) : "";
    const rawBarcode = mapping.barcode ? normalizeBarcode(row[mapping.barcode]) : "";
    const skuCode = rawCode || rawBarcode;
    if (!skuCode) continue;

    const qty = parseNumber(mapping.qty ? row[mapping.qty] : 0, 0);
    if (qty <= 0) continue;

    const rawRev = parseNumber(mapping.revenue ? row[mapping.revenue] : 0, 0);
    const unitPrice = parseNumber(mapping.unitPrice ? row[mapping.unitPrice] : 0, 0);
    const revenue = rawRev > 0 ? rawRev : Math.round(qty * unitPrice * 100) / 100;

    const { date, weekday } = parseDateAndWeekday(
      mapping.date ? row[mapping.date] : undefined
    );
    daySet.add(date);

    const warehouseName = mapping.warehouseName
      ? String(row[mapping.warehouseName] ?? "").trim()
      : "";
    const skuName = mapping.skuName
      ? String(row[mapping.skuName] ?? "").trim() || skuCode
      : skuCode;
    const weather = mapping.weather
      ? String(row[mapping.weather] ?? "").trim() || "常规"
      : "常规";

    const key = `${warehouseName}::${date}::${skuCode.toUpperCase()}`;
    const prev = aggMap.get(key);
    if (prev) {
      prev.qty += Math.round(qty);
      prev.revenue = Math.round((prev.revenue + revenue) * 100) / 100;
    } else {
      aggMap.set(key, {
        warehouseName,
        date,
        weekday,
        weather,
        skuCode,
        skuName,
        qty: Math.round(qty),
        revenue: Math.round(revenue * 100) / 100,
      });
    }
  }

  const byWarehouse: Record<string, SalesRecord[]> = {};
  let seq = 1;
  for (const entry of aggMap.values()) {
    if (!byWarehouse[entry.warehouseName]) {
      byWarehouse[entry.warehouseName] = [];
    }
    byWarehouse[entry.warehouseName].push({
      id: `imp-${entry.date}-${seq++}`,
      date: entry.date,
      weekday: entry.weekday,
      weather: entry.weather,
      skuCode: entry.skuCode,
      skuName: entry.skuName,
      qty: entry.qty,
      revenue: entry.revenue,
    });
  }

  return {
    byWarehouse,
    filteredRefundRows,
    aggregatedDays: daySet.size,
  };
}
