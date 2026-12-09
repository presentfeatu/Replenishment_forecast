import test from "node:test";
import assert from "node:assert/strict";
import {
  buildEndpointUrl,
  extractJsonString,
  parseJsonResilient,
} from "../src/lib/llmClient.ts";

test("OpenAI 兼容协议 Base URL 智能规范化", () => {
  assert.equal(
    buildEndpointUrl("openai", "https://platform.shuyanai.com/v1"),
    "https://platform.shuyanai.com/v1/chat/completions"
  );
  assert.equal(
    buildEndpointUrl("openai", "https://platform.shuyanai.com/"),
    "https://platform.shuyanai.com/v1/chat/completions"
  );
  assert.equal(
    buildEndpointUrl("openai", "https://api.openai.com/v1/chat/completions"),
    "https://api.openai.com/v1/chat/completions"
  );
});

test("Anthropic 协议 Base URL 智能规范化", () => {
  assert.equal(
    buildEndpointUrl("anthropic", "https://api.anthropic.com"),
    "https://api.anthropic.com/v1/messages"
  );
  assert.equal(
    buildEndpointUrl("anthropic", "https://platform.shuyanai.com/v1/"),
    "https://platform.shuyanai.com/v1/messages"
  );
  assert.equal(
    buildEndpointUrl("anthropic", "https://api.anthropic.com/v1/messages"),
    "https://api.anthropic.com/v1/messages"
  );
});

test("JSON 提取兼容 markdown 代码块与前后解释文本", () => {
  const wrapped = '好的，以下是结果：\n```json\n{"ok": true, "count": 2}\n```\n请查收';
  assert.deepEqual(JSON.parse(extractJsonString(wrapped)), { ok: true, count: 2 });
});

test("健壮 JSON 解析：自动修复中文字符串内未转义双引号、真实换行与尾逗号", () => {
  // 真实复现 Expected ',' or ']' after array element in JSON 的典型坏输出
  const brokenWithInnerQuotes = `{"highlights": ["SKU-1001 触发"在途拦截"防重", "建议立即补货",], "markdown": "第一行\n第二行"}`;
  const parsed = parseJsonResilient<{ highlights: string[]; markdown: string }>(
    brokenWithInnerQuotes
  );
  assert.equal(parsed.highlights.length, 2);
  assert.match(parsed.highlights[0], /在途拦截/);
  assert.equal(parsed.markdown, "第一行\n第二行");
});
