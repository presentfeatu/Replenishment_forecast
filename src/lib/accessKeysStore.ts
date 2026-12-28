import crypto from "crypto";
import fs from "fs";
import path from "path";
import type { NextRequest } from "next/server";
import { AUTH_COOKIE_NAME, type SessionPayload, verifySessionToken } from "./auth.ts";

export interface AccessKeyRecord {
  keyId: string;
  tenantId: string;
  companyName: string;
  email: string;
  platform: string;
  storeCount: number;
  keyHash: string;
  keyPreview: string;
  status: "active" | "revoked";
  allowUpload?: boolean;
  excludeFromPilotProgress?: boolean;
  uploadRequestedAt?: string | null;
  customLimits?: {
    forecast: number;
    agents: number;
    copilot: number;
  };
  expiresAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface TrialRequestRecord {
  requestId: string;
  email: string;
  companyName: string;
  storeCount: number;
  platform: string;
  note: string;
  contact?: string;
  contactName?: string;
  role?: "demand" | "investor";
  source?: "login" | "pitch_site";
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  handledAt: string | null;
  issuedKeyId: string | null;
}

export interface PilotPolicy {
  autoIssueTrialKey: boolean;
  updatedAt: string | null;
}

export function getDataDir(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), ".data");
}

function getAccessKeysFile(): string {
  return path.join(getDataDir(), "access-keys.json");
}

function getTrialRequestsFile(): string {
  return path.join(getDataDir(), "trial-requests.json");
}

function getPilotPolicyFile(): string {
  return path.join(getDataDir(), "pilot-policy.json");
}

export function getPilotPolicy(): PilotPolicy {
  try {
    const filePath = getPilotPolicyFile();
    if (!fs.existsSync(filePath)) {
      return { autoIssueTrialKey: false, updatedAt: null };
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<PilotPolicy>;
    return {
      autoIssueTrialKey: Boolean(parsed.autoIssueTrialKey),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return { autoIssueTrialKey: false, updatedAt: null };
  }
}

export function setPilotPolicy(autoIssueTrialKey: boolean): PilotPolicy {
  const next: PilotPolicy = {
    autoIssueTrialKey: Boolean(autoIssueTrialKey),
    updatedAt: new Date().toISOString(),
  };
  atomicWriteJson(getPilotPolicyFile(), next);
  return next;
}

export function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {
    encoding: "utf-8",
    mode: 0o600,
  });
  fs.renameSync(tmpPath, filePath);
}

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function hashAccessKey(plaintextKey: string): string {
  return crypto
    .createHash("sha256")
    .update(`xs-access-key::${plaintextKey.trim()}`)
    .digest("hex");
}

function generatePlaintextKey(): string {
  const seg1 = crypto.randomBytes(2).toString("hex").toUpperCase();
  const seg2 = crypto.randomBytes(2).toString("hex").toUpperCase();
  const seg3 = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `XS-${seg1}-${seg2}-${seg3}`;
}

function maskKeyPreview(key: string): string {
  if (key.length <= 8) return `${key.slice(0, 3)}****`;
  return `${key.slice(0, 7)}****${key.slice(-4)}`;
}

export function listAccessKeys(): AccessKeyRecord[] {
  return readJsonArray<AccessKeyRecord>(getAccessKeysFile()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function createAccessKey(input: {
  companyName: string;
  email: string;
  platform: string;
  storeCount: number;
  expiresInDays?: number;
  excludeFromPilotProgress?: boolean;
}): { record: AccessKeyRecord; plaintextKey: string } {
  const keys = listAccessKeys();
  const plaintextKey = generatePlaintextKey();
  const now = new Date();
  const expiresAt =
    input.expiresInDays && input.expiresInDays > 0
      ? new Date(now.getTime() + input.expiresInDays * 86400 * 1000).toISOString()
      : null;

  const keyId = `k_${crypto.randomBytes(4).toString("hex")}`;
  const tenantId = `t_${crypto.randomBytes(5).toString("hex")}`;

  const record: AccessKeyRecord = {
    keyId,
    tenantId,
    companyName: input.companyName.trim() || "未命名商户",
    email: input.email.trim().toLowerCase(),
    platform: input.platform.trim() || "qianniuhua",
    storeCount: Math.max(1, Math.min(30, Math.round(Number(input.storeCount) || 1))),
    keyHash: hashAccessKey(plaintextKey),
    keyPreview: maskKeyPreview(plaintextKey),
    status: "active",
    allowUpload: false,
    excludeFromPilotProgress: Boolean(input.excludeFromPilotProgress),
    uploadRequestedAt: null,
    expiresAt,
    createdAt: now.toISOString(),
    lastLoginAt: null,
  };

  keys.unshift(record);
  atomicWriteJson(getAccessKeysFile(), keys);
  return { record, plaintextKey };
}

function isRecordActive(rec: AccessKeyRecord): boolean {
  if (rec.status !== "active") return false;
  if (rec.expiresAt && new Date(rec.expiresAt).getTime() < Date.now()) {
    return false;
  }
  return true;
}

export function verifyTenantAccessKey(plaintextKey: string): AccessKeyRecord | null {
  const trimmed = plaintextKey.trim();
  if (!trimmed) return null;
  const targetHash = hashAccessKey(trimmed);
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyHash === targetHash);
  if (idx === -1) return null;
  const rec = keys[idx];
  if (!isRecordActive(rec)) return null;

  keys[idx] = { ...rec, lastLoginAt: new Date().toISOString() };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function isAccessKeyActive(keyId: string): boolean {
  const keys = listAccessKeys();
  const rec = keys.find((k) => k.keyId === keyId);
  if (!rec) return false;
  return isRecordActive(rec);
}

export function getAccessKeyById(keyId: string): AccessKeyRecord | null {
  return listAccessKeys().find((k) => k.keyId === keyId) || null;
}

export function setAccessKeyStatus(
  keyId: string,
  status: "active" | "revoked"
): AccessKeyRecord | null {
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  keys[idx] = { ...keys[idx], status };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function setAccessKeyUploadPermission(
  keyId: string,
  allowUpload: boolean
): AccessKeyRecord | null {
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  keys[idx] = {
    ...keys[idx],
    allowUpload: Boolean(allowUpload),
    uploadRequestedAt: allowUpload ? null : keys[idx].uploadRequestedAt ?? null,
  };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function setAccessKeyPilotVisibility(
  keyId: string,
  excludeFromPilotProgress: boolean
): AccessKeyRecord | null {
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  keys[idx] = {
    ...keys[idx],
    excludeFromPilotProgress: Boolean(excludeFromPilotProgress),
  };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function countActivePilotEnrolledKeys(): number {
  return listAccessKeys().filter(
    (k) => isRecordActive(k) && !k.excludeFromPilotProgress
  ).length;
}

export function requestAccessKeyUpload(keyId: string): AccessKeyRecord | null {
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  keys[idx] = {
    ...keys[idx],
    uploadRequestedAt: new Date().toISOString(),
  };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function setAccessKeyQuotaLimits(
  keyId: string,
  limits: { forecast: number; agents: number; copilot: number }
): AccessKeyRecord | null {
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  const clamp = (n: number, fallback: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(999, Math.round(n))) : fallback;
  keys[idx] = {
    ...keys[idx],
    customLimits: {
      forecast: clamp(limits.forecast, 5),
      agents: clamp(limits.agents, 5),
      copilot: clamp(limits.copilot, 5),
    },
  };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function updateAccessKeyCompanyName(
  keyId: string,
  companyName: string
): AccessKeyRecord | null {
  const trimmed = companyName.trim().slice(0, 40);
  if (!trimmed) return null;
  const keys = listAccessKeys();
  const idx = keys.findIndex((k) => k.keyId === keyId);
  if (idx === -1) return null;
  keys[idx] = { ...keys[idx], companyName: trimmed };
  atomicWriteJson(getAccessKeysFile(), keys);
  return keys[idx];
}

export function listTrialRequests(): TrialRequestRecord[] {
  return readJsonArray<TrialRequestRecord>(getTrialRequestsFile()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function findDuplicateEmailStatus(
  email: string
): "active_key" | "pending_request" | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const hasActiveKey = listAccessKeys().some(
    (k) => k.email.trim().toLowerCase() === normalized && isRecordActive(k)
  );
  if (hasActiveKey) return "active_key";

  const hasPending = listTrialRequests().some(
    (r) => r.email.trim().toLowerCase() === normalized && r.status === "pending"
  );
  if (hasPending) return "pending_request";

  return null;
}

export function createTrialRequest(input: {
  email: string;
  companyName: string;
  storeCount: number;
  platform: string;
  note?: string;
  contact?: string;
  contactName?: string;
  role?: "demand" | "investor";
  source?: "login" | "pitch_site";
}): TrialRequestRecord {
  const requests = listTrialRequests();
  const record: TrialRequestRecord = {
    requestId: `req_${crypto.randomBytes(4).toString("hex")}`,
    email: input.email.trim().toLowerCase(),
    companyName: input.companyName.trim(),
    storeCount: Math.max(1, Math.min(30, Math.round(Number(input.storeCount) || 1))),
    platform: input.platform.trim() || "qianniuhua",
    note: (input.note || "").trim().slice(0, 300),
    contact: input.contact ? input.contact.trim().slice(0, 80) : undefined,
    contactName: input.contactName ? input.contactName.trim().slice(0, 40) : undefined,
    role: input.role || "demand",
    source: input.source || "login",
    status: "pending",
    createdAt: new Date().toISOString(),
    handledAt: null,
    issuedKeyId: null,
  };
  requests.unshift(record);
  atomicWriteJson(getTrialRequestsFile(), requests);
  return record;
}

export function approveTrialRequest(
  requestId: string,
  expiresInDays?: number
): {
  request: TrialRequestRecord;
  keyRecord: AccessKeyRecord;
  plaintextKey: string;
} {
  const requests = listTrialRequests();
  const idx = requests.findIndex((r) => r.requestId === requestId);
  if (idx === -1) {
    throw new Error("试用申请不存在");
  }
  const existing = requests[idx];
  const { record: keyRecord, plaintextKey } = createAccessKey({
    companyName: existing.companyName,
    email: existing.email,
    platform: existing.platform,
    storeCount: existing.storeCount,
    expiresInDays,
  });

  const updated: TrialRequestRecord = {
    ...existing,
    status: "approved",
    handledAt: new Date().toISOString(),
    issuedKeyId: keyRecord.keyId,
  };
  requests[idx] = updated;
  atomicWriteJson(getTrialRequestsFile(), requests);
  return { request: updated, keyRecord, plaintextKey };
}

export function rejectTrialRequest(requestId: string): TrialRequestRecord | null {
  const requests = listTrialRequests();
  const idx = requests.findIndex((r) => r.requestId === requestId);
  if (idx === -1) return null;
  requests[idx] = {
    ...requests[idx],
    status: "rejected",
    handledAt: new Date().toISOString(),
  };
  atomicWriteJson(getTrialRequestsFile(), requests);
  return requests[idx];
}

function removeTenantDataDir(tenantId: string): void {
  if (!tenantId || tenantId === "admin" || tenantId === "demo") return;
  try {
    const dir = path.join(getDataDir(), "tenants", tenantId);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  } catch {
    // ignore cleanup error
  }
}

export function deleteTrialRequestCascade(requestId: string): {
  deletedRequest: boolean;
  deletedKeys: number;
  deletedTenantIds: string[];
} {
  const requests = listTrialRequests();
  const target = requests.find((r) => r.requestId === requestId);
  if (!target) {
    return { deletedRequest: false, deletedKeys: 0, deletedTenantIds: [] };
  }

  const targetEmail = target.email.trim().toLowerCase();
  const remainingRequests = requests.filter((r) => {
    if (r.requestId === requestId) return false;
    if (target.issuedKeyId && r.issuedKeyId === target.issuedKeyId) return false;
    if (targetEmail && r.email.trim().toLowerCase() === targetEmail) return false;
    return true;
  });
  atomicWriteJson(getTrialRequestsFile(), remainingRequests);

  const keys = listAccessKeys();
  const removedKeys = keys.filter(
    (k) =>
      (target.issuedKeyId && k.keyId === target.issuedKeyId) ||
      (targetEmail && k.email.trim().toLowerCase() === targetEmail)
  );
  const remainingKeys = keys.filter((k) => !removedKeys.includes(k));
  if (removedKeys.length > 0) {
    atomicWriteJson(getAccessKeysFile(), remainingKeys);
    for (const k of removedKeys) {
      removeTenantDataDir(k.tenantId);
    }
  }

  return {
    deletedRequest: true,
    deletedKeys: removedKeys.length,
    deletedTenantIds: removedKeys.map((k) => k.tenantId),
  };
}

export function deleteAccessKeyCascade(keyId: string): {
  deletedKey: boolean;
  deletedRequests: number;
  deletedTenantId: string | null;
} {
  const keys = listAccessKeys();
  const target = keys.find((k) => k.keyId === keyId);
  if (!target) {
    return { deletedKey: false, deletedRequests: 0, deletedTenantId: null };
  }

  const targetEmail = target.email.trim().toLowerCase();
  const remainingKeys = keys.filter((k) => k.keyId !== keyId);
  atomicWriteJson(getAccessKeysFile(), remainingKeys);
  removeTenantDataDir(target.tenantId);

  const requests = listTrialRequests();
  const remainingRequests = requests.filter((r) => {
    if (r.issuedKeyId === keyId) return false;
    if (targetEmail && r.email.trim().toLowerCase() === targetEmail) return false;
    return true;
  });
  const deletedRequests = requests.length - remainingRequests.length;
  if (deletedRequests > 0) {
    atomicWriteJson(getTrialRequestsFile(), remainingRequests);
  }

  return {
    deletedKey: true,
    deletedRequests,
    deletedTenantId: target.tenantId,
  };
}

/**
 * Node API 路由统一会话校验：验签 + 对 tenant 密钥实时核对是否已被吊销
 */
export async function getVerifiedApiSession(
  request: NextRequest
): Promise<SessionPayload | null> {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;
  if (session.role === "tenant" && !isAccessKeyActive(session.keyId)) {
    return null;
  }
  return session;
}
