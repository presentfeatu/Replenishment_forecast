"use client";

import React, { useEffect, useState } from "react";
import { LlmProtocol } from "@/lib/llmClient";
import { SkuItem } from "@/types/inventory";
import { KeyRound, PlusCircle, Upload, X } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[18px] border border-[#e0e0e0] bg-white p-6">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[21px] leading-[1.19] font-semibold tracking-[-0.2px] text-[#1d1d1f]">
            <KeyRound className="h-5 w-5 text-[#0066cc]" />
            大模型 API 与推送配置
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-[13px] leading-[1.45] text-[#7a7a7a]">
          支持通用 <strong>OpenAI 兼容协议</strong> 与 <strong>Anthropic 协议</strong>，可自由填写任意中转或官方 Base URL、API Key 与模型名称。保存后将同步至服务端，公网其他访客登录后也可直接使用。
        </p>

        {hasServerApiKey && (
          <div className="mt-3 rounded-[11px] border border-[#0066cc]/25 bg-[#0066cc]/[0.06] px-3.5 py-2.5 text-[12px] text-[#0066cc]">
            服务端已配置共享 API Key（<span className="font-mono">{maskedServerApiKey || "****"}</span>），所有访客可直接使用；此处留空保存将保留原 Key，输入新值可覆盖。
          </div>
        )}

        {hasEnvApiKey && !hasServerApiKey && (
          <div className="mt-3 rounded-[11px] bg-[#f5f5f7] px-3.5 py-2.5 text-[12px] text-[#1d1d1f]">
            服务端 .env.local 已配置 API Key（此处留空将自动使用服务端配置）。
          </div>
        )}

        <div className="mt-4 space-y-4">
          {/* 协议切换 */}
          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-[#1d1d1f]">
              接口协议
            </label>
            <div className="flex gap-2 rounded-full bg-[#f5f5f7] p-1 text-[13px]">
              <button
                type="button"
                onClick={() => handleProtocolSwitch("openai")}
                className={`flex-1 rounded-full py-2 transition ${
                  localProtocol === "openai"
                    ? "bg-white font-semibold text-[#1d1d1f] ring-2 ring-[#0071e3]"
                    : "text-[#7a7a7a]"
                }`}
              >
                OpenAI 兼容 (/chat/completions)
              </button>
              <button
                type="button"
                onClick={() => handleProtocolSwitch("anthropic")}
                className={`flex-1 rounded-full py-2 transition ${
                  localProtocol === "anthropic"
                    ? "bg-white font-semibold text-[#1d1d1f] ring-2 ring-[#0071e3]"
                    : "text-[#7a7a7a]"
                }`}
              >
                Anthropic 协议 (/v1/messages)
              </button>
            </div>
          </div>

          {/* 自定义 Base URL */}
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
              API Base URL（自定义地址）
            </label>
            <input
              type="url"
              value={localBaseUrl}
              onChange={(e) => setLocalBaseUrl(e.target.value)}
              placeholder={
                localProtocol === "anthropic"
                  ? "https://api.anthropic.com 或中转站地址"
                  : "https://platform.shuyanai.com/v1"
              }
              className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] text-[#1d1d1f]"
            />
            <p className="mt-1 text-[11px] text-[#7a7a7a]">
              {localProtocol === "anthropic"
                ? "自动补齐 /v1/messages，使用 x-api-key + anthropic-version 鉴权。"
                : "自动补齐 /v1/chat/completions，使用 Authorization: Bearer 鉴权。"}
            </p>
          </div>

          {/* API Key */}
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
              API Key
            </label>
            <input
              type="password"
              value={localKey}
              onChange={(e) => setLocalKey(e.target.value)}
              placeholder={
                hasServerApiKey
                  ? "已配置服务端共享 Key（留空保持不变，填新值覆盖）"
                  : "sk-xxxxxxxxxxxxxxxxxxxxxxxx"
              }
              className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] text-[#1d1d1f]"
            />
          </div>

          {/* 模型名称（自由输入 + 快捷芯片） */}
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
              模型名称（Model ID）
            </label>
            <input
              type="text"
              value={localModel}
              onChange={(e) => setLocalModel(e.target.value)}
              placeholder={
                localProtocol === "anthropic"
                  ? "claude-3-5-sonnet-20241022"
                  : "deepseek-v4.1-flash"
              }
              className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] text-[#1d1d1f]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setLocalModel(p)}
                  className={`rounded-full px-2.5 py-1 text-[11px] transition ${
                    localModel === p
                      ? "bg-[#1d1d1f] text-white"
                      : "bg-[#f5f5f7] text-[#333333] hover:bg-[#e8e8ed]"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* 企微/飞书 Webhook */}
          <div>
            <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
              企业微信 / 飞书群机器人 Webhook（可选）
            </label>
            <input
              type="text"
              value={localWebhook}
              onChange={(e) => setLocalWebhook(e.target.value)}
              placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..."
              className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[13px] text-[#1d1d1f]"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            onClick={onClose}
            className="apple-btn-pearl px-4 py-2 text-[14px]"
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
            className="apple-btn-primary px-6 py-2 text-[14px] disabled:opacity-50"
          >
            {saving ? "同步保存中…" : "保存并同步服务端"}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ImportDataModalProps {
  open: boolean;
  onClose: () => void;
  skus: SkuItem[];
  onImportStockCsv: (csvText: string) => void;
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

const SAMPLE_STOCK_CSV = `skuCode,onHandQty,inTransitQty,remainingShelfDays
SKU-1001,10,0,540
SKU-1002,4,0,290
SKU-2001,2,0,1
SKU-2002,1,0,1
SKU-3001,42,0,2
SKU-5001,15,0,1`;

export function ImportDataModal({
  open,
  onClose,
  skus,
  onImportStockCsv,
  onAppendSales,
}: ImportDataModalProps) {
  const [mode, setMode] = useState<"sales" | "stock">("sales");
  const [stockCsv, setStockCsv] = useState(SAMPLE_STOCK_CSV);

  const [saleSku, setSaleSku] = useState("SKU-2002");
  const [saleQty, setSaleQty] = useState(55);
  const [saleDate, setSaleDate] = useState("2026-12-04");
  const [saleWeekday, setSaleWeekday] = useState("周五");
  const [saleWeather, setSaleWeather] = useState("多云 25℃");

  if (!open) return null;

  const handleStockFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setStockCsv(reader.result);
    };
    reader.readAsText(file, "utf-8");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-[18px] border border-[#e0e0e0] bg-white p-6">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[21px] leading-[1.19] font-semibold tracking-[-0.2px] text-[#1d1d1f]">
            <Upload className="h-5 w-5 text-[#0066cc]" />
            录入流水 / 导入数据
          </h3>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] transition active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Apple 分段胶囊切换 */}
        <div className="mt-4 flex gap-2 rounded-full bg-[#f5f5f7] p-1 text-[13px]">
          <button
            onClick={() => setMode("sales")}
            className={`flex-1 rounded-full py-2 transition ${
              mode === "sales"
                ? "bg-white font-semibold text-[#1d1d1f] ring-2 ring-[#0071e3]"
                : "text-[#7a7a7a]"
            }`}
          >
            录入新销售流水（联动预测均值）
          </button>
          <button
            onClick={() => setMode("stock")}
            className={`flex-1 rounded-full py-2 transition ${
              mode === "stock"
                ? "bg-white font-semibold text-[#1d1d1f] ring-2 ring-[#0071e3]"
                : "text-[#7a7a7a]"
            }`}
          >
            批量导入盘点库存 CSV
          </button>
        </div>

        {mode === "sales" ? (
          <div className="mt-5 space-y-3.5">
            <p className="text-[14px] leading-[1.43] text-[#7a7a7a]">
              录入新的日常销售流水后，银豹引擎将重新聚合该 SKU 的近 3 日 / 近 7 日流水均值，实时刷新预测与订货箱数。
            </p>
            <div>
              <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
                商品 SKU
              </label>
              <select
                value={saleSku}
                onChange={(e) => setSaleSku(e.target.value)}
                className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] text-[#1d1d1f]"
              >
                {skus.map((s) => (
                  <option key={s.skuCode} value={s.skuCode}>
                    {s.skuCode} · {s.name}（{s.isShortShelfLife ? "极短保" : s.category}）
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
                  当日销量（件）
                </label>
                <input
                  type="number"
                  min={0}
                  value={saleQty}
                  onChange={(e) => setSaleQty(Number(e.target.value))}
                  className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] px-3.5 text-[14px] text-[#1d1d1f]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
                  销售日期
                </label>
                <input
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] px-3.5 text-[14px] text-[#1d1d1f]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
                  星期
                </label>
                <select
                  value={saleWeekday}
                  onChange={(e) => setSaleWeekday(e.target.value)}
                  className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] text-[#1d1d1f]"
                >
                  {["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[13px] font-semibold text-[#1d1d1f]">
                  天气 / 事件
                </label>
                <input
                  type="text"
                  value={saleWeather}
                  onChange={(e) => setSaleWeather(e.target.value)}
                  placeholder="多云 25℃"
                  className="h-[42px] w-full rounded-[11px] border border-[#e0e0e0] px-3.5 text-[14px] text-[#1d1d1f]"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 pt-2">
              <button
                onClick={onClose}
                className="apple-btn-pearl px-4 py-2 text-[14px]"
              >
                取消
              </button>
              <button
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
                className="apple-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[14px]"
              >
                <PlusCircle className="h-4 w-4" />
                写入流水并重算
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <p className="text-[14px] leading-[1.43] text-[#7a7a7a]">
              上传盘点 CSV 或载入预置「展会缺货压测」样例，验证全店银豹公式实时重算。
            </p>
            <div className="mt-3 flex items-center justify-between gap-2">
              <label className="apple-btn-pearl inline-flex cursor-pointer items-center gap-1.5 px-3.5 py-2 text-[13px]">
                <Upload className="h-3.5 w-3.5" />
                选择本地 .csv 文件
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={handleStockFile}
                />
              </label>
              <button
                type="button"
                onClick={() => setStockCsv(SAMPLE_STOCK_CSV)}
                className="text-[13px] text-[#0066cc] hover:underline"
              >
                载入「展会缺货压测」样例
              </button>
            </div>
            <textarea
              rows={7}
              value={stockCsv}
              onChange={(e) => setStockCsv(e.target.value)}
              className="mt-3 w-full rounded-[11px] border border-[#e0e0e0] bg-[#f5f5f7] p-3.5 font-mono text-[12px] text-[#1d1d1f]"
            />
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                onClick={onClose}
                className="apple-btn-pearl px-4 py-2 text-[14px]"
              >
                取消
              </button>
              <button
                onClick={() => {
                  onImportStockCsv(stockCsv);
                  onClose();
                }}
                className="apple-btn-primary px-5 py-2 text-[14px]"
              >
                导入库存并实时重算
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
