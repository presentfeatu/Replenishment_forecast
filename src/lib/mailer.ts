import fs from "fs";
import path from "path";
import nodemailer from "nodemailer";

export interface SmtpStatus {
  configured: boolean;
  host: string;
  port: number;
  from: string;
}

export function getSmtpStatus(): SmtpStatus {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || "465");
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  const from = (process.env.SMTP_FROM || user).trim();
  return {
    configured: Boolean(host && user && pass),
    host,
    port: Number.isFinite(port) ? port : 465,
    from,
  };
}

function createTransporter(socketTimeoutMs = 15000) {
  const host = (process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || "465");
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === "true"
      : port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: socketTimeoutMs,
  });
}

export async function sendAccessKeyEmail(input: {
  to: string;
  companyName: string;
  plaintextKey: string;
  loginUrl: string;
}): Promise<{ sent: boolean; error?: string }> {
  const status = getSmtpStatus();
  if (!status.configured) {
    return {
      sent: false,
      error: "服务端尚未配置 SMTP 环境变量（SMTP_HOST / SMTP_USER / SMTP_PASS），请复制密钥手动发送",
    };
  }

  try {
    const transporter = createTransporter();
    const subject = `【鲜算补货】您的专属试用访问密钥已开通（${input.companyName}）`;
    const text = [
      `您好，${input.companyName}：`,
      "",
      "您的「鲜算补货」首批试用权限已开通，专属访问密钥如下：",
      "",
      `访问密钥：${input.plaintextKey}`,
      `登录地址：${input.loginUrl}`,
      "",
      "快速开始（3步完成首次补货试算）：",
      "1. 打开登录地址，输入上方访问密钥进入您的专属多仓工作台；",
      "2. 点击右上角「导入 Excel」，直接上传牵牛花 / 银豹 / 美团闪购导出的 .xlsx 商品库存表与销售流水；",
      "3. 查看断货红警与 AI 气象预测建议，一键导出采购单 .xlsx 回传原系统下单。",
      "",
      "请妥善保管访问密钥，如需增加仓位或技术支持，请直接回复本邮件。",
    ].join("\n");

    const html = `
      <div style="background:#161618;color:#ececee;padding:32px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;line-height:1.6;">
        <div style="max-width:560px;margin:0 auto;background:#1d1d20;border:1px solid #29292e;border-radius:12px;padding:28px;">
          <div style="font-size:12px;letter-spacing:0.08em;color:#a0a0a8;font-family:monospace;">FRESHCAST // PILOT ACCESS</div>
          <h2 style="margin:10px 0 8px;font-size:22px;color:#ececee;">您的「鲜算补货」专属访问密钥已开通</h2>
          <p style="margin:0 0 20px;color:#a0a0a8;font-size:14px;">商户名称：<strong style="color:#ececee;">${input.companyName}</strong></p>
          <div style="background:#161618;border:1px solid #29292e;border-radius:8px;padding:16px 20px;margin-bottom:20px;">
            <div style="font-size:12px;color:#82828b;margin-bottom:6px;">ACCESS KEY（专属访问密钥）</div>
            <div style="font-size:22px;font-weight:700;letter-spacing:0.06em;color:#ceff00;font-family:monospace;">${input.plaintextKey}</div>
          </div>
          <p style="margin:0 0 20px;">
            <a href="${input.loginUrl}" style="display:inline-block;background:#ceff00;color:#161618;text-decoration:none;font-weight:600;padding:10px 20px;border-radius:8px;font-size:14px;">立即登录工作台 →</a>
          </p>
          <div style="border-top:1px solid #29292e;padding-top:16px;font-size:13px;color:#a0a0a8;">
            <p style="margin:0 0 6px;color:#ececee;font-weight:600;">3 步上手：</p>
            <ol style="margin:0;padding-left:18px;">
              <li>打开登录页输入上方密钥（支持电脑与手机同步数据）；</li>
              <li>点击「导入 Excel」，上传牵牛花 / 银豹 / 美团闪购原生导出表；</li>
              <li>一键导出原格式采购单 <code>.xlsx</code> 回导下单。</li>
            </ol>
          </div>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: status.from,
      to: input.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "SMTP 邮件发送失败",
    };
  }
}

export async function sendTestEmail(to: string): Promise<{ sent: boolean; error?: string }> {
  return sendAccessKeyEmail({
    to,
    companyName: "SMTP 连通性测试",
    plaintextKey: "XS-TEST-0000-SMTP",
    loginUrl: process.env.APP_PUBLIC_URL?.trim() || "http://127.0.0.1:3000/login",
  });
}

const BP_PDF_FILENAME = "FreshCast_鲜算补货_商业计划书_2026.pdf";

function resolveBpPdfPath(): string | null {
  const candidates = [
    process.env.BP_PDF_PATH?.trim(),
    path.join(process.cwd(), "docs", BP_PDF_FILENAME),
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export async function sendBusinessPlanEmail(input: {
  to: string;
  contactName?: string;
  organization: string;
  intent?: string;
}): Promise<{ sent: boolean; error?: string }> {
  const status = getSmtpStatus();
  if (!status.configured) {
    return {
      sent: false,
      error: "服务端尚未配置 SMTP 邮件服务",
    };
  }

  const pdfPath = resolveBpPdfPath();
  if (!pdfPath) {
    return {
      sent: false,
      error: "服务端未找到商业计划书 PDF 文件",
    };
  }

  const greetingName = input.contactName?.trim() || input.organization.trim() || "合作伙伴";
  const subject = "【FreshCast · 鲜算补货】完整商业计划书（2026 种子轮）";
  const text = [
    `${greetingName}，您好：`,
    "",
    `感谢您关注「FreshCast · 鲜算补货」（${input.organization}），附件为《FreshCast 鲜算补货商业计划书（2026 种子轮）》完整 PDF 文档（共 10 页），涵盖：`,
    "- 一线市场 4 类中小零售客群穿透验证（即时零售闪电仓 & 区域连锁）",
    "- 已上线 V1 多租户生产工作站能力与神经符号（Neurosymbolic）防幻觉架构",
    "- V1 → V2 专用时序模型算力降本路线（单店月算力压至 ¥10 以内）",
    "- 透明客户侧 ROI 账本、12 个月里程碑及 80 万种子轮精益财务模型",
    "",
    "线上实机体验：",
    "- 商业门户：https://freshcast.cn",
    "- AI 补货工作站：https://app.freshcast.cn",
    "",
    "如希望安排 15 分钟实机演示或获取工作站体验密钥，欢迎直接回复本邮件或联系：",
    "微信：Reason20230106 ｜ 手机：13514518630 ｜ 邮箱：wangziyang192@gmail.com",
    "",
    "FreshCast · 鲜算补货",
  ].join("\n");

  const html = `
    <div style="background:#161618;color:#ececee;padding:32px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;line-height:1.65;">
      <div style="max-width:580px;margin:0 auto;background:#1d1d20;border:1px solid #29292e;border-radius:12px;padding:28px;">
        <div style="font-size:11px;letter-spacing:0.1em;color:#ceff00;font-family:monospace;">FRESHCAST // SEED ROUND BUSINESS PLAN</div>
        <h2 style="margin:10px 0 8px;font-size:21px;color:#ececee;">FreshCast · 鲜算补货 商业计划书已送达</h2>
        <p style="margin:0 0 18px;color:#a0a0a8;font-size:14px;">
          ${greetingName}（<strong style="color:#ececee;">${input.organization}</strong>），您好！感谢关注鲜算补货。附件为完整版 10 页文档式商业计划书 PDF${input.intent ? `（您的合作意向：${input.intent}）` : ""}，敬请查收。
        </p>
        <div style="background:#161618;border:1px solid #29292e;border-radius:8px;padding:16px 18px;margin-bottom:20px;font-size:13px;color:#d4d4d8;">
          <div style="font-size:11px;color:#82828b;margin-bottom:8px;font-family:monospace;">ATTACHMENT // 附件内容摘要</div>
          <ul style="margin:0;padding-left:18px;line-height:1.8;">
            <li>一线市场 4 类中小客群穿透验证（P0 闪电仓 / P1 区域连锁）</li>
            <li>已上线 V1 多租户工作站与神经符号防幻觉架构</li>
            <li>V1 → V2 专用时序模型降本路线（单店算力 &lt; ¥10/月）</li>
            <li>客户侧保守 ROI 账本、12 个月里程碑与 80 万种子轮财务模型</li>
          </ul>
        </div>
        <div style="margin-bottom:20px;">
          <a href="https://freshcast.cn" style="display:inline-block;background:#ceff00;color:#161618;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px;font-size:13px;margin-right:10px;">访问官网门户 →</a>
          <a href="https://app.freshcast.cn" style="display:inline-block;background:#161618;color:#ececee;border:1px solid #383840;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:8px;font-size:13px;">体验 AI 工作站 →</a>
        </div>
        <div style="border-top:1px solid #29292e;padding-top:14px;font-size:12px;color:#82828b;">
          <div style="color:#ececee;font-weight:600;margin-bottom:4px;">直联沟通与 15 分钟实机演示预约</div>
          <div>商务微信：<span style="color:#ceff00;font-family:monospace;">Reason20230106</span> ｜ 直联手机：<span style="color:#ececee;font-family:monospace;">13514518630</span></div>
          <div>商务邮箱：<span style="color:#ececee;font-family:monospace;">wangziyang192@gmail.com</span></div>
        </div>
      </div>
    </div>
  `;

  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const transporter = createTransporter(60000);
      await transporter.sendMail({
        from: status.from,
        to: input.to,
        subject,
        text,
        html,
        attachments: [
          {
            filename: BP_PDF_FILENAME,
            path: pdfPath,
            contentType: "application/pdf",
          },
        ],
      });
      return { sent: true };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : "";
      const isTransient =
        msg.includes("disconnected") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT") ||
        msg.includes("socket");
      if (!isTransient || attempt === 2) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
    }
  }

  return {
    sent: false,
    error:
      lastError instanceof Error ? lastError.message : "商业计划书邮件发送失败",
  };
}
