import { NextRequest, NextResponse } from "next/server";
import {
  createTrialRequest,
  findDuplicateEmailStatus,
  getPilotPolicy,
} from "@/lib/accessKeysStore";
import { approveAndDispatchTrialRequest, isValidEmail } from "@/lib/adminService";

function extractEmail(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (isValidEmail(trimmed)) return trimmed;
  const matched = trimmed.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  return matched && isValidEmail(matched[0]) ? matched[0] : "";
}

const recentSubmissions = new Map<string, number>();

function buildCorsHeaders(request: NextRequest): HeadersInit {
  const origin = request.headers.get("origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

function mapPlatform(raw?: string): string {
  if (!raw) return "qianniuhua";
  const s = raw.trim();
  if (s === "qianniuhua" || s === "pospal" || s === "meituan_shangou" || s === "other") {
    return s;
  }
  if (s.includes("牵牛花") || s.includes("闪电仓")) return "qianniuhua";
  if (s.includes("银豹")) return "pospal";
  if (s.includes("美团闪购")) return "meituan_shangou";
  return s.slice(0, 30);
}

function parseStoreCount(rawCount?: number, scaleOrStage?: string): number {
  if (typeof rawCount === "number" && Number.isFinite(rawCount) && rawCount > 0) {
    return Math.max(1, Math.min(30, Math.round(rawCount)));
  }
  if (scaleOrStage) {
    const match = scaleOrStage.match(/\d+/);
    if (match) {
      return Math.max(1, Math.min(30, Number(match[0]) || 1));
    }
  }
  return 1;
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(request),
  });
}

export async function POST(request: NextRequest) {
  const corsHeaders = buildCorsHeaders(request);

  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const lastTs = recentSubmissions.get(ip) || 0;
    if (Date.now() - lastTs < 3000) {
      return NextResponse.json(
        { error: "提交过于频繁，请稍后再试" },
        { status: 429, headers: corsHeaders }
      );
    }

    const body = (await request.json()) as {
      // /login form fields
      email?: string;
      companyName?: string;
      storeCount?: number;
      platform?: string;
      note?: string;
      // pitch-site ContactSection fields
      role?: "demand" | "investor";
      name?: string;
      organization?: string;
      scaleOrStage?: string;
      posSystem?: string;
      intent?: string;
      contact?: string;
      notes?: string;
      source?: "login" | "pitch_site";
    };

    const isPitchSite =
      body.source === "pitch_site" ||
      typeof body.organization === "string" ||
      typeof body.contact === "string";

    const rawContact = typeof body.contact === "string" ? body.contact.trim() : "";
    let email = typeof body.email === "string" ? body.email.trim() : "";
    if (!email) {
      email = extractEmail(rawContact);
    }

    const role: "demand" | "investor" =
      body.role === "investor" ? "investor" : "demand";

    const companyName = (
      typeof body.companyName === "string" && body.companyName.trim()
        ? body.companyName
        : typeof body.organization === "string"
        ? body.organization
        : ""
    ).trim();

    if (!isPitchSite && !isValidEmail(email)) {
      return NextResponse.json(
        { error: "请填写有效的联系邮箱" },
        { status: 400, headers: corsHeaders }
      );
    }

    if (isPitchSite && !isValidEmail(email) && !rawContact) {
      return NextResponse.json(
        { error: "请至少填写有效的邮箱或微信/手机号" },
        { status: 400, headers: corsHeaders }
      );
    }

    if (role === "demand" && isValidEmail(email)) {
      const dup = findDuplicateEmailStatus(email);
      if (dup === "active_key") {
        return NextResponse.json(
          {
            error:
              "该邮箱已开通试用账号，请直接查收邮件中的访问密钥登录；如忘记密钥请联系管理员。",
          },
          { status: 409, headers: corsHeaders }
        );
      }
      if (dup === "pending_request") {
        return NextResponse.json(
          { error: "该邮箱已提交过试用申请，正在审核中，请勿重复提交。" },
          { status: 409, headers: corsHeaders }
        );
      }
    }

    if (!companyName || companyName.length < 2) {
      return NextResponse.json(
        { error: "请填写门店、前置仓或机构名称（至少 2 个字）" },
        { status: 400, headers: corsHeaders }
      );
    }

    const noteParts: string[] = [];
    if (body.intent) noteParts.push(`意向:${body.intent}`);
    if (body.scaleOrStage) noteParts.push(`规模:${body.scaleOrStage}`);
    if (body.note) noteParts.push(body.note.trim());
    if (body.notes) noteParts.push(body.notes.trim());

    recentSubmissions.set(ip, Date.now());
    const record = createTrialRequest({
      email,
      companyName,
      storeCount: parseStoreCount(body.storeCount, body.scaleOrStage),
      platform: mapPlatform(body.platform || body.posSystem),
      note: noteParts.join(" · "),
      contact: rawContact || undefined,
      contactName: typeof body.name === "string" ? body.name.trim() : undefined,
      role,
      source: isPitchSite ? "pitch_site" : "login",
    });

    const policy = getPilotPolicy();
    if (policy.autoIssueTrialKey && role === "demand" && isValidEmail(email)) {
      const publicUrl =
        process.env.APP_PUBLIC_URL?.trim().replace(/\/$/, "") ||
        request.nextUrl.origin;
      const dispatched = await approveAndDispatchTrialRequest(record.requestId, {
        loginUrl: `${publicUrl}/login`,
        expiresInDays: 30,
      });
      return NextResponse.json(
        {
          ok: true,
          request: dispatched.request,
          autoIssued: true,
          emailSent: dispatched.emailSent,
        },
        { headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { ok: true, request: record, autoIssued: false },
      { headers: corsHeaders }
    );
  } catch (err) {
    console.error("[trial-requests] POST error:", err);
    return NextResponse.json(
      { error: "提交试用申请失败" },
      { status: 400, headers: corsHeaders }
    );
  }
}
