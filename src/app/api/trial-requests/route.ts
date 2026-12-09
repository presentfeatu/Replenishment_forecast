import { NextRequest, NextResponse } from "next/server";
import { createTrialRequest } from "@/lib/accessKeysStore";
import { isValidEmail } from "@/lib/adminService";

const recentSubmissions = new Map<string, number>();

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const lastTs = recentSubmissions.get(ip) || 0;
    if (Date.now() - lastTs < 3000) {
      return NextResponse.json(
        { error: "提交过于频繁，请稍后再试" },
        { status: 429 }
      );
    }

    const body = (await request.json()) as {
      email?: string;
      companyName?: string;
      storeCount?: number;
      platform?: string;
      note?: string;
    };

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const companyName =
      typeof body.companyName === "string" ? body.companyName.trim() : "";

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "请填写有效的联系邮箱" },
        { status: 400 }
      );
    }
    if (!companyName || companyName.length < 2) {
      return NextResponse.json(
        { error: "请填写门店或前置仓名称（至少 2 个字）" },
        { status: 400 }
      );
    }

    recentSubmissions.set(ip, Date.now());
    const record = createTrialRequest({
      email,
      companyName,
      storeCount: Number(body.storeCount) || 1,
      platform: typeof body.platform === "string" ? body.platform : "qianniuhua",
      note: typeof body.note === "string" ? body.note : "",
    });

    return NextResponse.json({ ok: true, request: record });
  } catch {
    return NextResponse.json({ error: "提交试用申请失败" }, { status: 400 });
  }
}
