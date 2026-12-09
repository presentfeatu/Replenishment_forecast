import fs from "fs";
import path from "path";
import { LlmProtocol } from "@/lib/llmClient";

export interface ServerLlmSettings {
  protocol: LlmProtocol;
  baseUrl: string;
  apiKey: string;
  model: string;
  webhookUrl: string;
  updatedAt: string;
}

export interface PublicServerLlmSettings {
  protocol: LlmProtocol;
  baseUrl: string;
  model: string;
  webhookUrl: string;
  hasServerApiKey: boolean;
  maskedApiKey: string;
  hasEnvApiKey: boolean;
  updatedAt: string | null;
}

const SETTINGS_FILE =
  process.env.SETTINGS_FILE_PATH ||
  path.join(process.cwd(), ".data", "llm-settings.json");

const globalForSettings = globalThis as typeof globalThis & {
  __opcServerLlmSettings?: ServerLlmSettings | null;
};

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}****`;
  }
  return `${trimmed.slice(0, 5)}****${trimmed.slice(-4)}`;
}

export function hasEnvLlmApiKey(): boolean {
  return Boolean(
    process.env.LLM_API_KEY?.trim() || process.env.DEEPSEEK_API_KEY?.trim()
  );
}

export function readServerSettings(): ServerLlmSettings | null {
  if (globalForSettings.__opcServerLlmSettings) {
    return globalForSettings.__opcServerLlmSettings;
  }

  try {
    if (!fs.existsSync(SETTINGS_FILE)) {
      return null;
    }
    const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<ServerLlmSettings>;
    if (!parsed || typeof parsed !== "object") return null;

    const protocol: LlmProtocol =
      parsed.protocol === "anthropic" ? "anthropic" : "openai";
    const normalized: ServerLlmSettings = {
      protocol,
      baseUrl: typeof parsed.baseUrl === "string" ? parsed.baseUrl.trim() : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
      model: typeof parsed.model === "string" ? parsed.model.trim() : "",
      webhookUrl:
        typeof parsed.webhookUrl === "string" ? parsed.webhookUrl.trim() : "",
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
    globalForSettings.__opcServerLlmSettings = normalized;
    return normalized;
  } catch {
    return null;
  }
}

export function saveServerSettings(input: {
  protocol?: LlmProtocol;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  webhookUrl?: string;
  clearApiKey?: boolean;
}): ServerLlmSettings {
  const existing = readServerSettings();
  const protocol: LlmProtocol =
    input.protocol === "anthropic"
      ? "anthropic"
      : input.protocol === "openai"
      ? "openai"
      : existing?.protocol || "openai";

  const nextApiKey = input.clearApiKey
    ? ""
    : typeof input.apiKey === "string" && input.apiKey.trim()
    ? input.apiKey.trim()
    : existing?.apiKey || "";

  const next: ServerLlmSettings = {
    protocol,
    baseUrl:
      typeof input.baseUrl === "string"
        ? input.baseUrl.trim()
        : existing?.baseUrl || "",
    apiKey: nextApiKey,
    model:
      typeof input.model === "string"
        ? input.model.trim()
        : existing?.model || "",
    webhookUrl:
      typeof input.webhookUrl === "string"
        ? input.webhookUrl.trim()
        : existing?.webhookUrl || "",
    updatedAt: new Date().toISOString(),
  };

  globalForSettings.__opcServerLlmSettings = next;

  try {
    fs.mkdirSync(path.dirname(SETTINGS_FILE), { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2), {
      encoding: "utf-8",
      mode: 0o600,
    });
  } catch {
    // 若运行环境为只读文件系统，仍保留内存级共享配置
  }

  return next;
}

export function getPublicServerSettings(): PublicServerLlmSettings {
  const saved = readServerSettings();
  const protocol: LlmProtocol =
    saved?.protocol ||
    (process.env.LLM_PROTOCOL?.trim().toLowerCase() === "anthropic"
      ? "anthropic"
      : "openai");

  const defaultBaseUrl =
    protocol === "anthropic"
      ? "https://platform.shuyanai.com"
      : "https://platform.shuyanai.com/v1";

  const defaultModel =
    protocol === "anthropic"
      ? "claude-3-5-sonnet-20241022"
      : "deepseek-v4.1-flash";

  return {
    protocol,
    baseUrl:
      saved?.baseUrl ||
      process.env.LLM_BASE_URL?.trim() ||
      process.env.DEEPSEEK_BASE_URL?.trim() ||
      defaultBaseUrl,
    model:
      saved?.model ||
      process.env.LLM_MODEL?.trim() ||
      process.env.DEEPSEEK_MODEL?.trim() ||
      defaultModel,
    webhookUrl: saved?.webhookUrl || process.env.NOTIFY_WEBHOOK_URL?.trim() || "",
    hasServerApiKey: Boolean(saved?.apiKey),
    maskedApiKey: saved?.apiKey ? maskApiKey(saved.apiKey) : "",
    hasEnvApiKey: hasEnvLlmApiKey(),
    updatedAt: saved?.updatedAt || null,
  };
}
