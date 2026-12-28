import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession, listAccessKeys } from "@/lib/accessKeysStore";
import { createAndDispatchAccessKey, isValidEmail } from "@/lib/adminService";
import { getSmtpStatus } from "@/lib/mailer";
import { getTenantUsageSummary } from "@/lib/quotaStore";

export async function GET(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可访问" }, { status: 403 });
  }
  return NextResponse.json({
    keys: listAccessKeys().map((k) => ({
      ...k,
      todayUsage: getTenantUsageSummary(k.tenantId),
    })),
    smtp: getSmtpStatus(),
  });
}

export async function POST(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可创建密钥" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      companyName?: string;
      email?: string;
      platform?: string;
      storeCount?: number;
      expiresInDays?: number;
      excludeFromPilotProgress?: boolean;
      sendEmail?: boolean;
    };

    const companyName = (body.companyName || "").trim();
    const email = (body.email || "").trim();
    const shouldSendEmail = body.sendEmail !== false;

    if (!companyName) {
      return NextResponse.json({ error: "请填写客户/门店名称" }, { status: 400 });
    }
    if (shouldSendEmail && !isValidEmail(email)) {
      return NextResponse.json({ error: "请填写有效的客户邮箱" }, { status: 400 });
    }

    const origin =
      process.env.APP_PUBLIC_URL?.trim() ||
      request.headers.get("origin") ||
      request.nextUrl.origin;
    const loginUrl = `${origin.replace(/\/+$/, "")}/login`;

    const result = await createAndDispatchAccessKey({
      companyName,
      email,
      platform: body.platform || "qianniuhua",
      storeCount: Number(body.storeCount) || 1,
      expiresInDays:
        typeof body.expiresInDays === "number" ? body.expiresInDays : 30,
      excludeFromPilotProgress: Boolean(body.excludeFromPilotProgress),
      loginUrl,
      sendEmail: shouldSendEmail,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "创建访问密钥失败" },
      { status: 400 }
    );
  }
}
