import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession, setAccessKeyStatus } from "@/lib/accessKeysStore";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ keyId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可操作" }, { status: 403 });
  }

  try {
    const { keyId } = await context.params;
    const body = (await request.json()) as { status?: "active" | "revoked" };
    if (body.status !== "active" && body.status !== "revoked") {
      return NextResponse.json({ error: "无效状态" }, { status: 400 });
    }
    const updated = setAccessKeyStatus(keyId, body.status);
    if (!updated) {
      return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, keyRecord: updated });
  } catch {
    return NextResponse.json({ error: "更新密钥状态失败" }, { status: 400 });
  }
}
