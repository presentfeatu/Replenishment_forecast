import test from "node:test";
import assert from "node:assert/strict";
import { buildFeishuCardPayload } from "../src/lib/notifyFormatter.ts";

test("飞书卡片转换：清除裸露 # / ## / > 符号并用原生 hr 分割各章节", () => {
  const md = [
    "# ☀️ 晨报｜海南数据谷店",
    "> 晴朗周末 28℃ · 银豹因子 1.35×",
    "## 🚨 高危断货红警",
    "- **三明治**：在架 2 件",
    "## 🛡️ 在途拦截战果",
    "- SKU-1001 拦截 2 箱",
  ].join("\n");

  const payload = buildFeishuCardPayload("海南数据谷店 · 今日晨报", md);
  assert.equal(payload.msg_type, "interactive");
  const elements = payload.card.elements;

  // 应包含 hr 分割线
  const hrCount = elements.filter((e) => e.tag === "hr").length;
  assert.ok(hrCount >= 2, "各章节之间应自动插入原生 hr 分割线");

  // 任意 markdown 文本中都不应残留原始 # 或 > 前缀
  const allContent = elements
    .filter((e) => e.tag === "markdown")
    .map((e) => String(e.content))
    .join("\n");
  assert.doesNotMatch(allContent, /^#{1,6}\s/m);
  assert.doesNotMatch(allContent, /^>\s/m);
  assert.match(allContent, /\*\*🚨 高危断货红警\*\*/);
  assert.match(allContent, /• \*\*三明治\*\*/);
});
