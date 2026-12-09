export const AUTH_COOKIE_NAME = "opc_demo_auth";
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 天

export type AuthRole = "admin" | "tenant" | "demo";

export interface SessionPayload {
  role: AuthRole;
  tenantId: string;
  keyId: string;
  exp: number; // unix timestamp seconds
}

export function getDemoAccessPassword(): string {
  return (process.env.DEMO_ACCESS_PASSWORD || "1103").trim() || "1103";
}

export function getAdminAccessKey(): string {
  return (process.env.ADMIN_ACCESS_KEY || "").trim();
}

export function verifyDemoPassword(input: string): boolean {
  return input.trim() === getDemoAccessPassword();
}

export function verifyAdminAccessKey(input: string): boolean {
  const adminKey = getAdminAccessKey();
  if (!adminKey) return false;
  return input.trim() === adminKey;
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_COOKIE_SECRET?.trim() ||
    process.env.ADMIN_ACCESS_KEY?.trim() ||
    getDemoAccessPassword()
  );
}

async function hmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * 兼容旧版 v1 演示令牌（仅用于兼容老会话）
 */
export async function getExpectedAuthToken(): Promise<string> {
  const password = getDemoAccessPassword();
  const data = new TextEncoder().encode(`opc-m1-03-demo-auth::${password}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Edge & Node 通用的签名会话令牌（v2.<role>.<tenantId>.<keyId>.<exp>.<sig>）
 */
export async function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  maxAgeSeconds: number = AUTH_COOKIE_MAX_AGE_SECONDS
): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + maxAgeSeconds;
  const body = `v2.${payload.role}.${payload.tenantId}.${payload.keyId}.${exp}`;
  const sig = await hmacSha256Hex(body, getSigningSecret());
  return `${body}.${sig}`;
}

export async function verifySessionToken(
  token?: string | null
): Promise<SessionPayload | null> {
  if (!token) return null;

  if (token.startsWith("v2.")) {
    const parts = token.split(".");
    if (parts.length !== 6) return null;
    const [, role, tenantId, keyId, expStr, sig] = parts;
    if (role !== "admin" && role !== "tenant" && role !== "demo") return null;
    if (!tenantId || !keyId) return null;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    const body = `v2.${role}.${tenantId}.${keyId}.${exp}`;
    const expectedSig = await hmacSha256Hex(body, getSigningSecret());
    if (sig !== expectedSig) return null;
    return { role, tenantId, keyId, exp };
  }

  // 兼容旧版 v1 演示 Cookie
  const legacyExpected = await getExpectedAuthToken();
  if (token === legacyExpected) {
    return {
      role: "demo",
      tenantId: "demo",
      keyId: "demo",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
  }
  return null;
}

export async function isValidAuthToken(token?: string | null): Promise<boolean> {
  const session = await verifySessionToken(token);
  return session !== null;
}
