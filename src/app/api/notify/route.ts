import { NextRequest, NextResponse } from "next/server";
import { buildFeishuCardPayload } from "@/lib/notifyFormatter";
import { readServerSettings } from "@/lib/serverSettings";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      webhookUrl?: string;
      title: string;
      markdown: string;
    };

    const serverSettings = readServerSettings();
    const targetUrl = (
      body.webhookUrl ||
      serverSettings?.webhookUrl ||
      process.env.NOTIFY_WEBHOOK_URL ||
      ""
    ).trim();

    if (!targetUrl) {
      return NextResponse.json({
        mode: "simulated",
        ok: true,
        message: "未配置企业微信/飞书 Webhook，已在本地完成企微晨报卡片模拟推送预览。",
      });
    }

    const isFeishu =
      targetUrl.includes("feishu.cn") || targetUrl.includes("larksuite.com");
    const payload = isFeishu
      ? buildFeishuCardPayload(body.title, body.markdown)
      : {
          msgtype: "markdown",
          markdown: { content: body.markdown },
        };

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const txt = await res.text();
      return NextResponse.json(
        { error: `Webhook 推送失败 (${res.status}): ${txt.slice(0, 150)}` },
        { status: 502 }
      );
    }

    // 校验飞书/企微业务错误码（HTTP 200 但 code/errcode 非 0）
    try {
      const respJson = (await res.json()) as {
        code?: number;
        errcode?: number;
        msg?: string;
        errmsg?: string;
      };
      if (respJson.code && respJson.code !== 0) {
        return NextResponse.json(
          { error: `飞书推送被拒绝 (${respJson.code}): ${respJson.msg || "请检查 Webhook 配置"}` },
          { status: 502 }
        );
      }
      if (respJson.errcode && respJson.errcode !== 0) {
        return NextResponse.json(
          { error: `企业微信推送被拒绝 (${respJson.errcode}): ${respJson.errmsg || ""}` },
          { status: 502 }
        );
      }
    } catch {
      // 非 JSON 响应忽略
    }

    return NextResponse.json({
      mode: "live_webhook",
      ok: true,
      message: isFeishu ? "已成功推送至飞书群机器人！" : "已成功推送至企业微信群机器人！",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "推送异常" },
      { status: 500 }
    );
  }
}
