import fs from "fs";
import path from "path";
import type { SessionPayload } from "./auth.ts";
import {
  atomicWriteJson,
  getAccessKeyById,
  getDataDir,
  listAccessKeys,
} from "./accessKeysStore.ts";

export type AiQuotaFeature = "forecast" | "agents" | "copilot";

export interface AiQuotaLimits {
  forecast: number;
  agents: number;
  copilot: number;
}

export interface FeatureQuotaStatus {
  used: number;
  limit: number;
  remaining: number;
  unlimited: boolean;
}

export interface TenantQuotaSnapshot {
  date: string;
  unlimited: boolean;
  forecast: FeatureQuotaStatus;
  agents: FeatureQuotaStatus;
  copilot: FeatureQuotaStatus;
}

interface DailyUsageRecord {
  date: string;
  forecast: number;
  agents: number;
  copilot: number;
}

type UsageStoreMap = Record<string, DailyUsageRecord>;

export const TENANT_DAILY_LIMITS: AiQuotaLimits = {
  forecast: 5,
  agents: 3,
  copilot: 5,
};

export const DEMO_DAILY_LIMITS: AiQuotaLimits = {
  forecast: 3,
  agents: 2,
  copilot: 3,
};

export const FEATURE_LABELS: Record<AiQuotaFeature, string> = {
  forecast: "AI 气象补货预测",
  agents: "AI 智能店助巡检",
  copilot: "突发场景指令副驾驶",
};

function getQuotaFile(): string {
  return path.join(getDataDir(), "ai-usage-quota.json");
}

/** 按北京时间（UTC+8）自然日统计，每天 00:00 自动重置 */
export function getChinaDateKey(now: Date = new Date()): string {
  const utc8 = new Date(now.getTime() + 8 * 3600 * 1000);
  return utc8.toISOString().slice(0, 10);
}

function readUsageStore(): UsageStoreMap {
  try {
    const filePath = getQuotaFile();
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as UsageStoreMap) : {};
  } catch {
    return {};
  }
}

function getBucketKey(session: SessionPayload | null): string {
  if (!session) return "anonymous";
  if (session.role === "tenant") return `tenant:${session.tenantId}`;
  return `${session.role}:${session.tenantId || "shared"}`;
}

function getLimitsForSession(session: SessionPayload | null): AiQuotaLimits {
  if (!session || session.role === "demo") return DEMO_DAILY_LIMITS;
  if (session.role === "tenant") {
    const rec = getAccessKeyById(session.keyId);
    if (rec?.customLimits) {
      return rec.customLimits;
    }
  }
  return TENANT_DAILY_LIMITS;
}

export function getQuotaSnapshot(
  session: SessionPayload | null,
  now?: Date
): TenantQuotaSnapshot {
  const date = getChinaDateKey(now);
  const unlimited = session?.role === "admin";
  const limits = getLimitsForSession(session);
  const store = readUsageStore();
  const bucket = getBucketKey(session);
  const rec = store[bucket];
  const sameDay = rec && rec.date === date;

  const build = (feature: AiQuotaFeature): FeatureQuotaStatus => {
    const used = sameDay ? Number(rec[feature]) || 0 : 0;
    const limit = limits[feature];
    return {
      used,
      limit,
      remaining: unlimited ? 999 : Math.max(0, limit - used),
      unlimited,
    };
  };

  return {
    date,
    unlimited,
    forecast: build("forecast"),
    agents: build("agents"),
    copilot: build("copilot"),
  };
}

export function getTenantUsageSummary(
  tenantId: string,
  now?: Date
): { date: string; forecast: number; agents: number; copilot: number; limits: AiQuotaLimits } {
  const date = getChinaDateKey(now);
  const store = readUsageStore();
  const rec = store[`tenant:${tenantId}`];
  const sameDay = rec && rec.date === date;
  const keyRec = listAccessKeys().find((k) => k.tenantId === tenantId);
  return {
    date,
    forecast: sameDay ? Number(rec.forecast) || 0 : 0,
    agents: sameDay ? Number(rec.agents) || 0 : 0,
    copilot: sameDay ? Number(rec.copilot) || 0 : 0,
    limits: keyRec?.customLimits || TENANT_DAILY_LIMITS,
  };
}

export function resetTenantDailyQuota(tenantId: string): void {
  const store = readUsageStore();
  delete store[`tenant:${tenantId}`];
  atomicWriteJson(getQuotaFile(), store);
}

export function consumeAiQuota(
  session: SessionPayload | null,
  feature: AiQuotaFeature,
  now?: Date
): {
  allowed: boolean;
  error?: string;
  snapshot: TenantQuotaSnapshot;
} {
  if (session?.role === "admin") {
    return {
      allowed: true,
      snapshot: getQuotaSnapshot(session, now),
    };
  }

  const date = getChinaDateKey(now);
  const limits = getLimitsForSession(session);
  const limit = limits[feature];
  const store = readUsageStore();
  const bucket = getBucketKey(session);
  const existing = store[bucket];
  const current: DailyUsageRecord =
    existing && existing.date === date
      ? {
          date,
          forecast: Number(existing.forecast) || 0,
          agents: Number(existing.agents) || 0,
          copilot: Number(existing.copilot) || 0,
        }
      : { date, forecast: 0, agents: 0, copilot: 0 };

  if (current[feature] >= limit) {
    return {
      allowed: false,
      error: `今日「${FEATURE_LABELS[feature]}」体验次数已达上限（${current[feature]}/${limit} 次）。因 AI 推理消耗真实模型 Token，每日 00:00 自动重置额度，如需临时提额请联系管理员。`,
      snapshot: getQuotaSnapshot(session, now),
    };
  }

  current[feature] += 1;
  store[bucket] = current;

  // 清理过期日期的旧记录，防止文件膨胀
  for (const key of Object.keys(store)) {
    if (store[key]?.date !== date) {
      delete store[key];
    }
  }

  atomicWriteJson(getQuotaFile(), store);

  return {
    allowed: true,
    snapshot: getQuotaSnapshot(session, now),
  };
}
