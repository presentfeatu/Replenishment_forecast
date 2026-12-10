import { NextRequest, NextResponse } from "next/server";
import {
  getVerifiedApiSession,
  requestAccessKeyUpload,
} from "@/lib/accessKeysStore";

export async function POST(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  if (session.role === "admin") {
    return NextResponse.json({ ok: true, alreadyAllowed: true });
  }

  if (session.role !== "tenant") {
    return NextResponse.json(
      { error: "公共演示账号不支持申请，请先申请专属访问密钥后再申请开放上传权限" },
      { status: 400 }
    );
  }

  const updated = requestAccessKeyUpload(session.keyId);
  if (!updated) {
    return NextResponse.json({ error: "账号密钥不存在" }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    uploadRequestedAt: updated.uploadRequestedAt,
  });
}
