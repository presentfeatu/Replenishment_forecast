"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { DarkSelect } from "@/components/DarkSelect";
import { LlmProtocol } from "@/lib/llmClient";
import {
  detectPresetAndMapping,
  parseWorkbookBuffer,
  transformCatalogStockRows,
  transformSalesRows,
  type ParsedWorkbook,
} from "@/lib/excelAdapters";
import type {
  PlatformPresetKey,
  SalesRecord,
  SkuItem,
} from "@/types/inventory";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  PlusCircle,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

type SamplePresetKey = "qianniuhua" | "pospal" | "meituan_shangou";

const SAMPLE_META: Record<
  SamplePresetKey,
  { shortLabel: string; filename: string }
> = {
  qianniuhua: {
    shortLabel: "牵牛花",
    filename: "牵牛花_闪电仓商品库存与销售样本.xlsx",
  },
  pospal: {
    shortLabel: "银豹",
    filename: "银豹PosPal_便利店商品库存与销售样本.xlsx",
  },
  meituan_shangou: {
    shortLabel: "美团闪购",
    filename: "美团闪购_商品库存与订单明细样本.xlsx",
  },
};

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  role?: "admin" | "tenant" | "demo";
  protocol: LlmProtocol;
  baseUrl: string;
  apiKey: string;
  model: string;
  webhookUrl: string;
  hasEnvApiKey: boolean;
  hasServerApiKey?: boolean;
  maskedServerApiKey?: string;
  saving?: boolean;
  onSave: (cfg: {
    protocol: LlmProtocol;
    baseUrl: string;
    apiKey: string;
    model: string;
    webhookUrl: string;
  }) => void | Promise<void>;
}

const OPENAI_MODEL_PRESETS = ["deepseek-v4.1-flash", "deepseek-v4-pro", "gpt-4o-mini"];
const CLAUDE_MODEL_PRESETS = [
  "claude-3-5-sonnet-20241022",
  "claude-sonnet-4-20250514",
  "claude-3-5-haiku-20241022",
];

export function SettingsModal({
  open,
  onClose,
  role = "demo",
  protocol,
  baseUrl,
  apiKey,
  model,
  webhookUrl,
  hasEnvApiKey,
  hasServerApiKey = false,
  maskedServerApiKey = "",
  saving = false,
  onSave,
}: SettingsModalProps) {
  const [localProtocol, setLocalProtocol] = useState<LlmProtocol>(protocol);
  const [localBaseUrl, setLocalBaseUrl] = useState(baseUrl);
  const [localKey, setLocalKey] = useState(apiKey);
  const [localModel, setLocalModel] = useState(model);
  const [localWebhook, setLocalWebhook] = useState(webhookUrl);

  useEffect(() => {
    if (!open) return;
    setLocalProtocol(protocol);
    setLocalBaseUrl(baseUrl);
    setLocalKey(apiKey);
    setLocalModel(model);
    setLocalWebhook(webhookUrl);
  }, [open, protocol, baseUrl, apiKey, model, webhookUrl]);

  if (!open) return null;

  const isAdmin = role === "admin";

  const handleProtocolSwitch = (next: LlmProtocol) => {
    setLocalProtocol(next);
    if (next === "anthropic") {
      if (!localBaseUrl || localBaseUrl === "https://platform.shuyanai.com/v1") {
        setLocalBaseUrl("https://platform.shuyanai.com");
      }
      if (!localModel || OPENAI_MODEL_PRESETS.includes(localModel)) {
        setLocalModel("claude-3-5-sonnet-20241022");
      }
    } else {
      if (!localBaseUrl || localBaseUrl === "https://platform.shuyanai.com") {
        setLocalBaseUrl("https://platform.shuyanai.com/v1");
      }
      if (!localModel || CLAUDE_MODEL_PRESETS.includes(localModel)) {
        setLocalModel("deepseek-v4.1-flash");
      }
    }
  };

  const presets =
    localProtocol === "anthropic" ? CLAUDE_MODEL_PRESETS : OPENAI_MODEL_PRESETS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="gd-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#ceff00]">
              {isAdmin ? "SETTINGS // GLOBAL ADMIN" : "NOTIFICATION // WEBHOOK"}
            </div>
            <h3 className="mt-1 flex items-center gap-2 text-lg font-semibold text-[#ececee]">
              <KeyRound className="h-4 w-4 text-[#ceff00]" />
              {isAdmin ? "全局模型与群推送配置" : "群机器人推送配置（飞书 / 企微）"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#26262a] text-[#a0a0a8] transition hover:text-[#ececee]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isAdmin && (
          <div className="mt-4 rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5 text-xs leading-relaxed text-[#a0a0a8]">
            绑定您的飞书或企业微信群机器人 Webhook 后，AI 智能店助生成的每日补货晨报与断货红警将自动推送到指定工作群，仅对您的门店生效。
          </div>
        )}

        {isAdmin && (
          <div className="mt-4 space-y-4">
            <div className="rounded-[8px] border border-[#ceff00]/30 bg-[#ceff00]/[0.06] px-3.5 py-2.5 text-xs text-[#ececee]">
              {hasServerApiKey
                ? `全局共享 Key 已托管（${maskedServerApiKey || "****"}），留空保存将保留原 Key。`
                : hasEnvApiKey
                ? "当前使用服务端环境变量 API Key。"
                : "尚未配置全局 API Key，填写后所有试用客户将直接使用实时 AI 推理。"}
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#a0a0a8]">
                接口协议
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[#29292e] bg-[#161618] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => handleProtocolSwitch("openai")}
                  className={`rounded-[6px] py-2 font-medium transition ${
                    localProtocol === "openai"
                      ? "bg-[#ceff00] text-[#161618]"
                      : "text-[#a0a0a8] hover:text-[#ececee]"
                  }`}
                >
                  OpenAI 兼容
                </button>
                <button
                  type="button"
                  onClick={() => handleProtocolSwitch("anthropic")}
                  className={`rounded-[6px] py-2 font-medium transition ${
                    localProtocol === "anthropic"
                      ? "bg-[#ceff00] text-[#161618]"
                      : "text-[#a0a0a8] hover:text-[#ececee]"
                  }`}
                >
                  Anthropic 协议
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#a0a0a8]">API Base URL</label>
              <input
                type="url"
                value={localBaseUrl}
                onChange={(e) => setLocalBaseUrl(e.target.value)}
                className="gd-input h-10 w-full px-3 font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#a0a0a8]">API Key</label>
              <input
                type="password"
                value={localKey}
                onChange={(e) => setLocalKey(e.target.value)}
                placeholder={hasServerApiKey ? "留空保持不变，填新值覆盖" : "sk-..."}
                className="gd-input h-10 w-full px-3 font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#a0a0a8]">模型 ID</label>
              <input
                type="text"
                value={localModel}
                onChange={(e) => setLocalModel(e.target.value)}
                className="gd-input h-10 w-full px-3 font-mono text-xs"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setLocalModel(p)}
                    className={`rounded px-2 py-1 font-mono text-[11px] transition ${
                      localModel === p
                        ? "bg-[#ceff00] text-[#161618] font-semibold"
                        : "bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4">
          <label className="mb-1 block text-xs font-medium text-[#a0a0a8]">
            企业微信 / 飞书群机器人 Webhook（选填）
          </label>
          <input
            type="text"
            value={localWebhook}
            onChange={(e) => setLocalWebhook(e.target.value)}
            placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
            className="gd-input h-10 w-full px-3 font-mono text-xs"
          />
        </div>

        <div className="mt-6 flex items-center justify-between gap-2.5 border-t border-[#29292e] pt-4">
          {isAdmin ? (
            <Link
              href="/admin"
              className="font-mono text-xs text-[#ceff00] hover:underline"
            >
              前往 /admin 管理密钥 →
            </Link>
          ) : (
            <span className="text-[11px] text-[#82828b]">配置仅对当前租户生效</span>
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="gd-btn-secondary px-4 py-2 text-xs"
            >
              取消
            </button>
            <button
              disabled={saving}
              onClick={async () => {
                await onSave({
                  protocol: localProtocol,
                  baseUrl: localBaseUrl.trim(),
                  apiKey: localKey.trim(),
                  model: localModel.trim(),
                  webhookUrl: localWebhook.trim(),
                });
                onClose();
              }}
              className="gd-btn-primary px-5 py-2 text-xs disabled:opacity-50"
            >
              {saving ? "保存中…" : "保存配置"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface ImportedWarehousePayload {
  mode: "upsert" | "replace";
  warehouseBatches: Array<{
    warehouseName?: string;
    skus?: SkuItem[];
    sales?: SalesRecord[];
  }>;
  summaryText: string;
}

interface ImportDataModalProps {
  open: boolean;
  onClose: () => void;
  skus: SkuItem[];
  onImportExcelBatches: (payload: ImportedWarehousePayload) => Promise<void> | void;
  onAppendSales: (
    rows: Array<{
      date: string;
      weekday: string;
      weather: string;
      skuCode: string;
      qty: number;
    }>
  ) => void;
}

const CATALOG_MAPPING_FIELDS: Array<{ key: string; label: string; required?: boolean }> = [
  { key: "skuCode", label: "商品编码 / SKU", required: true },
  { key: "barcode", label: "69 条码" },
  { key: "name", label: "商品名称", required: true },
  { key: "category", label: "商品分类" },
  { key: "warehouseName", label: "仓库 / 门店名称" },
  { key: "onHandQty", label: "可用 / 当前库存", required: true },
  { key: "inTransitQty", label: "在途库存" },
  { key: "casePack", label: "箱规 / 包装数" },
  { key: "spec", label: "规格（自动提取箱规）" },
  { key: "price", label: "售价" },
  { key: "cost", label: "进货 / 成本价" },
  { key: "shelfLifeDays", label: "保质期天数" },
];

const SALES_MAPPING_FIELDS: Array<{ key: string; label: string; required?: boolean }> = [
  { key: "date", label: "成交 / 下单时间", required: true },
  { key: "skuCode", label: "商品编码 / 条码", required: true },
  { key: "skuName", label: "商品名称" },
  { key: "qty", label: "销售数量", required: true },
  { key: "revenue", label: "实收 / 销售额" },
  { key: "orderStatus", label: "订单状态（过滤退款）" },
  { key: "warehouseName", label: "仓库 / 门店名称" },
];

export function ImportDataModal({
  open,
  onClose,
  skus,
  onImportExcelBatches,
  onAppendSales,
}: ImportDataModalProps) {
  const [tab, setTab] = useState<"excel" | "manual" | "connectors">("excel");
  const [preset, setPreset] = useState<PlatformPresetKey>("qianniuhua");
  const [importMode, setImportMode] = useState<"upsert" | "replace">("upsert");

  const [fileName, setFileName] = useState("");
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [dataKind, setDataKind] = useState<"catalog_stock" | "sales">("catalog_stock");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [parseError, setParseError] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [importing, setImporting] = useState(false);

  // Quick manual single-sale entry
  const [saleSku, setSaleSku] = useState(skus[0]?.skuCode || "");
  const [saleQty, setSaleQty] = useState(25);
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));
  const [saleWeekday, setSaleWeekday] = useState("周三");
  const [saleWeather, setSaleWeather] = useState("多云 25℃");

  useEffect(() => {
    if (skus.length > 0 && !skus.some((s) => s.skuCode === saleSku)) {
      setSaleSku(skus[0].skuCode);
    }
  }, [skus, saleSku]);

  if (!open) return null;

  const applySheetDetection = (
    wb: ParsedWorkbook,
    sheetName: string,
    preferred: PlatformPresetKey
  ) => {
    const sheet = wb.sheets[sheetName];
    if (!sheet) return;
    const detected = detectPresetAndMapping(sheet.headers, preferred);
    setSelectedSheet(sheetName);
    setDataKind(detected.dataKind);
    setMapping(detected.mapping);
  };

  const loadWorkbookFromBuffer = (
    name: string,
    buf: ArrayBuffer,
    targetPreset: PlatformPresetKey
  ) => {
    const parsed = parseWorkbookBuffer(buf);
    if (parsed.sheetNames.length === 0) {
      setParseError("未在文件中检测到有效工作表");
      return;
    }
    setFileName(name);
    setWorkbook(parsed);
    applySheetDetection(parsed, parsed.sheetNames[0], targetPreset);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const buf = await file.arrayBuffer();
      loadWorkbookFromBuffer(file.name, buf, preset);
    } catch {
      setParseError("文件解析失败，请确认上传的是标准 .xlsx / .xls / .csv 表格");
    }
  };

  const handleOneClickUploadSample = async () => {
    if (loadingSample || importing) return;
    const targetPreset: SamplePresetKey =
      preset === "custom" ? "qianniuhua" : preset;
    if (preset === "custom") {
      setPreset(targetPreset);
    }
    setLoadingSample(true);
    setParseError(null);
    try {
      const res = await fetch(`/api/samples/${targetPreset}`);
      if (!res.ok) {
        throw new Error("获取仿真样本失败，请稍后重试");
      }
      const buf = await res.arrayBuffer();
      loadWorkbookFromBuffer(
        SAMPLE_META[targetPreset].filename,
        buf,
        targetPreset
      );
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "仿真样本加载失败，请稍后重试"
      );
    } finally {
      setLoadingSample(false);
    }
  };

  const currentSheet = workbook && selectedSheet ? workbook.sheets[selectedSheet] : null;

  const handleConfirmExcelImport = async () => {
    if (!workbook || !currentSheet || importing) return;
    setImporting(true);
    setParseError(null);
    try {
      // 如果一个工作簿同时包含 2 个 Sheet（例如“商品与库存” + “销售明细”），允许一次性合并导入！
      const warehouseBatchMap = new Map<
        string,
        { warehouseName?: string; skus?: SkuItem[]; sales?: SalesRecord[] }
      >();
      const notes: string[] = [];

      const ensureBucket = (whName: string) => {
        const key = whName.trim();
        let b = warehouseBatchMap.get(key);
        if (!b) {
          b = { warehouseName: key || undefined };
          warehouseBatchMap.set(key, b);
        }
        return b;
      };

      const processSheet = (
        sheetRows: Record<string, unknown>[],
        kind: "catalog_stock" | "sales",
        colMap: Record<string, string>
      ) => {
        if (kind === "catalog_stock") {
          const res = transformCatalogStockRows(sheetRows, colMap);
          for (const [wh, list] of Object.entries(res.byWarehouse)) {
            const b = ensureBucket(wh);
            b.skus = [...(b.skus || []), ...list];
          }
          if (res.repairedBarcodes > 0) {
            notes.push(`自动修复 ${res.repairedBarcodes} 个科学计数法条码`);
          }
        } else {
          const res = transformSalesRows(sheetRows, colMap);
          for (const [wh, list] of Object.entries(res.byWarehouse)) {
            const b = ensureBucket(wh);
            b.sales = [...(b.sales || []), ...list];
          }
          if (res.filteredRefundRows > 0) {
            notes.push(`自动剔除 ${res.filteredRefundRows} 条退款/取消单`);
          }
        }
      };

      // 先处理当前用户确认映射的 Sheet
      processSheet(currentSheet.rows, dataKind, mapping);

      // 若同一工作簿还有其他互补 Sheet（如仿真包里的第 2 张销售流水 Sheet），自动识别一并导入
      for (const otherName of workbook.sheetNames) {
        if (otherName === selectedSheet) continue;
        const other = workbook.sheets[otherName];
        if (!other || other.rows.length === 0) continue;
        const det = detectPresetAndMapping(other.headers, preset);
        if (det.dataKind !== dataKind) {
          processSheet(other.rows, det.dataKind, det.mapping);
          notes.push(`已联动导入同文件「${otherName}」`);
        }
      }

      const warehouseBatches = Array.from(warehouseBatchMap.values());
      if (warehouseBatches.length === 0) {
        setParseError("未识别到有效商品或流水行，请检查下方列映射");
        setImporting(false);
        return;
      }

      await onImportExcelBatches({
        mode: importMode,
        warehouseBatches,
        summaryText: notes.join(" · "),
      });
      setImporting(false);
      onClose();
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "导入失败");
      setImporting(false);
    }
  };

  const fields =
    dataKind === "catalog_stock" ? CATALOG_MAPPING_FIELDS : SALES_MAPPING_FIELDS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="gd-card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#29292e] px-6 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#ceff00]">
              DATA IMPORT // EXCEL &amp; MULTI-WAREHOUSE
            </div>
            <h3 className="mt-0.5 flex items-center gap-2 text-lg font-semibold text-[#ececee]">
              <FileSpreadsheet className="h-4 w-4 text-[#ceff00]" />
              多平台 Excel 智能导入向导
            </h3>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex gap-1.5 border-b border-[#29292e] bg-[#161618] px-6 py-2.5 text-xs">
          {[
            { id: "excel" as const, label: "原生 Excel / CSV 批量导入（支持 5,000+ SKU）" },
            { id: "manual" as const, label: "单条补录销售流水" },
            { id: "connectors" as const, label: "平台 API 连接器" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-[7px] px-3 py-1.5 font-medium transition ${
                tab === t.id
                  ? "bg-[#ceff00] text-[#161618] font-semibold"
                  : "text-[#a0a0a8] hover:text-[#ececee]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === "excel" && (
            <div className="space-y-5">
              {/* Step 1: Platform preset + downloadable sample kits */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#a0a0a8]">
                    01 // 选择数据来源系统
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-[#82828b]">下载仿真样本:</span>
                    <a
                      href="/api/samples/qianniuhua"
                      className="inline-flex items-center gap-1 rounded border border-[#29292e] bg-[#232327] px-2 py-0.5 text-[#ceff00] hover:border-[#ceff00]/50"
                    >
                      <Download className="h-3 w-3" />
                      牵牛花.xlsx
                    </a>
                    <a
                      href="/api/samples/pospal"
                      className="inline-flex items-center gap-1 rounded border border-[#29292e] bg-[#232327] px-2 py-0.5 text-[#ececee] hover:border-[#383840]"
                    >
                      <Download className="h-3 w-3" />
                      银豹.xlsx
                    </a>
                    <a
                      href="/api/samples/meituan_shangou"
                      className="inline-flex items-center gap-1 rounded border border-[#29292e] bg-[#232327] px-2 py-0.5 text-[#ececee] hover:border-[#383840]"
                    >
                      <Download className="h-3 w-3" />
                      美团闪购.xlsx
                    </a>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { key: "qianniuhua" as const, title: "美团牵牛花", sub: "闪电仓主流" },
                    { key: "pospal" as const, title: "银豹 PosPal", sub: "便利店收银" },
                    { key: "meituan_shangou" as const, title: "美团闪购", sub: "商家后台导出" },
                    { key: "custom" as const, title: "自定义表格", sub: "手动列映射" },
                  ].map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => {
                        setPreset(p.key);
                        if (workbook && selectedSheet) {
                          applySheetDetection(workbook, selectedSheet, p.key);
                        }
                      }}
                      className={`rounded-[8px] border p-3 text-left transition ${
                        preset === p.key
                          ? "border-[#ceff00] bg-[#ceff00]/[0.08]"
                          : "border-[#29292e] bg-[#161618] hover:border-[#383840]"
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#ececee]">
                        {p.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#82828b]">{p.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: File Dropzone */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#a0a0a8]">
                    02 // 上传原生导出表（.xlsx / .xls / .csv）
                  </span>
                  <button
                    type="button"
                    disabled={loadingSample || importing}
                    onClick={handleOneClickUploadSample}
                    className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#ceff00]/60 bg-[#ceff00]/15 px-3 py-1 text-xs font-semibold text-[#ceff00] transition hover:bg-[#ceff00]/25 disabled:opacity-50"
                  >
                    {loadingSample ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>正在载入仿真样本…</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          一键上传仿真样本（
                          {preset === "custom"
                            ? "牵牛花"
                            : SAMPLE_META[preset].shortLabel}
                          ）
                        </span>
                      </>
                    )}
                  </button>
                </div>
                <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed border-[#383840] bg-[#161618] px-6 py-6 text-center transition hover:border-[#ceff00]/60">
                  <Upload className="h-6 w-6 text-[#ceff00]" />
                  <div className="mt-2 text-sm font-medium text-[#ececee]">
                    {fileName ? `已载入：${fileName}` : "点击选择或拖拽 Excel / CSV 文件"}
                  </div>
                  <div className="mt-1 text-xs text-[#82828b]">
                    支持多 Sheet 联合导入（如同时含「商品与库存」与「销售流水」）、自动按「仓库/门店名称」拆仓
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                </label>
              </div>

              {/* Step 3: Sheet Selector + Mapping + Preview */}
              {workbook && currentSheet && (
                <div className="space-y-4 rounded-[10px] border border-[#29292e] bg-[#161618] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-[#82828b]">工作表:</span>
                      {workbook.sheetNames.map((sn) => (
                        <button
                          key={sn}
                          type="button"
                          onClick={() => applySheetDetection(workbook, sn, preset)}
                          className={`rounded px-2.5 py-1 text-xs transition ${
                            selectedSheet === sn
                              ? "bg-[#ceff00] text-[#161618] font-semibold"
                              : "bg-[#232327] text-[#a0a0a8]"
                          }`}
                        >
                          {sn} ({workbook.sheets[sn].rows.length}行)
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <DarkSelect
                        value={dataKind}
                        onChange={(v) =>
                          setDataKind(v as "catalog_stock" | "sales")
                        }
                        size="sm"
                        className="w-44"
                        options={[
                          { value: "catalog_stock", label: "数据类型：商品与库存表" },
                          { value: "sales", label: "数据类型：销售流水明细" },
                        ]}
                      />

                      {dataKind === "catalog_stock" && (
                        <DarkSelect
                          value={importMode}
                          onChange={(v) =>
                            setImportMode(v as "upsert" | "replace")
                          }
                          size="sm"
                          className="w-44"
                          options={[
                            { value: "upsert", label: "合并更新（保留历史流水）" },
                            { value: "replace", label: "清空重建商品档案" },
                          ]}
                        />
                      )}
                    </div>
                  </div>

                  {/* Column Mapping Grid */}
                  <div>
                    <div className="mb-2 font-mono text-[11px] text-[#ceff00]">
                      自动识别列映射（如有列名差异可下拉微调）
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {fields.map((f) => (
                        <div key={f.key} className="rounded bg-[#1d1d20] p-2">
                          <label className="mb-1 block text-[11px] text-[#a0a0a8]">
                            {f.label}
                            {f.required && <span className="text-[#ceff00]"> *</span>}
                          </label>
                          <DarkSelect
                            value={mapping[f.key] || ""}
                            onChange={(val) =>
                              setMapping((prev) => ({
                                ...prev,
                                [f.key]: val,
                              }))
                            }
                            size="sm"
                            options={[
                              { value: "", label: "（忽略 / 自动补齐）" },
                              ...currentSheet.headers.map((h) => ({
                                value: h,
                                label: h,
                              })),
                            ]}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Preview first 3 rows */}
                  <div className="overflow-x-auto rounded border border-[#29292e]">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead className="bg-[#1d1d20] text-[#82828b]">
                        <tr>
                          {currentSheet.headers.slice(0, 7).map((h) => (
                            <th key={h} className="px-2.5 py-1.5 whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#29292e] text-[#a0a0a8]">
                        {currentSheet.rows.slice(0, 3).map((r, idx) => (
                          <tr key={idx}>
                            {currentSheet.headers.slice(0, 7).map((h) => (
                              <td
                                key={h}
                                className="max-w-[140px] truncate px-2.5 py-1.5"
                              >
                                {String(r[h] ?? "")}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {parseError && (
                <div className="flex items-center gap-2 rounded-[8px] border border-[#ef4444]/40 bg-[#ef4444]/10 px-3.5 py-2.5 text-xs text-[#fca5a5]">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {tab === "manual" && (
            <div className="space-y-4">
              <p className="text-xs text-[#a0a0a8]">
                单条录入新销售流水后，系统将实时重新聚合该 SKU 的近 3 日 / 近 7 日流水均值并刷新建议箱数。
              </p>
              {skus.length === 0 ? (
                <div className="rounded-[8px] border border-[#29292e] bg-[#161618] p-4 text-xs text-[#82828b]">
                  当前仓库暂无 SKU，请先切换到「原生 Excel 导入」上传商品档案。
                </div>
              ) : (
                <>
                  <div>
                    <label className="mb-1 block text-xs text-[#a0a0a8]">商品 SKU</label>
                    <DarkSelect
                      value={saleSku}
                      onChange={setSaleSku}
                      options={skus.slice(0, 200).map((s) => ({
                        value: s.skuCode,
                        label: `${s.skuCode} · ${s.name}`,
                        badge: s.category,
                      }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#a0a0a8]">当日销量（件）</label>
                      <input
                        type="number"
                        min={0}
                        value={saleQty}
                        onChange={(e) => setSaleQty(Number(e.target.value))}
                        className="gd-input h-10 w-full px-3 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#a0a0a8]">销售日期</label>
                      <input
                        type="date"
                        value={saleDate}
                        onChange={(e) => setSaleDate(e.target.value)}
                        className="gd-input h-10 w-full px-3 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs text-[#a0a0a8]">星期</label>
                      <DarkSelect
                        value={saleWeekday}
                        onChange={setSaleWeekday}
                        placement="top"
                        options={["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map(
                          (w) => ({ value: w, label: w })
                        )}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-[#a0a0a8]">天气 / 事件</label>
                      <input
                        type="text"
                        value={saleWeather}
                        onChange={(e) => setSaleWeather(e.target.value)}
                        className="gd-input h-10 w-full px-3 text-xs"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {tab === "connectors" && (
            <div className="space-y-4">
              <p className="text-xs text-[#a0a0a8]">
                当前已默认开通原生 Excel 零门槛导入与采购单回导；后续付费转正可无缝升级为 POS/ERP 接口自动同步。
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* 已开通 · 当前可用 */}
                <div className="flex flex-col justify-between rounded-[12px] border border-[#22c55e]/50 bg-[#22c55e]/[0.05] p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#ececee]">
                        <FileSpreadsheet className="h-4 w-4 text-[#22c55e]" />
                        牵牛花 / 银豹 / 美团闪购 Excel
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#22c55e]/40 bg-[#22c55e]/15 px-2 py-0.5 text-[10px] font-semibold text-[#4ade80]">
                        <CheckCircle2 className="h-3 w-3" />
                        当前可用
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#d4d4d8]">
                      支持原表零修改直接拖入，自动修复 69 条码、过滤退款单、按仓库自动拆分，并一键导出原系统采购单 .xlsx。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("excel")}
                    className="gd-btn-primary mt-4 inline-flex h-8 w-full items-center justify-center gap-1.5 text-xs"
                  >
                    立即去导入 Excel
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* 未开通 · 进阶通道 */}
                <div className="flex flex-col justify-between rounded-[12px] border border-dashed border-[#383840] bg-[#161618]/70 p-4 opacity-85">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#a0a0a8]">
                        <Link2 className="h-4 w-4 text-[#82828b]" />
                        银豹 OpenAPI V3 自动同步
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#29292e] bg-[#232327] px-2 py-0.5 text-[10px] font-medium text-[#82828b]">
                        <Lock className="h-3 w-3" />
                        未开通 · 进阶版
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[#82828b]">
                      面向已开通银豹专业版/旗舰版 OpenAPI 的连锁客户，支持每早 07:30 自动拉取商品库存与昨日销售单据，免去手工导表。
                    </p>
                  </div>
                  <div className="mt-4 rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-3 py-1.5 text-center text-[11px] text-[#82828b]">
                    需付费转正后联系管理员开通
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#29292e] bg-[#161618] px-6 py-3.5">
          <button onClick={onClose} className="gd-btn-secondary px-4 py-2 text-xs">
            取消
          </button>
          {tab === "excel" && (
            <button
              type="button"
              disabled={!workbook || importing}
              onClick={handleConfirmExcelImport}
              className="gd-btn-primary px-5 py-2 text-xs disabled:opacity-40"
            >
              {importing ? "正在解析并落盘…" : "确认导入并实时重算"}
            </button>
          )}
          {tab === "manual" && skus.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onAppendSales([
                  {
                    date: saleDate,
                    weekday: saleWeekday,
                    weather: saleWeather,
                    skuCode: saleSku,
                    qty: Math.max(0, Math.round(saleQty)),
                  },
                ]);
                onClose();
              }}
              className="gd-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              写入流水并重算
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
