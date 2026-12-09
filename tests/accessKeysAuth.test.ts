import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  signSessionToken,
  verifySessionToken,
  verifyAdminAccessKey,
} from "../src/lib/auth.ts";
import {
  createAccessKey,
  verifyTenantAccessKey,
  isAccessKeyActive,
  setAccessKeyStatus,
  createTrialRequest,
  approveTrialRequest,
  listAccessKeys,
  listTrialRequests,
} from "../src/lib/accessKeysStore.ts";
import { sendAccessKeyEmail, getSmtpStatus } from "../src/lib/mailer.ts";

function withTempDataDir(fn: () => Promise<void> | void) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xs-auth-test-"));
  const prev = process.env.DATA_DIR;
  process.env.DATA_DIR = tmpDir;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prev === undefined) delete process.env.DATA_DIR;
      else process.env.DATA_DIR = prev;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    });
}

test("signSessionToken & verifySessionToken verify valid tokens and reject tampered ones", async () => {
  process.env.AUTH_COOKIE_SECRET = "test-secret-key-2026";
  const token = await signSessionToken({
    role: "tenant",
    tenantId: "t_abc123",
    keyId: "k_001",
  });
  const payload = await verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.role, "tenant");
  assert.equal(payload.tenantId, "t_abc123");
  assert.equal(payload.keyId, "k_001");

  // Tamper tenantId
  const tampered = token.replace("t_abc123", "t_hacked");
  const bad = await verifySessionToken(tampered);
  assert.equal(bad, null);

  // Admin key check
  process.env.ADMIN_ACCESS_KEY = "ADMIN-SECRET-999";
  assert.equal(verifyAdminAccessKey("ADMIN-SECRET-999"), true);
  assert.equal(verifyAdminAccessKey("wrong-key"), false);
});

test("access key creation, verification, revocation, and trial request approval", async () => {
  await withTempDataDir(() => {
    const { record, plaintextKey } = createAccessKey({
      companyName: "海口国贸闪电仓",
      email: "boss@haikou-flash.cn",
      platform: "qianniuhua",
      storeCount: 8,
    });
    assert.ok(plaintextKey.startsWith("XS-"));
    assert.equal(record.status, "active");
    assert.equal(isAccessKeyActive(record.keyId), true);

    const verified = verifyTenantAccessKey(plaintextKey);
    assert.ok(verified);
    assert.equal(verified.tenantId, record.tenantId);

    // Revoke immediately blocks active check and login
    setAccessKeyStatus(record.keyId, "revoked");
    assert.equal(isAccessKeyActive(record.keyId), false);
    assert.equal(verifyTenantAccessKey(plaintextKey), null);

    // Restore works
    setAccessKeyStatus(record.keyId, "active");
    assert.equal(isAccessKeyActive(record.keyId), true);

    // Trial request -> approve -> generates active key
    const req = createTrialRequest({
      email: "sanya@resort-mart.cn",
      companyName: "三亚亚龙湾便利店",
      storeCount: 5,
      platform: "pospal",
      note: "首批试用申请",
    });
    assert.equal(req.status, "pending");
    assert.equal(listTrialRequests().length, 1);

    const approved = approveTrialRequest(req.requestId, 30);
    assert.equal(approved.request.status, "approved");
    assert.equal(approved.keyRecord.email, "sanya@resort-mart.cn");
    assert.equal(listAccessKeys().length, 2);
  });
});

test("sendAccessKeyEmail returns graceful fallback when SMTP is not configured", async () => {
  const prevHost = process.env.SMTP_HOST;
  delete process.env.SMTP_HOST;
  try {
    const status = getSmtpStatus();
    assert.equal(status.configured, false);
    const res = await sendAccessKeyEmail({
      to: "test@example.com",
      companyName: "测试仓",
      plaintextKey: "XS-TEST-1234",
      loginUrl: "http://127.0.0.1:3000/login",
    });
    assert.equal(res.sent, false);
    assert.ok(res.error && res.error.length > 0);
  } finally {
    if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
  }
});
