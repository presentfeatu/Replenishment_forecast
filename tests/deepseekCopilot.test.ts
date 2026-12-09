import test from "node:test";
import assert from "node:assert/strict";
import { createD03InitialState } from "../src/data/d03Seed.ts";
import { runDeepSeekCopilot } from "../src/lib/deepseekCopilot.ts";

test("DeepSeek 副驾驶无 Key 时降级规则解析「台风+招聘会」且系数严格处于 [0.2, 3.0]", async () => {
  const prevKey = process.env.DEEPSEEK_API_KEY;
  delete process.env.DEEPSEEK_API_KEY;
  try {
    const state = createD03InitialState();
    const proposal = await runDeepSeekCopilot(
      "明天台风但园区有大型招聘会，咖啡和鲜食怎么调？",
      state,
      "normal_weekday"
    );

    assert.equal(proposal.mode, "rule_fallback");
    assert.ok(proposal.overrides.length >= 2, "应解析出至少 2 项品类系数建议");
    for (const o of proposal.overrides) {
      assert.ok(o.multiplier >= 0.2 && o.multiplier <= 3.0, "系数必须在安全范围内");
    }
    const freshOverride = proposal.overrides.find((o) => o.targetKey === "鲜食便当");
    const coffeeOverride = proposal.overrides.find((o) => o.targetKey === "现制饮品");
    assert.ok(freshOverride && freshOverride.multiplier < 1, "台风叠加活动应适度控鲜食");
    assert.ok(coffeeOverride && coffeeOverride.multiplier > 1, "招聘会应上调现制咖啡");
  } finally {
    if (prevKey !== undefined) {
      process.env.DEEPSEEK_API_KEY = prevKey;
    }
  }
});
