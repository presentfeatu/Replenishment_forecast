import type { AuthRole } from "./auth.ts";
import {
  approveTrialRequest,
  createAccessKey,
  type AccessKeyRecord,
  type TrialRequestRecord,
} from "./accessKeysStore.ts";
import { sendAccessKeyEmail } from "./mailer.ts";

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function canEditGlobalSettings(role?: AuthRole | null): boolean {
  return role === "admin";
}

export async function approveAndDispatchTrialRequest(
  requestId: string,
  options: { loginUrl: string; expiresInDays?: number }
): Promise<{
  request: TrialRequestRecord;
  keyRecord: AccessKeyRecord;
  plaintextKey: string;
  emailSent: boolean;
  emailError?: string;
}> {
  const { request, keyRecord, plaintextKey } = approveTrialRequest(
    requestId,
    options.expiresInDays
  );

  if (!isValidEmail(keyRecord.email)) {
    return {
      request,
      keyRecord,
      plaintextKey,
      emailSent: false,
      emailError: "该申请未提供有效邮箱，请复制密钥后通过微信/电话发送",
    };
  }

  const mail = await sendAccessKeyEmail({
    to: keyRecord.email,
    companyName: keyRecord.companyName,
    plaintextKey,
    loginUrl: options.loginUrl,
  });

  return {
    request,
    keyRecord,
    plaintextKey,
    emailSent: mail.sent,
    emailError: mail.error,
  };
}

export async function createAndDispatchAccessKey(input: {
  companyName: string;
  email: string;
  platform: string;
  storeCount: number;
  expiresInDays?: number;
  excludeFromPilotProgress?: boolean;
  loginUrl: string;
  sendEmail?: boolean;
}): Promise<{
  keyRecord: AccessKeyRecord;
  plaintextKey: string;
  emailSent: boolean;
  emailError?: string;
}> {
  const { record: keyRecord, plaintextKey } = createAccessKey({
    companyName: input.companyName,
    email: input.email,
    platform: input.platform,
    storeCount: input.storeCount,
    expiresInDays: input.expiresInDays,
    excludeFromPilotProgress: input.excludeFromPilotProgress,
  });

  if (input.sendEmail === false || !isValidEmail(keyRecord.email)) {
    return {
      keyRecord,
      plaintextKey,
      emailSent: false,
      emailError:
        input.sendEmail === false
          ? undefined
          : "未提供有效邮箱，请直接复制密钥发送给用户",
    };
  }

  const mail = await sendAccessKeyEmail({
    to: keyRecord.email,
    companyName: keyRecord.companyName,
    plaintextKey,
    loginUrl: input.loginUrl,
  });

  return {
    keyRecord,
    plaintextKey,
    emailSent: mail.sent,
    emailError: mail.error,
  };
}
