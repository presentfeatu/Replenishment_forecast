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

function createTransporter() {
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
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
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
