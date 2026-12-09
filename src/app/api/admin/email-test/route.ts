import { NextRequest, NextResponse } from "next/server";
import { getVerifiedApiSession } from "@/lib/accessKeysStore";
import { isValidEmail } from "@/lib/adminService";
import { sendTestEmail } from "@/lib/mailer";

export async function POST(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可测试邮件" }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { to?: string };
    const to = (body.to || "").trim();
    if (!isValidEmail(to)) {
      return NextResponse.json({ error: "请输入有效的测试收件邮箱" }, { status: 400 });
    }
    const result = await sendTestEmail(to);
    return NextResponse.json(result, { status: result.sent ? 200 : 400 });
  } catch {
    return NextResponse.json({ sent: false, error: "邮件测试请求失败" }, { status: 400 });
  }
}
