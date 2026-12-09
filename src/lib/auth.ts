export const AUTH_COOKIE_NAME = "opc_demo_auth";
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 天

export function getDemoAccessPassword(): string {
  return (process.env.DEMO_ACCESS_PASSWORD || "1103").trim() || "1103";
}

export function verifyDemoPassword(input: string): boolean {
  return input.trim() === getDemoAccessPassword();
}

/**
 * Edge & Node 通用的确定性会话令牌计算（基于 Web Crypto SHA-256）
 */
export async function getExpectedAuthToken(): Promise<string> {
  const password = getDemoAccessPassword();
  const data = new TextEncoder().encode(`opc-m1-03-demo-auth::${password}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isValidAuthToken(token?: string | null): Promise<boolean> {
  if (!token) return false;
  const expected = await getExpectedAuthToken();
  return token === expected;
}
