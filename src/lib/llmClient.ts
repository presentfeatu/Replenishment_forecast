export type LlmProtocol = "openai" | "anthropic";

export interface LlmConfigInput {
  protocol?: LlmProtocol;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

export interface ResolvedLlmConfig {
  protocol: LlmProtocol;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export function resolveLlmConfig(input?: LlmConfigInput): ResolvedLlmConfig {
  const rawProtocol = (
    input?.protocol ||
    process.env.LLM_PROTOCOL ||
    "openai"
  )
    .trim()
    .toLowerCase();
  const protocol: LlmProtocol = rawProtocol === "anthropic" ? "anthropic" : "openai";

  const defaultBaseUrl =
    protocol === "anthropic"
      ? "https://platform.shuyanai.com"
      : "https://platform.shuyanai.com/v1";

  const defaultModel =
    protocol === "anthropic"
      ? "claude-3-5-sonnet-20241022"
      : "deepseek-v4.1-flash";

  const apiKey = (
    input?.apiKey ||
    process.env.LLM_API_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    ""
  ).trim();

  const baseUrl = (
    input?.baseUrl ||
    process.env.LLM_BASE_URL ||
    process.env.DEEPSEEK_BASE_URL ||
    defaultBaseUrl
  ).trim();

  const model = (
    input?.model ||
    process.env.LLM_MODEL ||
    process.env.DEEPSEEK_MODEL ||
    defaultModel
  ).trim();

  return { protocol, baseUrl, apiKey, model };
}

/**
 * 智能规范化用户填写的 Base URL：
 * - OpenAI 兼容协议：补齐 /v1/chat/completions
 * - Anthropic 协议：补齐 /v1/messages
 */
export function buildEndpointUrl(protocol: LlmProtocol, rawBaseUrl: string): string {
  const trimmed = rawBaseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error("API Base URL 必须以 http:// 或 https:// 开头");
  }

  if (protocol === "anthropic") {
    if (/\/v1\/messages$/i.test(trimmed) || /\/messages$/i.test(trimmed)) {
      return trimmed;
    }
    if (/\/v1$/i.test(trimmed)) {
      return `${trimmed}/messages`;
    }
    return `${trimmed}/v1/messages`;
  }

  if (/\/chat\/completions$/i.test(trimmed)) {
    return trimmed;
  }
  if (/\/v\d+$/i.test(trimmed)) {
    return `${trimmed}/chat/completions`;
  }
  return `${trimmed}/v1/chat/completions`;
}

/**
 * 从模型输出中提取 JSON 对象主体（兼容 markdown 代码块与前后解释文本）
 */
export function extractJsonString(raw: string): string {
  const stripped = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  if (stripped.startsWith("{") && stripped.endsWith("}")) {
    return stripped;
  }

  const firstBrace = stripped.indexOf("{");
  const lastBrace = stripped.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return stripped.slice(firstBrace, lastBrace + 1);
  }
  return stripped;
}

/**
 * 修复大模型输出中常见的 JSON 语法瑕疵：
 * 1. 对象/数组末尾多余尾逗号
 * 2. 字符串内部未转义的真实换行/回车/制表符
 * 3. 中文字符串内部误用的未转义英文双引号（前瞻判断是否为合法结束引号）
 */
function repairMalformedJson(input: string): string {
  const noTrailing = input.replace(/,\s*([}\]])/g, "$1");

  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < noTrailing.length; i++) {
    const ch = noTrailing[i];

    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        out += "\\r";
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      if (ch === '"') {
        let j = i + 1;
        while (j < noTrailing.length && /\s/.test(noTrailing[j])) j++;
        const nextCh = noTrailing[j];
        const isClosingQuote =
          nextCh === undefined ||
          nextCh === "," ||
          nextCh === ":" ||
          nextCh === "}" ||
          nextCh === "]";

        if (isClosingQuote) {
          inString = false;
          out += '"';
        } else {
          out += '\\"';
        }
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
  }

  return out;
}

export function parseJsonResilient<T>(raw: string): T {
  const extracted = extractJsonString(raw);
  try {
    return JSON.parse(extracted) as T;
  } catch {
    const repaired = repairMalformedJson(extracted);
    return JSON.parse(repaired) as T;
  }
}

export async function callLlmJson<T>(opts: {
  config: ResolvedLlmConfig;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}): Promise<T> {
  const { config, systemPrompt, userPrompt } = opts;
  const baseTemperature = opts.temperature ?? 0.2;
  const endpoint = buildEndpointUrl(config.protocol, config.baseUrl);

  let lastError: Error | null = null;
  let useResponseFormat = config.protocol === "openai";

  for (let attempt = 0; attempt < 2; attempt++) {
    const temperature = attempt === 0 ? baseTemperature : 0.05;
    const strictSuffix =
      attempt === 0
        ? ""
        : "\n\n【重要】上一次输出 JSON 语法解析失败。本次请务必输出严格合法的 JSON，字符串内严禁出现未转义英文双引号，中文引号统一用「」。";

    const headers: Record<string, string> =
      config.protocol === "anthropic"
        ? {
            "Content-Type": "application/json",
            "x-api-key": config.apiKey,
            "anthropic-version": "2023-06-01",
          }
        : {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
          };

    const body =
      config.protocol === "anthropic"
        ? {
            model: config.model,
            max_tokens: 8192,
            temperature,
            system: `${systemPrompt}${strictSuffix}\n\n请只输出严格合法的 JSON 对象，不要包含任何额外的解释或 Markdown 标记。`,
            messages: [{ role: "user", content: userPrompt }],
          }
        : {
            model: config.model,
            temperature,
            max_tokens: 8192,
            ...(useResponseFormat
              ? { response_format: { type: "json_object" } }
              : {}),
            messages: [
              { role: "system", content: `${systemPrompt}${strictSuffix}` },
              { role: "user", content: userPrompt },
            ],
          };

    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (response.ok) {
      try {
        if (config.protocol === "anthropic") {
          const data = (await response.json()) as {
            content?: Array<{ type?: string; text?: string }>;
          };
          const text = (data.content || [])
            .filter((b) => b.type === "text" && typeof b.text === "string")
            .map((b) => b.text)
            .join("\n")
            .trim();
          if (!text) {
            throw new Error("Anthropic 协议接口返回内容为空");
          }
          return parseJsonResilient<T>(text);
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
          throw new Error("OpenAI 兼容接口返回内容为空（可能是推理 Token 耗尽上限）");
        }
        return parseJsonResilient<T>(content);
      } catch (parseErr) {
        lastError =
          parseErr instanceof Error ? parseErr : new Error("模型返回 JSON 解析失败");
        if (attempt === 0) {
          continue;
        }
        throw lastError;
      }
    }

    const errText = await response.text();
    lastError = new Error(
      `${config.protocol === "anthropic" ? "Anthropic" : "OpenAI"} API 请求失败 (${response.status}): ${errText.slice(0, 220)}`
    );

    if (
      config.protocol === "openai" &&
      useResponseFormat &&
      response.status === 400 &&
      /response_format/i.test(errText) &&
      attempt === 0
    ) {
      useResponseFormat = false;
      continue;
    }

    if ((response.status === 429 || response.status >= 500) && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }

    throw lastError;
  }

  throw lastError ?? new Error("LLM API 调用失败");
}
