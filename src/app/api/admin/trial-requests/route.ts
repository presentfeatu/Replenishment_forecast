import { NextRequest, NextResponse } from "next/server";
import {
  getPilotPolicy,
  getVerifiedApiSession,
  listTrialRequests,
  rejectTrialRequest,
  setPilotPolicy,
} from "@/lib/accessKeysStore";

export async function GET(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可访问" }, { status: 403 });
  }
  return NextResponse.json({
    requests: listTrialRequests(),
    pilotPolicy: getPilotPolicy(),
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可操作" }, { status: 403 });
  }
  const body = (await request.json()) as {
    requestId?: string;
    action?: string;
    autoIssueTrialKey?: boolean;
  };

  if (body.action === "set_auto_issue") {
    const policy = setPilotPolicy(Boolean(body.autoIssueTrialKey));
    return NextResponse.json({ ok: true, pilotPolicy: policy });
  }

  if (!body.requestId || body.action !== "reject") {
    return NextResponse.json({ error: "参数无效" }, { status: 400 });
  }
  const updated = rejectTrialRequest(body.requestId);
  if (!updated) {
    return NextResponse.json({ error: "试用申请不存在" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, request: updated });
}
