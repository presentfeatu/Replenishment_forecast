import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SessionPayload } from "../src/lib/auth.ts";
import {
  consumeAiQuota,
  getQuotaSnapshot,
  resetTenantDailyQuota,
  TENANT_DAILY_LIMITS,
} from "../src/lib/quotaStore.ts";

test("quotaStore enforces daily tenant limits, bypasses admin, and resets cleanly", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "fc-quota-"));
  const prevDataDir = process.env.DATA_DIR;
  process.env.DATA_DIR = tmpDir;

  try {
    const tenantSession: SessionPayload = {
      role: "tenant",
      tenantId: "t_test01",
      keyId: "k_test01",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const adminSession: SessionPayload = {
      role: "admin",
      tenantId: "admin",
      keyId: "admin",
      exp: Math.floor(Date.now() / 1000) + 3600,
    };

    const day1 = new Date("2026-12-10T04:00:00Z");
    const day2 = new Date("2026-12-11T04:00:00Z");

    for (let i = 0; i < TENANT_DAILY_LIMITS.agents; i++) {
      const res = consumeAiQuota(tenantSession, "agents", day1);
      assert.equal(res.allowed, true);
      assert.equal(res.snapshot.agents.used, i + 1);
    }

    const blocked = consumeAiQuota(tenantSession, "agents", day1);
    assert.equal(blocked.allowed, false);
    assert.match(blocked.error || "", /上限/);
    assert.equal(blocked.snapshot.agents.remaining, 0);

    // Admin is always unlimited
    const adminRes = consumeAiQuota(adminSession, "agents", day1);
    assert.equal(adminRes.allowed, true);
    assert.equal(adminRes.snapshot.unlimited, true);

    // Next day resets automatically
    const nextDaySnap = getQuotaSnapshot(tenantSession, day2);
    assert.equal(nextDaySnap.agents.used, 0);
    assert.equal(nextDaySnap.agents.remaining, TENANT_DAILY_LIMITS.agents);

    // Manual admin reset restores same-day quota
    resetTenantDailyQuota("t_test01");
    const afterReset = getQuotaSnapshot(tenantSession, day1);
    assert.equal(afterReset.agents.used, 0);
  } finally {
    if (prevDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = prevDataDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
