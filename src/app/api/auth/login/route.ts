import { NextRequest, NextResponse } from "next/server";
import {
  AUTH_COOKIE_MAX_AGE_SECONDS,
  AUTH_COOKIE_NAME,
  signSessionToken,
  verifyAdminAccessKey,
  verifyDemoPassword,
} from "@/lib/auth";
import { verifyTenantAccessKey } from "@/lib/accessKeysStore";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { password?: string; accessKey?: string };
    const rawKey =
      typeof body.accessKey === "string"
        ? body.accessKey
        : typeof body.password === "string"
        ? body.password
        : "";
    const key = rawKey.trim();

    if (!key) {
      return NextResponse.json({ error: "请输入访问密钥" }, { status: 400 });
    }

    let role: "admin" | "tenant" | "demo" | null = null;
    let tenantId = "";
    let keyId = "";
    let companyName = "";

    if (verifyAdminAccessKey(key)) {
      role = "admin";
      tenantId = "admin";
      keyId = "admin";
      companyName = "管理员控制台";
    } else {
      const tenantRec = verifyTenantAccessKey(key);
      if (tenantRec) {
        role = "tenant";
        tenantId = tenantRec.tenantId;
        keyId = tenantRec.keyId;
        companyName = tenantRec.companyName;
      } else if (verifyDemoPassword(key)) {
        role = "demo";
        tenantId = "demo";
        keyId = "demo";
        companyName = "公共演示环境 (D03)";
      }
    }

    if (!role) {
      return NextResponse.json(
        { error: "访问密钥无效、已停用或已过期，请核对后重试" },
        { status: 401 }
      );
    }

    const token = await signSessionToken({ role, tenantId, keyId });
    const response = NextResponse.json({
      ok: true,
      role,
      tenantId,
      companyName,
    });
    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.COOKIE_SECURE === "true",
      path: "/",
      maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "登录请求解析失败" }, { status: 400 });
  }
}
