import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { approveAndDispatchTrialRequest } from "@/lib/adminService";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ requestId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可审批" }, { status: 403 });
  }

  try {
    const { requestId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      expiresInDays?: number;
    };

    const origin =
      process.env.APP_PUBLIC_URL?.trim() ||
      request.headers.get("origin") ||
      request.nextUrl.origin;
    const loginUrl = `${origin.replace(/\/+$/, "")}/login`;

    const result = await approveAndDispatchTrialRequest(requestId, {
      loginUrl,
      expiresInDays:
        typeof body.expiresInDays === "number" ? body.expiresInDays : 30,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "审批失败" },
      { status: 400 }
    );
  }
}
