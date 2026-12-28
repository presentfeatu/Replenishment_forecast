"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DarkSelect } from "@/components/DarkSelect";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

interface TrialRequestItem {
  requestId: string;
  email: string;
  companyName: string;
  storeCount: number;
  platform: string;
  note: string;
  contact?: string;
  contactName?: string;
  role?: "demand" | "investor";
  source?: "login" | "pitch_site";
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  handledAt: string | null;
  issuedKeyId: string | null;
}

interface AccessKeyItem {
  keyId: string;
  tenantId: string;
  companyName: string;
  email: string;
  platform: string;
  storeCount: number;
  keyPreview: string;
  status: "active" | "revoked";
  allowUpload?: boolean;
  excludeFromPilotProgress?: boolean;
  uploadRequestedAt?: string | null;
  todayUsage?: {
    date: string;
    forecast: number;
    agents: number;
    copilot: number;
    limits: { forecast: number; agents: number; copilot: number };
  };
  expiresAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

interface SmtpInfo {
  configured: boolean;
  host: string;
  port: number;
  from: string;
}

interface GlobalLlmSettings {
  protocol: "openai" | "anthropic";
  baseUrl: string;
  model: string;
  webhookUrl: string;
  hasServerApiKey: boolean;
  maskedApiKey: string;
  hasEnvApiKey: boolean;
}

const PLATFORM_LABELS: Record<string, string> = {
  qianniuhua: "美团牵牛花",
  pospal: "银豹 PosPal",
  meituan_shangou: "美团闪购",
  other: "其他系统",
};

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"requests" | "keys" | "system">("requests");
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<TrialRequestItem[]>([]);
  const [autoIssueTrialKey, setAutoIssueTrialKey] = useState(false);
  const [togglingAutoIssue, setTogglingAutoIssue] = useState(false);
  const [keys, setKeys] = useState<AccessKeyItem[]>([]);
  const [smtp, setSmtp] = useState<SmtpInfo>({
    configured: false,
    host: "",
    port: 465,
    from: "",
  });
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  // Issued key modal
  const [issuedModal, setIssuedModal] = useState<{
    companyName: string;
    email: string;
    plaintextKey: string;
    emailSent: boolean;
    emailError?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Manual create key form
  const [newCompany, setNewCompany] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPlatform, setNewPlatform] = useState("qianniuhua");
  const [newStoreCount, setNewStoreCount] = useState(3);
  const [newExpiresDays, setNewExpiresDays] = useState(30);
  const [newExcludeFromPilot, setNewExcludeFromPilot] = useState(false);
  const [newSendEmail, setNewSendEmail] = useState(true);
  const [creatingKey, setCreatingKey] = useState(false);

  // Per-account quota limit editor
  const [editingQuotaKeyId, setEditingQuotaKeyId] = useState<string | null>(null);
  const [quotaDraft, setQuotaDraft] = useState<{
    forecast: number;
    agents: number;
    copilot: number;
  }>({ forecast: 5, agents: 5, copilot: 5 });

  // System settings (Global LLM + SMTP test)
  const [llmSettings, setLlmSettings] = useState<GlobalLlmSettings | null>(null);
  const [llmProtocol, setLlmProtocol] = useState<"openai" | "anthropic">("openai");
  const [llmBaseUrl, setLlmBaseUrl] = useState("");
  const [llmModel, setLlmModel] = useState("");
  const [llmApiKey, setLlmApiKey] = useState("");
  const [savingLlm, setSavingLlm] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);

  const showToast = (text: string, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [reqRes, keyRes, setRes] = await Promise.all([
        fetch("/api/admin/trial-requests"),
        fetch("/api/admin/keys"),
        fetch("/api/settings"),
      ]);
      if (reqRes.status === 401 || reqRes.status === 403) {
        router.replace("/login");
        return;
      }
      const reqData = await reqRes.json();
      const keyData = await keyRes.json();
      const setData = await setRes.json();

      setRequests(reqData.requests || []);
      if (reqData.pilotPolicy) {
        setAutoIssueTrialKey(Boolean(reqData.pilotPolicy.autoIssueTrialKey));
      }
      setKeys(keyData.keys || []);
      if (keyData.smtp) setSmtp(keyData.smtp);
      if (setData.settings) {
        setLlmSettings(setData.settings);
        setLlmProtocol(setData.settings.protocol || "openai");
        setLlmBaseUrl(setData.settings.baseUrl || "");
        setLlmModel(setData.settings.model || "");
      }
    } catch {
      showToast("拉取管理数据失败，请刷新重试", true);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleApprove = async (req: TrialRequestItem) => {
    try {
      const res = await fetch(`/api/admin/trial-requests/${req.requestId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInDays: 30 }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "审批失败", true);
        return;
      }
      setIssuedModal({
        companyName: req.companyName,
        email: req.email,
        plaintextKey: data.plaintextKey,
        emailSent: Boolean(data.emailSent),
        emailError: data.emailError,
      });
      setCopied(false);
      await fetchAll();
    } catch {
      showToast("审批请求失败", true);
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      const res = await fetch("/api/admin/trial-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action: "reject" }),
      });
      if (res.ok) {
        showToast("已拒绝该试用申请");
        await fetchAll();
      }
    } catch {
      showToast("操作失败", true);
    }
  };

  const handleDeleteRequest = async (req: TrialRequestItem) => {
    const ok = window.confirm(
      `确定永久删除「${req.companyName}」吗？\n\n将同步删除该账号在「试用申请审批」与「已发密钥管理」中的全部记录及仓库数据，删除后不可恢复。`
    );
    if (!ok) return;
    try {
      const res = await fetch("/api/admin/trial-requests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: req.requestId }),
      });
      if (res.ok) {
        showToast(`已同步删除「${req.companyName}」的申请与关联密钥`);
        await fetchAll();
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "删除失败", true);
      }
    } catch {
      showToast("删除请求失败", true);
    }
  };

  const handleDeleteKey = async (item: AccessKeyItem) => {
    const ok = window.confirm(
      `确定永久删除账号「${item.companyName}」吗？\n\n将同步删除其在「已发密钥管理」与「试用申请审批」中的全部记录及仓库数据，删除后不可恢复。`
    );
    if (!ok) return;
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        showToast(`已同步删除「${item.companyName}」的密钥与关联申请`);
        await fetchAll();
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "删除失败", true);
      }
    } catch {
      showToast("删除请求失败", true);
    }
  };

  const handleToggleAutoIssue = async () => {
    if (togglingAutoIssue) return;
    const nextValue = !autoIssueTrialKey;
    setTogglingAutoIssue(true);
    try {
      const res = await fetch("/api/admin/trial-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_auto_issue",
          autoIssueTrialKey: nextValue,
        }),
      });
      const data = await res.json();
      if (res.ok && data.pilotPolicy) {
        setAutoIssueTrialKey(Boolean(data.pilotPolicy.autoIssueTrialKey));
        showToast(
          nextValue
            ? "已开启「自动发密钥」：需求方填有效邮箱提交后将自动生成并发送密钥"
            : "已关闭「自动发密钥」：所有新申请均需你手动审批后才发码"
        );
      } else {
        showToast(data.error || "切换失败", true);
      }
    } catch {
      showToast("切换自动发密钥状态失败", true);
    } finally {
      setTogglingAutoIssue(false);
    }
  };

  const handleCreateManualKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingKey) return;
    setCreatingKey(true);
    try {
      const res = await fetch("/api/admin/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: newCompany,
          email: newEmail,
          platform: newPlatform,
          storeCount: newStoreCount,
          expiresInDays: newExpiresDays,
          excludeFromPilotProgress: newExcludeFromPilot,
          sendEmail: newSendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "创建失败", true);
        setCreatingKey(false);
        return;
      }
      setIssuedModal({
        companyName: newCompany,
        email: newEmail,
        plaintextKey: data.plaintextKey,
        emailSent: Boolean(data.emailSent),
        emailError: data.emailError,
      });
      setCopied(false);
      setNewCompany("");
      setNewEmail("");
      setNewExcludeFromPilot(false);
      await fetchAll();
    } catch {
      showToast("创建密钥失败", true);
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleKeyStatus = async (item: AccessKeyItem) => {
    const nextStatus = item.status === "active" ? "revoked" : "active";
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        showToast(
          nextStatus === "revoked"
            ? `已停用 ${item.companyName} 的访问密钥`
            : `已恢复 ${item.companyName} 的访问密钥`
        );
        await fetchAll();
      }
    } catch {
      showToast("更新状态失败", true);
    }
  };

  const handleToggleUploadPermission = async (item: AccessKeyItem) => {
    const nextAllow = !item.allowUpload;
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ allowUpload: nextAllow }),
      });
      if (res.ok) {
        showToast(
          nextAllow
            ? `已为「${item.companyName}」开放自有表格上传权限`
            : `已关闭「${item.companyName}」的自有表格上传权限`
        );
        await fetchAll();
      }
    } catch {
      showToast("更新上传权限失败", true);
    }
  };

  const handleTogglePilotVisibility = async (item: AccessKeyItem) => {
    const nextExclude = !item.excludeFromPilotProgress;
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excludeFromPilotProgress: nextExclude }),
      });
      if (res.ok) {
        showToast(
          nextExclude
            ? `「${item.companyName}」已设为不计入官网招募进度`
            : `「${item.companyName}」已恢复计入官网招募进度`
        );
        await fetchAll();
      }
    } catch {
      showToast("更新官网名额统计失败", true);
    }
  };

  const handleResetDailyQuota = async (item: AccessKeyItem) => {
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetQuota: true }),
      });
      if (res.ok) {
        showToast(`已重置「${item.companyName}」今日 AI 体验次数`);
        await fetchAll();
      }
    } catch {
      showToast("重置额度失败", true);
    }
  };

  const handleSaveQuotaLimits = async (item: AccessKeyItem) => {
    try {
      const res = await fetch(`/api/admin/keys/${item.keyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customLimits: quotaDraft }),
      });
      if (res.ok) {
        showToast(
          `已更新「${item.companyName}」每日限额（预测 ${quotaDraft.forecast} / 巡检 ${quotaDraft.agents} / 副驾 ${quotaDraft.copilot}）`
        );
        setEditingQuotaKeyId(null);
        await fetchAll();
      } else {
        showToast("更新限额失败", true);
      }
    } catch {
      showToast("更新限额异常", true);
    }
  };

  const handleSaveGlobalLlm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLlm(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          protocol: llmProtocol,
          baseUrl: llmBaseUrl,
          model: llmModel,
          apiKey: llmApiKey.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "保存失败", true);
      } else {
        setLlmSettings(data.settings);
        setLlmApiKey("");
        showToast("已保存全局大模型配置，所有试用客户生效");
      }
    } catch {
      showToast("保存失败", true);
    } finally {
      setSavingLlm(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingEmail(true);
    try {
      const res = await fetch("/api/admin/email-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: testEmailTo }),
      });
      const data = await res.json();
      if (data.sent) {
        showToast(`测试邮件已发送至 ${testEmailTo}`);
      } else {
        showToast(data.error || "SMTP 发送失败", true);
      }
    } catch {
      showToast("发送测试邮件异常", true);
    } finally {
      setTestingEmail(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  const pendingCount = requests.filter((r) => r.status === "pending").length;
  const activeKeyCount = keys.filter((k) => k.status === "active").length;
  const uploadRequestCount = keys.filter(
    (k) => Boolean(k.uploadRequestedAt) && !k.allowUpload
  ).length;

  return (
    <div className="min-h-dvh bg-[#161618] text-[#ececee]">
      {/* Sticky Top Header */}
      <header className="gd-header sticky top-0 z-30 h-14">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2">
              <span className="grid h-4 w-4 grid-cols-2 gap-[2px] p-[1px]">
                <span className="rounded-[1px] bg-[#ececee]" />
                <span className="rounded-[1px] bg-[#ceff00]" />
                <span className="rounded-[1px] bg-[#4d4d55]" />
                <span className="rounded-[1px] bg-[#ececee]" />
              </span>
              <span className="font-mono text-[15px] font-bold tracking-tight text-[#ececee]">
                Fresh<span className="text-[#ceff00]">Cast</span>
              </span>
            </div>
            <span className="rounded border border-[#ceff00]/40 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#ceff00]">
              ADMIN CONSOLE
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="gd-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              进入补货工作台
            </Link>
            <button
              type="button"
              onClick={fetchAll}
              className="gd-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              刷新
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="gd-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs text-[#a0a0a8]"
            >
              <LogOut className="h-3.5 w-3.5" />
              退出
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {toast && (
          <div
            className={`mb-6 flex items-center gap-2 rounded-[10px] border px-4 py-3 text-xs ${
              toast.isError
                ? "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#fca5a5]"
                : "border-[#22c55e]/40 bg-[#22c55e]/10 text-[#86efac]"
            }`}
          >
            {toast.isError ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* 4-column Hairline KPI Grid */}
        <section className="grid grid-cols-2 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] sm:grid-cols-4">
          <div className="bg-[#1d1d20] p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#82828b]">
              PENDING REQUESTS
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#ceff00]">
              {pendingCount}
            </div>
            <div className="mt-1 text-xs text-[#a0a0a8]">待审批试用申请</div>
          </div>
          <div className="bg-[#1d1d20] p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#82828b]">
              ACTIVE KEYS
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#ececee]">
              {activeKeyCount}
            </div>
            <div className="mt-1 text-xs text-[#a0a0a8]">生效中客户密钥</div>
          </div>
          <div className="bg-[#1d1d20] p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#82828b]">
              TOTAL TENANTS
            </div>
            <div className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[#ececee]">
              {keys.length}
            </div>
            <div className="mt-1 text-xs text-[#a0a0a8]">累计开通试用租户</div>
          </div>
          <div className="bg-[#1d1d20] p-5">
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#82828b]">
              SMTP DELIVERY
            </div>
            <div className="mt-2 flex items-center gap-2 font-mono text-lg font-semibold">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  smtp.configured ? "bg-[#22c55e]" : "bg-[#f59e0b]"
                }`}
              />
              <span>{smtp.configured ? "READY" : "NOT SET"}</span>
            </div>
            <div className="mt-1 truncate text-xs text-[#a0a0a8]">
              {smtp.configured ? smtp.host : "未配置时审批后可复制发码"}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="mt-6 flex flex-wrap gap-1.5 rounded-[10px] border border-[#29292e] bg-[#1d1d20] p-1">
          {[
            { id: "requests" as const, label: `试用申请审批 (${pendingCount})`, icon: Mail },
            {
              id: "keys" as const,
              label:
                uploadRequestCount > 0
                  ? `已发密钥管理 (${keys.length} · ${uploadRequestCount} 申请上传)`
                  : `已发密钥管理 (${keys.length})`,
              icon: KeyRound,
            },
            { id: "system" as const, label: "全局大模型 & SMTP 邮件", icon: Settings2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-[7px] px-4 py-2 text-xs font-semibold transition ${
                  activeTab === t.id
                    ? "bg-[#ceff00] text-[#161618]"
                    : "text-[#a0a0a8] hover:text-[#ececee]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Trial Requests */}
        {activeTab === "requests" && (
          <section className="gd-card mt-5 overflow-hidden">
            <div className="flex flex-col justify-between gap-4 border-b border-[#29292e] px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-[#ececee]">
                  首批试用与官网预约队列
                </h2>
                <p className="mt-0.5 text-xs text-[#82828b]">
                  {autoIssueTrialKey
                    ? "当前已开启自动发密钥：需求方留有效邮箱提交后自动发码；投资人或未留邮箱的线索仍需人工跟进。"
                    : "当前为人工掌控模式：新提交均进入待审批队列，由你点击「批准并发邮件」后才生成并发送密钥。"}
                </p>
              </div>
              <button
                type="button"
                disabled={togglingAutoIssue}
                onClick={handleToggleAutoIssue}
                className={`inline-flex shrink-0 items-center gap-2.5 rounded-[8px] border px-3.5 py-2 text-xs font-semibold transition ${
                  autoIssueTrialKey
                    ? "border-[#ceff00]/50 bg-[#ceff00]/12 text-[#ceff00] hover:bg-[#ceff00]/20"
                    : "border-[#29292e] bg-[#161618] text-[#ececee] hover:border-[#3c3c44]"
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    autoIssueTrialKey ? "bg-[#ceff00]" : "bg-[#383840]"
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full transition-transform ${
                      autoIssueTrialKey
                        ? "translate-x-3.5 bg-[#161618]"
                        : "translate-x-0.5 bg-[#a0a0a8]"
                    }`}
                  />
                </span>
                <span>
                  自动发密钥：{autoIssueTrialKey ? "已开启" : "已关闭"}
                </span>
              </button>
            </div>

            {requests.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#82828b]">
                暂无试用申请。客户可在 `/login` 切换到「申请首批试用」提交邮箱。
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#29292e] bg-[#161618] font-mono text-[11px] uppercase text-[#82828b]">
                    <tr>
                      <th className="px-5 py-3">商户 / 邮箱</th>
                      <th className="px-4 py-3">规模与主力系统</th>
                      <th className="px-4 py-3">备注</th>
                      <th className="px-4 py-3">状态</th>
                      <th className="px-5 py-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#29292e]">
                    {requests.map((r) => (
                      <tr key={r.requestId} className="hover:bg-[#232327]/60">
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#ececee]">
                            <span>{r.companyName}</span>
                            {r.contactName && (
                              <span className="font-normal text-[#a0a0a8]">
                                ({r.contactName})
                              </span>
                            )}
                            {r.source === "pitch_site" && (
                              <span className="rounded border border-[#ceff00]/30 bg-[#ceff00]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#ceff00]">
                                官网预约
                              </span>
                            )}
                            {r.role === "investor" && (
                              <span className="rounded border border-[#22c55e]/30 bg-[#22c55e]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#4ade80]">
                                投资人
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-[#a0a0a8]">
                            {r.email || "未留邮箱"}
                            {r.contact && (
                              <span className="ml-2 text-[#82828b]">
                                · 联系: {r.contact}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-[#ececee]">
                            {r.storeCount} 仓/店
                          </span>
                          <span className="mx-1.5 text-[#4d4d55]">·</span>
                          <span className="text-[#a0a0a8]">
                            {PLATFORM_LABELS[r.platform] || r.platform}
                          </span>
                        </td>
                        <td className="max-w-xs truncate px-4 py-3.5 text-[#a0a0a8]">
                          {r.note || "-"}
                        </td>
                        <td className="px-4 py-3.5">
                          {r.status === "pending" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#fbbf24]">
                              PENDING
                            </span>
                          ) : r.status === "approved" ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#22c55e]/40 bg-[#22c55e]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#4ade80]">
                              APPROVED
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#29292e] bg-[#26262a] px-2.5 py-0.5 font-mono text-[11px] text-[#82828b]">
                              REJECTED
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {r.status === "pending" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleApprove(r)}
                                  className="gd-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                                >
                                  <Send className="h-3 w-3" />
                                  批准并发邮件
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReject(r.requestId)}
                                  className="gd-btn-secondary px-2.5 py-1.5 text-xs text-[#a0a0a8]"
                                >
                                  拒绝
                                </button>
                              </>
                            ) : (
                              <span className="font-mono text-[11px] text-[#82828b]">
                                {r.handledAt ? r.handledAt.slice(0, 16).replace("T", " ") : "-"}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteRequest(r)}
                              title="同步删除申请与关联密钥"
                              className="inline-flex items-center gap-1 rounded-[7px] border border-[#ef4444]/30 bg-[#ef4444]/10 px-2.5 py-1.5 text-xs text-[#fca5a5] transition hover:border-[#ef4444]/60 hover:bg-[#ef4444]/20"
                            >
                              <Trash2 className="h-3 w-3" />
                              删除
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab 2: Issued Keys + Manual Creation */}
        {activeTab === "keys" && (
          <div className="mt-5 space-y-5">
            <form onSubmit={handleCreateManualKey} className="gd-card p-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#ceff00]">
                DIRECT ISSUE
              </div>
              <h2 className="mt-1 text-sm font-semibold text-[#ececee]">
                手动发放专属密钥并发送邮件
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-6">
                <input
                  type="text"
                  required
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="客户 / 闪电仓名称"
                  className="gd-input h-10 px-3 text-xs sm:col-span-2"
                />
                <input
                  type="email"
                  required={newSendEmail}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder={newSendEmail ? "接收密钥的邮箱" : "邮箱（选填，不发信可留空）"}
                  className="gd-input h-10 px-3 text-xs sm:col-span-2"
                />
                <DarkSelect
                  value={newPlatform}
                  onChange={setNewPlatform}
                  options={[
                    { value: "qianniuhua", label: "牵牛花" },
                    { value: "pospal", label: "银豹" },
                    { value: "meituan_shangou", label: "美团闪购" },
                    { value: "other", label: "其他" },
                  ]}
                />
                <button
                  type="submit"
                  disabled={creatingKey}
                  className="gd-btn-primary inline-flex h-10 items-center justify-center gap-1.5 px-4 text-xs"
                >
                  {creatingKey ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  {newSendEmail ? "生成并发信" : "仅生成密钥"}
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#82828b]">
                <label className="inline-flex items-center gap-2">
                  <span>仓数:</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newStoreCount}
                    onChange={(e) => setNewStoreCount(Number(e.target.value))}
                    className="gd-input h-7 w-16 px-2 font-mono text-xs"
                  />
                </label>
                <label className="inline-flex items-center gap-2">
                  <span>有效天数:</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={newExpiresDays}
                    onChange={(e) => setNewExpiresDays(Number(e.target.value))}
                    className="gd-input h-7 w-20 px-2 font-mono text-xs"
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#ececee]">
                  <input
                    type="checkbox"
                    checked={newExcludeFromPilot}
                    onChange={(e) => setNewExcludeFromPilot(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#ceff00]"
                  />
                  <span>不计入官网名额</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[#a0a0a8]">
                  <input
                    type="checkbox"
                    checked={newSendEmail}
                    onChange={(e) => setNewSendEmail(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#ceff00]"
                  />
                  <span>同时发送密钥邮件</span>
                </label>
              </div>
            </form>

            <section className="gd-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#29292e] bg-[#161618] font-mono text-[11px] uppercase text-[#82828b]">
                    <tr>
                      <th className="px-5 py-3">租户 / 邮箱</th>
                      <th className="px-4 py-3">密钥预览</th>
                      <th className="px-4 py-3">系统 / 规模</th>
                      <th className="px-4 py-3">最后登录</th>
                      <th className="px-4 py-3">今日 AI 次数</th>
                      <th className="px-4 py-3">自有上传</th>
                      <th className="px-4 py-3">官网名额</th>
                      <th className="px-4 py-3">状态</th>
                      <th className="px-5 py-3 text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#29292e]">
                    {keys.map((k) => (
                      <tr key={k.keyId} className="hover:bg-[#232327]/60">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-[#ececee]">
                            {k.companyName}
                          </div>
                          <div className="font-mono text-[11px] text-[#82828b]">
                            {k.email} · {k.tenantId}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#ceff00]">
                          {k.keyPreview}
                        </td>
                        <td className="px-4 py-3.5 text-[#a0a0a8]">
                          {PLATFORM_LABELS[k.platform] || k.platform} · {k.storeCount}店
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[#82828b]">
                          {k.lastLoginAt
                            ? k.lastLoginAt.slice(0, 16).replace("T", " ")
                            : "尚未登录"}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[#a0a0a8]">
                          {k.todayUsage ? (
                            editingQuotaKeyId === k.keyId ? (
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <label className="flex items-center gap-1 text-[10px]">
                                    <span>预测</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={999}
                                      value={quotaDraft.forecast}
                                      onChange={(e) =>
                                        setQuotaDraft((p) => ({
                                          ...p,
                                          forecast: Number(e.target.value),
                                        }))
                                      }
                                      className="gd-input h-6 w-12 px-1.5 font-mono text-[11px]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1 text-[10px]">
                                    <span>巡检</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={999}
                                      value={quotaDraft.agents}
                                      onChange={(e) =>
                                        setQuotaDraft((p) => ({
                                          ...p,
                                          agents: Number(e.target.value),
                                        }))
                                      }
                                      className="gd-input h-6 w-12 px-1.5 font-mono text-[11px]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1 text-[10px]">
                                    <span>调参</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={999}
                                      value={quotaDraft.copilot}
                                      onChange={(e) =>
                                        setQuotaDraft((p) => ({
                                          ...p,
                                          copilot: Number(e.target.value),
                                        }))
                                      }
                                      className="gd-input h-6 w-12 px-1.5 font-mono text-[11px]"
                                    />
                                  </label>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveQuotaLimits(k)}
                                    className="rounded bg-[#ceff00] px-2 py-0.5 text-[10px] font-semibold text-[#161618]"
                                  >
                                    保存上限
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingQuotaKeyId(null)}
                                    className="text-[10px] text-[#82828b] hover:text-[#ececee]"
                                  >
                                    取消
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col items-start gap-1">
                                <span className="tabular-nums">
                                  预测 {k.todayUsage.forecast}/{k.todayUsage.limits.forecast} · 巡检{" "}
                                  {k.todayUsage.agents}/{k.todayUsage.limits.agents} · 调参{" "}
                                  {k.todayUsage.copilot}/{k.todayUsage.limits.copilot}
                                </span>
                                <div className="flex items-center gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => handleResetDailyQuota(k)}
                                    className="rounded border border-[#29292e] bg-[#161618] px-2 py-0.5 text-[10px] text-[#ceff00] transition hover:border-[#ceff00]/50"
                                  >
                                    重置次数
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingQuotaKeyId(k.keyId);
                                      setQuotaDraft({ ...k.todayUsage!.limits });
                                    }}
                                    className="text-[10px] text-[#82828b] transition hover:text-[#ececee]"
                                  >
                                    调整上限
                                  </button>
                                </div>
                              </div>
                            )
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleUploadPermission(k)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                                k.allowUpload
                                  ? "border-[#ceff00]/45 bg-[#ceff00]/10 text-[#ceff00] hover:bg-[#ceff00]/20"
                                  : k.uploadRequestedAt
                                  ? "border-[#f59e0b]/55 bg-[#f59e0b]/15 text-[#fbbf24] hover:bg-[#f59e0b]/25"
                                  : "border-[#29292e] bg-[#161618] text-[#82828b] hover:border-[#3c3c44] hover:text-[#ececee]"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  k.allowUpload
                                    ? "bg-[#ceff00]"
                                    : k.uploadRequestedAt
                                    ? "bg-[#fbbf24]"
                                    : "bg-[#4d4d55]"
                                }`}
                              />
                              {k.allowUpload
                                ? "已开放"
                                : k.uploadRequestedAt
                                ? "申请开放中 · 点击开放"
                                : "已关闭"}
                            </button>
                            {k.uploadRequestedAt && !k.allowUpload && (
                              <span className="font-mono text-[10px] text-[#fbbf24]/80">
                                {k.uploadRequestedAt.slice(0, 16).replace("T", " ")} 提交申请
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => handleTogglePilotVisibility(k)}
                            title="切换该密钥是否计入官网首页「前 10 家免费试点」已报名人数"
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                              k.excludeFromPilotProgress
                                ? "border-[#29292e] bg-[#161618] text-[#82828b] hover:border-[#3c3c44] hover:text-[#ececee]"
                                : "border-[#22c55e]/40 bg-[#22c55e]/10 text-[#4ade80] hover:bg-[#22c55e]/20"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                k.excludeFromPilotProgress ? "bg-[#4d4d55]" : "bg-[#4ade80]"
                              }`}
                            />
                            {k.excludeFromPilotProgress ? "不计入官网" : "计入官网"}
                          </button>
                        </td>
                        <td className="px-4 py-3.5">
                          {k.status === "active" ? (
                            <span className="inline-flex items-center gap-1 text-[#4ade80]">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              生效中
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#ef4444]">
                              <ShieldAlert className="h-3.5 w-3.5" />
                              已停用
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleToggleKeyStatus(k)}
                              className="gd-btn-secondary px-3 py-1.5 text-xs"
                            >
                              {k.status === "active" ? "立即停用" : "恢复生效"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteKey(k)}
                              title="同步删除密钥与关联申请"
                              className="inline-flex items-center gap-1 rounded-[7px] border border-[#ef4444]/30 bg-[#ef4444]/10 px-2.5 py-1.5 text-xs text-[#fca5a5] transition hover:border-[#ef4444]/60 hover:bg-[#ef4444]/20"
                            >
                              <Trash2 className="h-3 w-3" />
                              删除
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Tab 3: Global LLM & SMTP Test */}
        {activeTab === "system" && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form onSubmit={handleSaveGlobalLlm} className="gd-card p-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#ceff00]">
                GLOBAL LLM CREDENTIALS
              </div>
              <h2 className="mt-1 text-base font-semibold text-[#ececee]">
                全局大模型配置（仅管理员可改）
              </h2>
              <p className="mt-1 text-xs text-[#a0a0a8]">
                当前状态：
                {llmSettings?.hasServerApiKey
                  ? `已托管密钥 ${llmSettings.maskedApiKey}`
                  : llmSettings?.hasEnvApiKey
                  ? "使用服务器环境变量密钥"
                  : "未配置（将自动降级为本地气象模型）"}
              </p>

              <div className="mt-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#a0a0a8]">协议</label>
                    <DarkSelect
                      value={llmProtocol}
                      onChange={(v) =>
                        setLlmProtocol(v as "openai" | "anthropic")
                      }
                      options={[
                        { value: "openai", label: "OpenAI 兼容" },
                        { value: "anthropic", label: "Anthropic" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#a0a0a8]">模型名称</label>
                    <input
                      type="text"
                      value={llmModel}
                      onChange={(e) => setLlmModel(e.target.value)}
                      className="gd-input h-10 w-full px-3 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#a0a0a8]">Base URL</label>
                  <input
                    type="text"
                    value={llmBaseUrl}
                    onChange={(e) => setLlmBaseUrl(e.target.value)}
                    className="gd-input h-10 w-full px-3 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#a0a0a8]">
                    更新 API Key（留空则保持原有密钥不变）
                  </label>
                  <input
                    type="password"
                    value={llmApiKey}
                    onChange={(e) => setLlmApiKey(e.target.value)}
                    placeholder="sk-..."
                    className="gd-input h-10 w-full px-3 font-mono text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingLlm}
                  className="gd-btn-primary h-10 w-full text-xs"
                >
                  {savingLlm ? "保存中…" : "保存全局模型配置"}
                </button>
              </div>
            </form>

            <form onSubmit={handleSendTestEmail} className="gd-card p-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#ceff00]">
                SMTP EMAIL DELIVERY
              </div>
              <h2 className="mt-1 text-base font-semibold text-[#ececee]">
                发信服务状态与测试
              </h2>
              <div className="mt-3 rounded-[8px] border border-[#29292e] bg-[#161618] p-4 font-mono text-xs text-[#a0a0a8]">
                <div>STATUS: {smtp.configured ? "CONFIGURED" : "NOT CONFIGURED"}</div>
                <div className="mt-1">HOST: {smtp.host || "-"}:{smtp.port}</div>
                <div className="mt-1">FROM: {smtp.from || "-"}</div>
              </div>
              <p className="mt-3 text-xs text-[#82828b]">
                在服务器 `.env.local` 中配置 `SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / APP_PUBLIC_URL` 后重启即可自动发信。
              </p>
              <div className="mt-4 flex gap-2">
                <input
                  type="email"
                  required
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="输入你的邮箱测试发信"
                  className="gd-input h-10 flex-1 px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={testingEmail}
                  className="gd-btn-secondary inline-flex h-10 items-center gap-1.5 px-4 text-xs"
                >
                  {testingEmail ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  发送测试
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      {/* One-time Plaintext Key Modal */}
      {issuedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="gd-card-featured w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#ceff00]">
                ACCESS KEY ISSUED
              </div>
              <button
                type="button"
                onClick={() => setIssuedModal(null)}
                className="flex h-7 w-7 items-center justify-center rounded bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-2 text-lg font-semibold text-[#ececee]">
              {issuedModal.companyName} · 专属密钥已生成
            </h3>
            <p className="mt-1 text-xs text-[#a0a0a8]">
              明文密钥仅展示这一次，请确认客户已收到邮件或复制留存。
            </p>

            <div className="mt-4 flex items-center justify-between rounded-[8px] border border-[#29292e] bg-[#161618] px-4 py-3">
              <span className="font-mono text-lg font-bold tracking-wider text-[#ceff00]">
                {issuedModal.plaintextKey}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `【鲜算补货】${issuedModal.companyName} 试用访问密钥：${issuedModal.plaintextKey}，登录地址：${window.location.origin}/login`
                  );
                  setCopied(true);
                }}
                className="gd-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#22c55e]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "已复制" : "复制"}
              </button>
            </div>

            <div
              className={`mt-4 rounded-[8px] border px-3.5 py-2.5 text-xs ${
                issuedModal.emailSent
                  ? "border-[#22c55e]/40 bg-[#22c55e]/10 text-[#86efac]"
                  : "border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fcd34d]"
              }`}
            >
              {issuedModal.emailSent
                ? `已自动发送邮件至 ${issuedModal.email}`
                : `邮件未自动送达：${issuedModal.emailError || "未配置 SMTP"}（请点击上方「复制」手动发给客户）`}
            </div>

            <button
              type="button"
              onClick={() => setIssuedModal(null)}
              className="gd-btn-primary mt-5 h-10 w-full text-xs"
            >
              完成
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
