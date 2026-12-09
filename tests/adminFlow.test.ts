import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import {
  isValidEmail,
  canEditGlobalSettings,
  approveAndDispatchTrialRequest,
} from "../src/lib/adminService.ts";
import { createTrialRequest } from "../src/lib/accessKeysStore.ts";

test("isValidEmail validates common email formats and rejects invalid ones", () => {
  assert.equal(isValidEmail("owner@haikou-flash.cn"), true);
  assert.equal(isValidEmail("wang.ziyang+1@gmail.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail(""), false);
});

test("canEditGlobalSettings only permits admin role", () => {
  assert.equal(canEditGlobalSettings("admin"), true);
  assert.equal(canEditGlobalSettings("tenant"), false);
  assert.equal(canEditGlobalSettings("demo"), false);
  assert.equal(canEditGlobalSettings(undefined), false);
});

test("approveAndDispatchTrialRequest issues key and returns graceful email fallback without SMTP", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "xs-admin-test-"));
  const prevData = process.env.DATA_DIR;
  const prevHost = process.env.SMTP_HOST;
  process.env.DATA_DIR = tmpDir;
  delete process.env.SMTP_HOST;

  try {
    const req = createTrialRequest({
      email: "trial@sanya-store.cn",
      companyName: "三亚海棠湾精品仓",
      storeCount: 6,
      platform: "qianniuhua",
      note: "6家仓",
    });

    const result = await approveAndDispatchTrialRequest(req.requestId, {
      loginUrl: "http://127.0.0.1:3000/login",
      expiresInDays: 30,
    });

    assert.equal(result.request.status, "approved");
    assert.ok(result.plaintextKey.startsWith("XS-"));
    assert.equal(result.emailSent, false);
    assert.ok(result.emailError && result.emailError.includes("SMTP"));
  } finally {
    if (prevData === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = prevData;
    if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
