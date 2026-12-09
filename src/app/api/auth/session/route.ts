import { NextRequest, NextResponse } from "next/server";
import { getAccessKeyById, getVerifiedApiSession } from "@/lib/accessKeysStore";

export async function GET(request: NextRequest) {
  const session = await getVerifiedApiSession(request);
  if (!session) {
    return NextResponse.json({ authenticated: false });
  }

  let companyName = "公共演示环境 (D03)";
  let email = "";
  let platform = "qianniuhua";

  if (session.role === "admin") {
    companyName = "管理员控制台";
  } else if (session.role === "tenant") {
    const rec = getAccessKeyById(session.keyId);
    if (rec) {
      companyName = rec.companyName;
      email = rec.email;
      platform = rec.platform;
    }
  }

  return NextResponse.json({
    authenticated: true,
    role: session.role,
    tenantId: session.tenantId,
    keyId: session.keyId,
    companyName,
    email,
    platform,
  });
}
