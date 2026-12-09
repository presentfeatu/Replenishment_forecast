import * as XLSX from "xlsx";

export type PoExportFormat = "qianniuhua" | "pospal" | "supplier";

export interface PoExportLine {
  skuCode: string;
  barcode?: string;
  name: string;
  casePack: number;
  cases: number;
  units: number;
  unitCost: number;
  reason: string;
}

export function buildPurchaseOrderWorkbook(
  lines: PoExportLine[],
  format: PoExportFormat,
  meta: { warehouseName: string; date: string }
): Uint8Array {
  const wb = XLSX.utils.book_new();

  let sheetName = "采购单";
  let rows: Record<string, string | number>[] = [];

  if (format === "qianniuhua") {
    sheetName = "牵牛花采购单导入";
    rows = lines.map((l) => ({
      仓库名称: meta.warehouseName,
      SKU编码: l.skuCode,
      商品条码: l.barcode || l.skuCode,
      商品名称: l.name,
      箱规: l.casePack,
      采购箱数: l.cases,
      采购件数: l.units,
      采购单价: Number(l.unitCost.toFixed(2)),
      采购金额: Number((l.units * l.unitCost).toFixed(2)),
      补货说明: l.reason,
    }));
  } else if (format === "pospal") {
    sheetName = "银豹采购进货单";
    rows = lines.map((l) => ({
      门店名称: meta.warehouseName,
      商品条码: l.barcode || l.skuCode,
      商品名称: l.name,
      单位: "件",
      采购数量: l.units,
      进货价: Number(l.unitCost.toFixed(2)),
      金额: Number((l.units * l.unitCost).toFixed(2)),
      备注: `${l.cases}箱×${l.casePack} | ${l.reason}`,
    }));
  } else {
    sheetName = "供应商发单清单";
    rows = lines.map((l, idx) => ({
      序号: idx + 1,
      收货仓库: meta.warehouseName,
      下单日期: meta.date,
      商品条码: l.barcode || l.skuCode,
      商品名称: l.name,
      箱规: l.casePack,
      订货箱数: l.cases,
      合计件数: l.units,
      预估进货额: Number((l.units * l.unitCost).toFixed(2)),
      紧急程度说明: l.reason,
    }));
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = Object.keys(rows[0] || { 商品名称: "" }).map((k) => ({
    wch: Math.max(12, k.length * 2 + 4),
  }));
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Uint8Array(out);
}
