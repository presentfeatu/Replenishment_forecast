import { NextRequest, NextResponse } from "next/server";
import {
  deleteAccessKeyCascade,
  getAccessKeyById,
  getVerifiedApiSession,
  setAccessKeyPilotVisibility,
  setAccessKeyQuotaLimits,
  setAccessKeyStatus,
  setAccessKeyUploadPermission,
} from "@/lib/accessKeysStore";
import { resetTenantDailyQuota } from "@/lib/quotaStore";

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
    const body = (await request.json()) as {
      status?: "active" | "revoked";
      allowUpload?: boolean;
      excludeFromPilotProgress?: boolean;
      resetQuota?: boolean;
      customLimits?: { forecast: number; agents: number; copilot: number };
    };

    let updated = null;
    if (body.resetQuota) {
      const existing = getAccessKeyById(keyId);
      if (!existing) {
        return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
      }
      resetTenantDailyQuota(existing.tenantId);
      updated = existing;
    }

    if (body.customLimits) {
      updated = setAccessKeyQuotaLimits(keyId, body.customLimits);
      if (!updated) {
        return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
      }
    }

    if (typeof body.allowUpload === "boolean") {
      updated = setAccessKeyUploadPermission(keyId, body.allowUpload);
      if (!updated) {
        return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
      }
    }

    if (typeof body.excludeFromPilotProgress === "boolean") {
      updated = setAccessKeyPilotVisibility(keyId, body.excludeFromPilotProgress);
      if (!updated) {
        return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
      }
    }

    if (body.status !== undefined) {
      if (body.status !== "active" && body.status !== "revoked") {
        return NextResponse.json({ error: "无效状态" }, { status: 400 });
      }
      updated = setAccessKeyStatus(keyId, body.status);
      if (!updated) {
        return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
      }
    }

    if (!updated) {
      return NextResponse.json({ error: "缺少可更新的参数" }, { status: 400 });
    }

    return NextResponse.json({ ok: true, keyRecord: updated });
  } catch {
    return NextResponse.json({ error: "更新密钥配置失败" }, { status: 400 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ keyId: string }> }
) {
  const session = await getVerifiedApiSession(request);
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "仅管理员可操作" }, { status: 403 });
  }
  try {
    const { keyId } = await context.params;
    const result = deleteAccessKeyCascade(keyId);
    if (!result.deletedKey) {
      return NextResponse.json({ error: "密钥不存在" }, { status: 404 });
    }
    if (result.deletedTenantId) {
      resetTenantDailyQuota(result.deletedTenantId);
    }
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ error: "删除账号失败" }, { status: 400 });
  }
}
