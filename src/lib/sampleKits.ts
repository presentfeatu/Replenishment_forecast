import * as XLSX from "xlsx";

interface SampleSkuBlueprint {
  code: string;
  barcode: string;
  name: string;
  category: string;
  spec: string;
  casePack: number;
  price: number;
  cost: number;
  shelfLifeDays: number;
  onHand: number;
  inTransit: number;
  safety: number;
  baseDaily: number;
  warehouse: string;
}

const SAMPLE_SKUS: SampleSkuBlueprint[] = [
  { code: "FC-1001", barcode: "6921168593910", name: "农夫山泉天然水 550ml", category: "瓶装水饮", spec: "550ml*24瓶/箱", casePack: 24, price: 2.5, cost: 1.15, shelfLifeDays: 365, onHand: 18, inTransit: 48, safety: 36, baseDaily: 42, warehouse: "海口国贸闪电仓" },
  { code: "FC-1002", barcode: "6901939621257", name: "东方树叶茉莉花茶 500ml", category: "无糖茶饮", spec: "500ml*15瓶/箱", casePack: 15, price: 5.5, cost: 3.3, shelfLifeDays: 270, onHand: 9, inTransit: 0, safety: 20, baseDaily: 26, warehouse: "海口国贸闪电仓" },
  { code: "FC-1003", barcode: "6928804014686", name: "红牛维生素功能饮料 250ml", category: "功能饮料", spec: "250ml*24罐/箱", casePack: 24, price: 6.5, cost: 4.3, shelfLifeDays: 540, onHand: 14, inTransit: 0, safety: 24, baseDaily: 28, warehouse: "海口国贸闪电仓" },
  { code: "FC-1004", barcode: "6901285991219", name: "椰树牌正宗椰汁 245ml", category: "海南特饮", spec: "245ml*24罐/箱", casePack: 24, price: 5.0, cost: 3.1, shelfLifeDays: 270, onHand: 6, inTransit: 0, safety: 24, baseDaily: 31, warehouse: "海口国贸闪电仓" },
  { code: "FC-1005", barcode: "6907992512562", name: "每日鲜语鲜牛奶 250ml", category: "低温乳品", spec: "250ml*12瓶/箱", casePack: 12, price: 11.9, cost: 7.4, shelfLifeDays: 7, onHand: 5, inTransit: 0, safety: 10, baseDaily: 15, warehouse: "海口国贸闪电仓" },
  { code: "FC-1006", barcode: "6923450657713", name: "桃李醇熟切片吐司 200g", category: "短保烘焙", spec: "200g*10袋/箱", casePack: 10, price: 8.5, cost: 5.2, shelfLifeDays: 3, onHand: 4, inTransit: 0, safety: 6, baseDaily: 14, warehouse: "海口国贸闪电仓" },
  { code: "FC-1007", barcode: "6921317905120", name: "鲜食金枪鱼饭团 110g", category: "极短保鲜食", spec: "110g*6个/箱", casePack: 6, price: 7.9, cost: 4.5, shelfLifeDays: 2, onHand: 22, inTransit: 0, safety: 6, baseDaily: 11, warehouse: "海口国贸闪电仓" },
  { code: "FC-1008", barcode: "6901028180566", name: "康师傅红烧牛肉面 桶装", category: "方便速食", spec: "105g*12桶/箱", casePack: 12, price: 5.5, cost: 3.4, shelfLifeDays: 180, onHand: 11, inTransit: 0, safety: 18, baseDaily: 21, warehouse: "海口国贸闪电仓" },
  { code: "FC-1009", barcode: "6924743912018", name: "乐事原味薯片 70g", category: "休闲零食", spec: "70g*20袋/箱", casePack: 20, price: 7.5, cost: 4.6, shelfLifeDays: 270, onHand: 26, inTransit: 0, safety: 16, baseDaily: 14, warehouse: "海口国贸闪电仓" },
  { code: "FC-1010", barcode: "6902083881016", name: "卫龙大面筋辣条 65g", category: "休闲零食", spec: "65g*30包/箱", casePack: 30, price: 4.5, cost: 2.6, shelfLifeDays: 150, onHand: 19, inTransit: 0, safety: 15, baseDaily: 17, warehouse: "海口国贸闪电仓" },
  { code: "FC-1011", barcode: "6903148289105", name: "蕉下便携折叠防晒伞", category: "景区应急日百", spec: "1把/盒", casePack: 1, price: 69.0, cost: 38.0, shelfLifeDays: 1095, onHand: 3, inTransit: 0, safety: 6, baseDaily: 5, warehouse: "三亚湾旅游仓" },
  { code: "FC-1012", barcode: "6920180205182", name: "安耐晒高倍防晒喷雾 60ml", category: "景区应急日百", spec: "60ml*6瓶/盒", casePack: 6, price: 89.0, cost: 54.0, shelfLifeDays: 730, onHand: 4, inTransit: 0, safety: 8, baseDaily: 9, warehouse: "三亚湾旅游仓" },
  { code: "FC-1013", barcode: "6925303721367", name: "三亚应急一次性雨衣 加厚", category: "台风应急日百", spec: "1件*20包/箱", casePack: 20, price: 12.0, cost: 3.5, shelfLifeDays: 1095, onHand: 8, inTransit: 0, safety: 20, baseDaily: 12, warehouse: "三亚湾旅游仓" },
  { code: "FC-1014", barcode: "6901035614221", name: "青岛纯生啤酒 500ml", category: "夜间酒水", spec: "500ml*12罐/箱", casePack: 12, price: 8.0, cost: 4.9, shelfLifeDays: 180, onHand: 10, inTransit: 0, safety: 18, baseDaily: 24, warehouse: "三亚湾旅游仓" },
  { code: "FC-1015", barcode: "6922255451427", name: "手机应急快充数据线 Type-C", category: "数码应急", spec: "1条*10盒/箱", casePack: 10, price: 29.9, cost: 11.0, shelfLifeDays: 1095, onHand: 7, inTransit: 0, safety: 8, baseDaily: 6, warehouse: "三亚湾旅游仓" },
  { code: "FC-1016", barcode: "6902538005141", name: "维达超韧抽纸 3层100抽", category: "日用百货", spec: "100抽*24包/箱", casePack: 24, price: 4.9, cost: 2.7, shelfLifeDays: 1095, onHand: 34, inTransit: 0, safety: 16, baseDaily: 11, warehouse: "三亚湾旅游仓" },
];

function buildLast10Dates(): string[] {
  const out: string[] = [];
  const base = new Date("2026-12-09T00:00:00Z");
  for (let i = 10; i >= 1; i--) {
    const d = new Date(base.getTime() - i * 86400 * 1000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function generateSampleWorkbook(
  preset: "qianniuhua" | "pospal" | "meituan_shangou"
): { filename: string; buffer: Uint8Array } {
  const wb = XLSX.utils.book_new();
  const dates = buildLast10Dates();

  if (preset === "qianniuhua") {
    const stockRows = SAMPLE_SKUS.map((s) => ({
      商品编码: s.code,
      商品条码: s.barcode,
      商品名称: s.name,
      一级分类: s.category,
      规格: s.spec,
      仓库名称: s.warehouse,
      当前库存数量: s.onHand + 3,
      可用库存: s.onHand,
      占用库存: 3,
      在途库存: s.inTransit,
      箱规: s.casePack,
      门店售价: s.price,
      成本价: s.cost,
      安全库存: s.safety,
      保质期天数: s.shelfLifeDays,
      剩余保质期: s.shelfLifeDays <= 3 ? 1 : s.shelfLifeDays,
    }));

    const salesRows: Record<string, string | number>[] = [];
    let orderIdx = 1001;
    for (const d of dates) {
      const isWeekend = new Date(`${d}T00:00:00Z`).getUTCDay() % 6 === 0;
      for (const s of SAMPLE_SKUS) {
        const factor = isWeekend ? 1.35 : 0.95;
        const qty = Math.max(1, Math.round(s.baseDaily * factor));
        salesRows.push({
          订单编号: `QN${d.replace(/-/g, "")}${orderIdx++}`,
          成交时间: `${d} 14:20:00`,
          渠道来源: "美团闪购",
          仓库名称: s.warehouse,
          商品编码: s.code,
          商品条码: s.barcode,
          商品名称: s.name,
          销售数量: qty,
          实际成交单价: s.price,
          实收金额: Number((qty * s.price).toFixed(2)),
        });
      }
    }

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), "商品与实时库存");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows), "近10日销售明细");
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    return {
      filename: "牵牛花_闪电仓商品库存与销售样本.xlsx",
      buffer: new Uint8Array(out),
    };
  }

  if (preset === "pospal") {
    const stockRows = SAMPLE_SKUS.map((s) => ({
      商品条码: s.barcode,
      商品名称: s.name,
      商品分类: s.category,
      规格: s.spec,
      单位: "件",
      门店名称: s.warehouse.replace("闪电仓", "园区便利店").replace("旅游仓", "景区便利店"),
      当前库存: s.onHand,
      销售价: s.price,
      进货价: s.cost,
      预警库存: s.safety,
    }));

    const salesRows: Record<string, string | number>[] = [];
    let sn = 5001;
    for (const d of dates) {
      const isWeekend = new Date(`${d}T00:00:00Z`).getUTCDay() % 6 === 0;
      for (const s of SAMPLE_SKUS) {
        const qty = Math.max(1, Math.round(s.baseDaily * (isWeekend ? 1.4 : 0.9)));
        salesRows.push({
          单据号: `PP-${d.replace(/-/g, "")}-${sn++}`,
          销售时间: `${d} 11:30:00`,
          门店名称: s.warehouse.replace("闪电仓", "园区便利店").replace("旅游仓", "景区便利店"),
          商品条码: s.barcode,
          商品名称: s.name,
          商品分类: s.category,
          销售数量: qty,
          单价: s.price,
          实收金额: Number((qty * s.price).toFixed(2)),
        });
      }
    }

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), "银豹商品库存");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows), "银豹销售单据");
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    return {
      filename: "银豹PosPal_便利店商品库存与销售样本.xlsx",
      buffer: new Uint8Array(out),
    };
  }

  // meituan_shangou
  const stockRows = SAMPLE_SKUS.map((s) => ({
    "SKU ID": `MT-${s.code}`,
    商家自定义编码: s.code,
    "条形码/UPC": s.barcode,
    商品一级分类: s.category,
    商品名称: s.name,
    规格说明: s.spec,
    店铺名称: s.warehouse,
    当前售价: s.price,
    进货价: s.cost,
    库存数量: s.onHand,
    商品状态: "上架",
  }));

  const salesRows: Record<string, string | number>[] = [];
  let mtId = 8001;
  for (const d of dates) {
    const isWeekend = new Date(`${d}T00:00:00Z`).getUTCDay() % 6 === 0;
    for (const s of SAMPLE_SKUS) {
      const qty = Math.max(1, Math.round(s.baseDaily * (isWeekend ? 1.3 : 0.95)));
      salesRows.push({
        订单编号: `MTSG${mtId++}`,
        下单时间: `${d} 20:45:00`,
        订单状态: "已完成",
        店铺名称: s.warehouse,
        商家自定义编码: s.code,
        "条形码/UPC": s.barcode,
        商品名称: s.name,
        购买数量: qty,
        实际成交单价: s.price,
        实付金额: Number((qty * s.price).toFixed(2)),
      });
    }
    // 注入一条退款脏数据验证过滤逻辑
    salesRows.push({
      订单编号: `MTSG-REFUND-${d}`,
      下单时间: `${d} 22:10:00`,
      订单状态: "已退款",
      店铺名称: SAMPLE_SKUS[0].warehouse,
      商家自定义编码: SAMPLE_SKUS[0].code,
      "条形码/UPC": SAMPLE_SKUS[0].barcode,
      商品名称: SAMPLE_SKUS[0].name,
      购买数量: 20,
      实际成交单价: SAMPLE_SKUS[0].price,
      实付金额: 50,
    });
  }

  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows), "美团闪购商品库存");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesRows), "美团闪购订单明细");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return {
    filename: "美团闪购_商品库存与订单明细样本.xlsx",
    buffer: new Uint8Array(out),
  };
}
