"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createD03InitialState, SCENARIOS } from "@/data/d03Seed";
import { LlmProtocol } from "@/lib/llmClient";
import { runReplenishmentEngine } from "@/lib/replenishmentEngine";
import {
  AiForecastComparisonResult,
  CopilotOverride,
  MultiAgentWorkflowResult,
  PurchaseOrder,
  PurchaseOrderLine,
  RealWeatherData,
  ReplenishmentResult,
  ScenarioKey,
  StoreState,
} from "@/types/inventory";
import { AnalyticsView } from "@/components/AnalyticsView";
import { AgentsPanel } from "@/components/AgentsPanel";
import {
  AutomationBar,
  AutomationConfig,
  DEFAULT_AUTOMATION_CONFIG,
} from "@/components/AutomationBar";
import { CopilotBar } from "@/components/CopilotBar";
import { ImportDataModal, SettingsModal } from "@/components/Modals";
import { RealWeatherForecastBar } from "@/components/RealWeatherForecastBar";
import {
  BarChart3,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Download,
  Edit3,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Sparkles,
  Store,
  Upload,
  X,
} from "lucide-react";

type TabKey = "workbench" | "agents" | "analytics" | "orders";
type FilterKey = "all" | "order" | "stockout" | "blocked" | "expiry" | "A";

const SESSION_STORAGE_KEY = "opc_m1_03_session_v2";
const AUTOMATION_STORAGE_KEY = "opc_m1_03_automation_v1";

interface PersistedSession {
  state: StoreState;
  scenario: ScenarioKey;
  horizonDays: number;
  overrides: CopilotOverride[];
}

const TAB_META: Record<TabKey, { title: string; subtitle: string }> = {
  workbench: {
    title: "智能补货工作台",
    subtitle: "银豹进销存公式 · 100% 销售流水实时聚合",
  },
  agents: {
    title: "DeepSeek 多 Agent 诊断",
    subtitle: "断货归因 · 临期动态出清 · 企微晨报播报",
  },
  analytics: {
    title: "动销图表与流水台账",
    subtitle: "ABC 动销分级 · 历史流水与报损明细",
  },
  orders: {
    title: "已确认订货单",
    subtitle: "采购记录审计 · 已实时回写在途库存",
  },
};

export function ReplenishWorkbench() {
  const router = useRouter();
  const [state, setState] = useState<StoreState>(() => createD03InitialState());
  const [scenario, setScenario] = useState<ScenarioKey>("sunny_weekend");
  const [horizonDays, setHorizonDays] = useState<number>(1);
  const [overrides, setOverrides] = useState<CopilotOverride[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const [workflow, setWorkflow] = useState<MultiAgentWorkflowResult | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("workbench");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [expandedSku, setExpandedSku] = useState<string | null>("SKU-1001");

  // 左侧任务栏折叠与移动端抽屉状态
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  const [customCases, setCustomCases] = useState<Record<string, number>>({});
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    onHandQty: number;
    inTransitQty: number;
    remainingShelfDays: number;
  }>({ onHandQty: 0, inTransitQty: 0, remainingShelfDays: 1 });

  const [llmProtocol, setLlmProtocol] = useState<LlmProtocol>("openai");
  const [llmBaseUrl, setLlmBaseUrl] = useState<string>("https://platform.shuyanai.com/v1");
  const [apiKey, setApiKey] = useState<string>("");
  const [model, setModel] = useState<string>("deepseek-v4.1-flash");
  const [webhookUrl, setWebhookUrl] = useState<string>("");
  const [hasEnvApiKey, setHasEnvApiKey] = useState<boolean>(false);
  const [hasServerApiKey, setHasServerApiKey] = useState<boolean>(false);
  const [maskedServerApiKey, setMaskedServerApiKey] = useState<string>("");
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);

  const [runningAgents, setRunningAgents] = useState<boolean>(false);
  const [cityKey, setCityKey] = useState<string>("haikou");
  const [weather, setWeather] = useState<RealWeatherData | null>(null);
  const [loadingWeather, setLoadingWeather] = useState<boolean>(false);
  const [runningForecast, setRunningForecast] = useState<boolean>(false);
  const [aiComparison, setAiComparison] =
    useState<AiForecastComparisonResult | null>(null);
  const [orderBasis, setOrderBasis] = useState<"ai" | "formula">("formula");
  const [automation, setAutomation] = useState<AutomationConfig>(
    DEFAULT_AUTOMATION_CONFIG
  );
  const [pipelineStage, setPipelineStage] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const showToast = useCallback((text: string, isError?: boolean) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    try {
      const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
      if (rawSession) {
        const parsed = JSON.parse(rawSession) as PersistedSession;
        if (parsed?.state?.skus?.length > 0 && Array.isArray(parsed.state.sales)) {
          setState(parsed.state);
          if (parsed.scenario) setScenario(parsed.scenario);
          if (parsed.horizonDays) setHorizonDays(parsed.horizonDays);
          if (Array.isArray(parsed.overrides)) setOverrides(parsed.overrides);
        }
      }
      const savedProto = localStorage.getItem("opc_llm_protocol");
      if (savedProto === "anthropic" || savedProto === "openai") {
        setLlmProtocol(savedProto);
      }
      const savedUrl = localStorage.getItem("opc_llm_base_url");
      if (savedUrl) setLlmBaseUrl(savedUrl);
      setApiKey(
        localStorage.getItem("opc_llm_key") ||
          localStorage.getItem("opc_deepseek_key") ||
          ""
      );
      const savedModel =
        localStorage.getItem("opc_llm_model") ||
        localStorage.getItem("opc_deepseek_model") ||
        "deepseek-v4.1-flash";
      setModel(
        savedModel === "deepseek-chat" || savedModel === "deepseek-reasoner"
          ? "deepseek-v4.1-flash"
          : savedModel
      );
      setWebhookUrl(localStorage.getItem("opc_notify_webhook") || "");
      const savedAuto = localStorage.getItem(AUTOMATION_STORAGE_KEY);
      if (savedAuto) {
        setAutomation({
          ...DEFAULT_AUTOMATION_CONFIG,
          ...(JSON.parse(savedAuto) as Partial<AutomationConfig>),
        });
      }
    } catch {
      // ignore
    } finally {
      setHydrated(true);
    }

    // 拉取服务端共享的大模型与推送配置（部署到公网后，一人配置全员可用）
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const s = data?.settings;
        if (!s) return;
        setHasEnvApiKey(Boolean(s.hasEnvApiKey));
        setHasServerApiKey(Boolean(s.hasServerApiKey));
        setMaskedServerApiKey(s.maskedApiKey || "");
        if (s.updatedAt) {
          if (s.protocol === "anthropic" || s.protocol === "openai") {
            setLlmProtocol(s.protocol);
          }
          if (s.baseUrl) setLlmBaseUrl(s.baseUrl);
          if (s.model) setModel(s.model);
          if (typeof s.webhookUrl === "string") setWebhookUrl(s.webhookUrl);
          if (s.hasServerApiKey) {
            // 已有服务端共享 Key 时，清空本地冗余旧 Key，统一走服务端共享配置
            setApiKey("");
          }
        }
      })
      .catch(() => {
        // ignore
      });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedSession = { state, scenario, horizonDays, overrides };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
      localStorage.setItem(AUTOMATION_STORAGE_KEY, JSON.stringify(automation));
    } catch {
      // ignore
    }
  }, [state, scenario, horizonDays, overrides, automation, hydrated]);

  const summary = useMemo(
    () => runReplenishmentEngine(state, { scenario, horizonDays, overrides }),
    [state, scenario, horizonDays, overrides]
  );

  // 拉取当日真实天气数据
  const loadRealWeather = useCallback(
    async (targetCity: string, syncScenario = false) => {
      setLoadingWeather(true);
      try {
        const res = await fetch(
          `/api/weather?city=${encodeURIComponent(targetCity)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (data?.weather) {
          setWeather(data.weather);
          if (syncScenario && data.weather.mappedScenario) {
            setScenario(data.weather.mappedScenario);
          }
        }
      } catch {
        showToast("获取当日真实天气失败，请稍后重试", true);
      } finally {
        setLoadingWeather(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadRealWeather(cityKey, true);
  }, [cityKey, loadRealWeather]);

  // 同步当前下单箱数（优先遵循用户选定的 AI 预测或银豹公式基线）
  useEffect(() => {
    const next: Record<string, number> = {};
    for (const r of summary.results) {
      const aiRow = aiComparison?.bySku[r.skuCode];
      next[r.skuCode] =
        orderBasis === "ai" && aiRow ? aiRow.aiSuggestedCases : r.suggestedCases;
    }
    setCustomCases(next);
  }, [summary, aiComparison, orderBasis]);

  const runAgentsWithComparison = useCallback(
    async (
      comparisonToUse: AiForecastComparisonResult | null,
      weatherToUse: RealWeatherData | null,
      options?: { switchToAgentsTab?: boolean; silentToast?: boolean }
    ): Promise<MultiAgentWorkflowResult | null> => {
      setRunningAgents(true);
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) headers["x-llm-key"] = apiKey;

        const res = await fetch("/api/agents/run", {
          method: "POST",
          headers,
          body: JSON.stringify({
            state,
            scenario,
            horizonDays,
            overrides,
            aiComparison: comparisonToUse,
            weather: weatherToUse,
            cityKey,
            llmProtocol,
            llmBaseUrl,
            model,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "AI 多 Agent 运行失败", true);
          return null;
        }
        if (data.aiComparison && !comparisonToUse) {
          setAiComparison(data.aiComparison);
          setOrderBasis("ai");
        }
        setWorkflow(data.workflow);
        setHasEnvApiKey(Boolean(data.hasEnvApiKey));
        if (typeof data.hasServerApiKey === "boolean") {
          setHasServerApiKey(data.hasServerApiKey);
        }
        if (options?.switchToAgentsTab) {
          setActiveTab("agents");
        }
        if (!options?.silentToast) {
          showToast(
            data.workflow.mode === "deepseek_live"
              ? "已基于 AI 真实气象预测口径完成三步多 Agent 诊断。"
              : "已按 AI 气象预测口径完成本地策略兜底分析（填入 API Key 可开启实时推理）。"
          );
        }
        return data.workflow as MultiAgentWorkflowResult;
      } catch {
        showToast("调用多 Agent 接口失败", true);
        return null;
      } finally {
        setRunningAgents(false);
      }
    },
    [
      apiKey,
      cityKey,
      horizonDays,
      llmBaseUrl,
      llmProtocol,
      model,
      overrides,
      scenario,
      showToast,
      state,
    ]
  );

  const handleRunAiForecast = useCallback(
    async (opts?: {
      forceTriggerAgents?: boolean;
      pushBriefingAfter?: boolean;
      refreshWeatherFirst?: boolean;
    }) => {
      if (runningForecast || runningAgents) return;
      setRunningForecast(true);
      try {
        let activeWeather = weather;
        if (opts?.refreshWeatherFirst || !activeWeather) {
          setPipelineStage("1/3 拉取当日真实天气…");
          const wRes = await fetch(
            `/api/weather?city=${encodeURIComponent(cityKey)}`,
            { cache: "no-store" }
          );
          const wData = await wRes.json();
          if (wData?.weather) {
            activeWeather = wData.weather;
            setWeather(wData.weather);
          }
        }
        if (!activeWeather) {
          showToast("无法获取当日天气，请稍后重试", true);
          return;
        }

        const shouldRunAgents =
          opts?.forceTriggerAgents || opts?.pushBriefingAfter || automation.autoTriggerAgents;

        setPipelineStage(
          shouldRunAgents
            ? "1/2 AI 正在结合真实天气预测…"
            : "AI 正在结合真实天气预测…"
        );
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) headers["x-llm-key"] = apiKey;

        const res = await fetch("/api/forecast", {
          method: "POST",
          headers,
          body: JSON.stringify({
            state,
            scenario,
            horizonDays,
            overrides,
            weather: activeWeather,
            cityKey,
            llmProtocol,
            llmBaseUrl,
            model,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || "AI 真实气象预测失败", true);
          return;
        }

        const nextComparison = data.comparison as AiForecastComparisonResult;
        setAiComparison(nextComparison);
        setOrderBasis("ai");
        const nowIso = new Date().toISOString();
        setAutomation((prev) => ({ ...prev, lastForecastRunAt: nowIso }));
        // 预测阶段立即结束并释放状态，先将真实气象预测对比结果展示给用户
        setRunningForecast(false);

        if (shouldRunAgents) {
          showToast(
            `AI 真实气象预测已完成（AI ${nextComparison.aiTotalCases} 箱 vs 公式 ${nextComparison.formulaTotalCases} 箱），开始联动多 Agent 诊断…`
          );
          setPipelineStage("2/2 联动触发多 Agent 诊断（AI 口径）…");
          // 让出一次渲染周期，确保预测结果卡片与表格先完成绘制再启动多 Agent 推理
          await new Promise<void>((resolve) => setTimeout(resolve, 0));

          const wf = await runAgentsWithComparison(nextComparison, activeWeather, {
            switchToAgentsTab: false,
            silentToast: true,
          });

          if (opts?.pushBriefingAfter && wf) {
            setPipelineStage("3/3 正在自动推送晨报至飞书/企微…");
            const pushRes = await fetch("/api/notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                webhookUrl,
                title: wf.wecomBriefing.title,
                markdown: wf.wecomBriefing.markdown,
              }),
            });
            const pushData = await pushRes.json();
            const todayKey = new Date().toISOString().slice(0, 10);
            setAutomation((prev) => ({
              ...prev,
              lastBriefingSentDate: todayKey,
              lastBriefingRunAt: new Date().toISOString(),
            }));
            if (!pushRes.ok) {
              showToast(pushData.error || "定时晨报推送失败", true);
            } else {
              showToast(
                `全自动晨报任务完成：AI 建议 ${nextComparison.aiTotalCases} 箱，${pushData.message}`
              );
            }
          } else if (wf) {
            showToast("多 Agent 诊断已完成，已按最新 AI 气象预测口径更新！");
          }
        } else {
          showToast(
            `AI 真实气象预测完成（AI ${nextComparison.aiTotalCases} 箱 vs 公式 ${nextComparison.formulaTotalCases} 箱）。`
          );
        }
      } catch {
        showToast("请求 AI 预测接口失败", true);
      } finally {
        setRunningForecast(false);
        setPipelineStage(null);
      }
    },
    [
      apiKey,
      automation.autoTriggerAgents,
      cityKey,
      horizonDays,
      llmBaseUrl,
      llmProtocol,
      model,
      overrides,
      runAgentsWithComparison,
      runningAgents,
      runningForecast,
      scenario,
      showToast,
      state,
      weather,
      webhookUrl,
    ]
  );

  // 定时调度器：支持周期自动预测联动多 Agent，以及每日 08:00 自动推送晨报
  useEffect(() => {
    if (!hydrated) return;
    const timer = setInterval(() => {
      if (runningForecast || runningAgents) return;
      const now = new Date();
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        "0"
      )}-${String(now.getDate()).padStart(2, "0")}`;
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      // 1. 每日定时晨报推送（默认 08:00，每天仅自动推 1 次）
      if (
        automation.dailyBriefingEnabled &&
        hhmm === automation.dailyBriefingTime &&
        automation.lastBriefingSentDate !== todayKey
      ) {
        void handleRunAiForecast({
          refreshWeatherFirst: true,
          forceTriggerAgents: true,
          pushBriefingAfter: true,
        });
        return;
      }

      // 2. 周期定时预测（并按配置联动多 Agent）
      if (automation.autoForecastEnabled) {
        const lastMs = automation.lastForecastRunAt
          ? new Date(automation.lastForecastRunAt).getTime()
          : 0;
        const intervalMs = automation.forecastIntervalMinutes * 60_000;
        if (now.getTime() - lastMs >= intervalMs) {
          void handleRunAiForecast({
            refreshWeatherFirst: true,
            forceTriggerAgents: automation.autoTriggerAgents,
            pushBriefingAfter: false,
          });
        }
      }
    }, 15_000);

    return () => clearInterval(timer);
  }, [automation, handleRunAiForecast, hydrated, runningAgents, runningForecast]);

  const handleRunAgents = async () => {
    setMobileMenuOpen(false);
    await runAgentsWithComparison(aiComparison, weather, {
      switchToAgentsTab: true,
      silentToast: false,
    });
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    router.replace("/login");
    router.refresh();
  };

  const handleSaveInlineEdit = (skuCode: string) => {
    setState((prev) => ({
      ...prev,
      lastUpdatedAt: new Date().toISOString(),
      skus: prev.skus.map((sku) =>
        sku.skuCode !== skuCode
          ? sku
          : {
              ...sku,
              onHandQty: Math.max(0, Math.round(editDraft.onHandQty)),
              inTransitQty: Math.max(0, Math.round(editDraft.inTransitQty)),
              remainingShelfDays: Math.max(1, Math.round(editDraft.remainingShelfDays)),
            }
      ),
    }));
    setEditingSku(null);
    showToast(`已更新 ${skuCode} 实时库存并完成全店银豹公式重算。`);
  };

  const handleResetD03 = () => {
    const fresh = createD03InitialState();
    setState(fresh);
    setScenario("sunny_weekend");
    setHorizonDays(1);
    setOverrides([]);
    setWorkflow(null);
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast("已一键重置当前浏览器会话为 D03 官方基准数据。");
  };

  const handleImportStockCsv = (csvText: string) => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      showToast("CSV 内容至少需要表头和 1 行数据", true);
      return;
    }

    const patchMap = new Map<
      string,
      { onHandQty?: number; inTransitQty?: number; remainingShelfDays?: number }
    >();
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      if (!cols[0]) continue;
      patchMap.set(cols[0].toUpperCase(), {
        onHandQty: cols[1] !== undefined && cols[1] !== "" ? Number(cols[1]) : undefined,
        inTransitQty: cols[2] !== undefined && cols[2] !== "" ? Number(cols[2]) : undefined,
        remainingShelfDays:
          cols[3] !== undefined && cols[3] !== "" ? Number(cols[3]) : undefined,
      });
    }

    let updatedCount = 0;
    setState((prev) => ({
      ...prev,
      lastUpdatedAt: new Date().toISOString(),
      skus: prev.skus.map((sku) => {
        const patch = patchMap.get(sku.skuCode.toUpperCase());
        if (!patch) return sku;
        updatedCount += 1;
        return {
          ...sku,
          onHandQty:
            patch.onHandQty !== undefined && !Number.isNaN(patch.onHandQty)
              ? Math.max(0, Math.round(patch.onHandQty))
              : sku.onHandQty,
          inTransitQty:
            patch.inTransitQty !== undefined && !Number.isNaN(patch.inTransitQty)
              ? Math.max(0, Math.round(patch.inTransitQty))
              : sku.inTransitQty,
          remainingShelfDays:
            patch.remainingShelfDays !== undefined &&
            !Number.isNaN(patch.remainingShelfDays)
              ? Math.max(1, Math.round(patch.remainingShelfDays))
              : sku.remainingShelfDays,
        };
      }),
    }));
    setWorkflow(null);
    showToast(`成功导入并刷新 ${updatedCount} 个 SKU 的实时库存。`);
  };

  const handleAppendSales = (
    rows: Array<{
      date: string;
      weekday: string;
      weather: string;
      skuCode: string;
      qty: number;
    }>
  ) => {
    setState((prev) => {
      const skuMap = new Map(prev.skus.map((s) => [s.skuCode, s]));
      const added = rows
        .map((row, idx) => {
          const sku = skuMap.get(row.skuCode);
          if (!sku) return null;
          return {
            id: `S-${Date.now()}-${idx}`,
            date: row.date,
            weekday: row.weekday,
            weather: row.weather,
            skuCode: sku.skuCode,
            skuName: sku.name,
            qty: row.qty,
            revenue: Math.round(row.qty * sku.price * 100) / 100,
            isOfficialSample: false,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return {
        ...prev,
        lastUpdatedAt: new Date().toISOString(),
        sales: [...prev.sales, ...added],
      };
    });
    setWorkflow(null);
    showToast("新销售流水已写入，引擎已重新聚合日均并更新建议箱数。");
  };

  const draftOrderTotals = useMemo(() => {
    let skuCount = 0;
    let cases = 0;
    let units = 0;
    let cost = 0;
    for (const r of summary.results) {
      const c = customCases[r.skuCode] ?? 0;
      if (c > 0) {
        skuCount += 1;
        cases += c;
        const u = c * r.casePack;
        units += u;
        cost += u * r.cost;
      }
    }
    return {
      skuCount,
      cases,
      units,
      cost: Math.round(cost * 100) / 100,
    };
  }, [summary, customCases]);

  const handleConfirmOrder = () => {
    if (draftOrderTotals.cases <= 0) {
      showToast("当前没有待下单的商品箱数", true);
      return;
    }

    const lines: PurchaseOrderLine[] = [];
    for (const r of summary.results) {
      const cases = Math.max(0, Math.round(customCases[r.skuCode] ?? 0));
      if (cases <= 0) continue;
      const units = cases * r.casePack;
      lines.push({
        skuCode: r.skuCode,
        name: r.name,
        casePack: r.casePack,
        cases,
        units,
        unitCost: r.cost,
        lineCost: Math.round(units * r.cost * 100) / 100,
        reason: workflow?.skuInsights[r.skuCode]?.reason || r.ruleReason,
      });
    }

    const now = new Date();
    const orderId = `PO-${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      "0"
    )}${String(now.getDate()).padStart(2, "0")}-${String(
      state.orders.length + 1
    ).padStart(3, "0")}`;

    const newOrder: PurchaseOrder = {
      orderId,
      createdAt: now.toISOString(),
      scenarioLabel: summary.scenarioLabel,
      horizonDays: summary.horizonDays,
      totalCases: draftOrderTotals.cases,
      totalUnits: draftOrderTotals.units,
      totalCost: draftOrderTotals.cost,
      status: "confirmed",
      lines,
    };

    const unitsBySku = new Map(lines.map((l) => [l.skuCode, l.units]));

    setState((prev) => ({
      ...prev,
      lastUpdatedAt: now.toISOString(),
      orders: [newOrder, ...prev.orders],
      skus: prev.skus.map((sku) => {
        const added = unitsBySku.get(sku.skuCode);
        if (!added) return sku;
        return {
          ...sku,
          inTransitQty: sku.inTransitQty + added,
          etaText: sku.isShortShelfLife
            ? "明日清晨 06:30（刚下单）"
            : "明日上午 10:00（刚下单）",
        };
      }),
    }));

    showToast(
      `订货单 ${orderId} 已确认，${draftOrderTotals.units} 件商品已实时回写至在途库存。`
    );
  };

  const handleExportDraftCsv = () => {
    const rows = [
      [
        "SKU编码",
        "商品名称",
        "ABC分类",
        "最小箱规",
        "下单箱数",
        "下单件数",
        "进货单价",
        "采购小计(元)",
        "补货公式溯源",
      ],
    ];
    for (const r of summary.results) {
      const c = customCases[r.skuCode] ?? 0;
      if (c <= 0) continue;
      const u = c * r.casePack;
      rows.push([
        r.skuCode,
        r.name,
        `${r.abcClass}类`,
        String(r.casePack),
        String(c),
        String(u),
        r.cost.toFixed(2),
        (u * r.cost).toFixed(2),
        r.formulaTrace,
      ]);
    }
    if (rows.length <= 1) {
      showToast("暂无可导出的下单行", true);
      return;
    }
    const csv =
      "\uFEFF" + rows.map((line) => line.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `每日智能补货订货单_${scenario}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredResults = useMemo(() => {
    return summary.results.filter((r) => {
      if (filter === "order") return r.suggestedCases > 0;
      if (filter === "stockout") return r.isStockoutHighRisk;
      if (filter === "blocked") return r.inTransitBlocked;
      if (filter === "expiry") return r.isExpiryOrOverstockRisk;
      if (filter === "A") return r.abcClass === "A";
      return true;
    });
  }, [summary, filter]);

  const navItems: Array<{
    key: TabKey;
    label: string;
    icon: React.ElementType;
    badge?: string;
  }> = [
    {
      key: "workbench",
      label: "补货工作台",
      icon: ClipboardList,
      badge:
        summary.stockoutCriticalCount > 0
          ? `${summary.stockoutCriticalCount} 红警`
          : undefined,
    },
    {
      key: "agents",
      label: "多 Agent 诊断",
      icon: Bot,
      badge: workflow
        ? workflow.mode === "deepseek_live"
          ? "Live"
          : "就绪"
        : undefined,
    },
    {
      key: "analytics",
      label: "动销与流水",
      icon: BarChart3,
    },
    {
      key: "orders",
      label: "已确认订货单",
      icon: History,
      badge: state.orders.length > 0 ? String(state.orders.length) : undefined,
    },
  ];

  // 侧边栏内容（桌面与移动端共用）
  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* 顶部品牌栏 */}
        <div
          className={`flex h-[56px] items-center border-b border-[#e0e0e0] px-4 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-black text-white">
              <Store className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold tracking-[-0.2px] text-[#1d1d1f]">
                  鲜算补货
                </div>
                <div className="truncate text-[11px] text-[#7a7a7a]">
                  M1-03 · D03 脱敏模拟
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              onClick={() => setSidebarCollapsed(true)}
              className="hidden rounded-[8px] p-1.5 text-[#7a7a7a] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f] lg:inline-flex"
              title="收起左侧任务栏"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 折叠态展开按钮 */}
        {collapsed && (
          <div className="hidden justify-center pt-3 lg:flex">
            <button
              onClick={() => setSidebarCollapsed(false)}
              className="rounded-[8px] p-2 text-[#7a7a7a] transition hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
              title="展开左侧任务栏"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 主任务导航 */}
        <div className="px-3 pt-5">
          {!collapsed && (
            <div className="mb-2 px-3 text-[11px] font-semibold tracking-[0.02em] text-[#7a7a7a]">
              核心工作区
            </div>
          )}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center rounded-[11px] px-3 py-2.5 text-[14px] transition active:scale-[0.98] ${
                    collapsed ? "justify-center" : "justify-between"
                  } ${
                    active
                      ? "bg-[#1d1d1f] font-semibold text-white"
                      : "text-[#333333] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-white" : "text-[#7a7a7a]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[#f5f5f7] text-[#0066cc]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 数据与配置工具 */}
        <div className="mt-6 border-t border-[#f0f0f0] px-3 pt-5">
          {!collapsed && (
            <div className="mb-2 px-3 text-[11px] font-semibold tracking-[0.02em] text-[#7a7a7a]">
              数据与配置
            </div>
          )}
          <div className="space-y-1">
            <button
              onClick={() => {
                setImportOpen(true);
                setMobileMenuOpen(false);
              }}
              title={collapsed ? "录入流水 / 导入 CSV" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13px] text-[#333333] transition hover:bg-[#f5f5f7] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <Upload className="h-4 w-4 shrink-0 text-[#7a7a7a]" />
              {!collapsed && <span>录入流水 / CSV</span>}
            </button>
            <button
              onClick={() => {
                handleResetD03();
                setMobileMenuOpen(false);
              }}
              title={collapsed ? "重置 D03 基准数据" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13px] text-[#333333] transition hover:bg-[#f5f5f7] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <RotateCcw className="h-4 w-4 shrink-0 text-[#7a7a7a]" />
              {!collapsed && <span>重置 D03 数据</span>}
            </button>
            <button
              onClick={() => {
                setSettingsOpen(true);
                setMobileMenuOpen(false);
              }}
              title={collapsed ? "大模型 API 配置" : undefined}
              className={`flex w-full items-center gap-2.5 rounded-[11px] px-3 py-2 text-[13px] transition hover:bg-[#f5f5f7] ${
                collapsed ? "justify-center" : ""
              } ${apiKey || hasEnvApiKey ? "text-[#0066cc] font-semibold" : "text-[#333333]"}`}
            >
              <KeyRound className="h-4 w-4 shrink-0" />
              {!collapsed && (
                <span>
                  {apiKey || hasServerApiKey || hasEnvApiKey
                    ? `${llmProtocol === "anthropic" ? "Anthropic" : "OpenAI"} API 已就绪`
                    : "配置 API (OpenAI/Anthropic)"}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 底部主操作与门店状态 */}
      <div className="border-t border-[#e0e0e0] p-3">
        {!collapsed && (
          <div className="mb-3 flex items-center justify-between rounded-[11px] bg-[#f5f5f7] px-3 py-2.5 text-[11px] leading-[1.45] text-[#7a7a7a]">
            <div>
              <div className="font-semibold text-[#1d1d1f]">银豹示范便利店 01</div>
              <div className="mt-0.5">
                {hasServerApiKey ? "服务端共享模型已就绪" : "演示会话 · 受密码保护"}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="退出演示登录"
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] text-[#333333] ring-1 ring-[#e0e0e0] transition hover:text-[#1d1d1f]"
            >
              <LogOut className="h-3 w-3" />
              退出
            </button>
          </div>
        )}
        <button
          onClick={handleRunAgents}
          disabled={runningAgents}
          title={collapsed ? "运行多 Agent 诊断" : undefined}
          className={`apple-btn-primary flex w-full items-center justify-center gap-1.5 py-2.5 text-[13px] disabled:opacity-50 ${
            collapsed ? "px-0" : "px-4"
          }`}
        >
          {runningAgents ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {!collapsed && <span>{runningAgents ? "多 Agent 推理中…" : "运行多 Agent 诊断"}</span>}
        </button>
        {!collapsed && (
          <div className="mt-2.5 text-center">
            <a
              href="https://beian.miit.gov.cn/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-normal tracking-[-0.12px] text-[#7a7a7a] transition hover:text-[#1d1d1f]"
            >
              粤ICP备2026147530号
            </a>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* 极简状态提示 */}
      {toast && (
        <div className="fixed top-4 right-6 z-50 max-w-md">
          <div className="flex items-center gap-2 rounded-full bg-[#1d1d1f] px-5 py-3 text-[13px] text-white">
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                toast.isError ? "text-[#ff6961]" : "text-[#2997ff]"
              }`}
            />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* 桌面端固定左侧任务栏 */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 hidden border-r border-[#e0e0e0] bg-white transition-[width] duration-200 lg:block ${
          sidebarCollapsed ? "w-[72px]" : "w-[252px]"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* 移动端侧边栏抽屉 */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[260px] bg-white">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 rounded-full bg-[#f5f5f7] p-1.5 text-[#1d1d1f]"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* 右侧主画布 */}
      <div
        className={`min-h-screen pb-24 transition-[padding-left] duration-200 ${
          sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[252px]"
        }`}
      >
        {/* 顶部磨砂 Sub-Nav */}
        <header className="apple-frosted sticky top-0 z-30 border-b border-black/[0.08]">
          <div className="mx-auto flex h-[56px] max-w-[1280px] items-center justify-between gap-4 px-6 sm:px-8">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-[8px] p-1.5 text-[#1d1d1f] hover:bg-black/5 lg:hidden"
                aria-label="打开任务栏"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-[19px] leading-[1.2] font-semibold tracking-[-0.2px] text-[#1d1d1f]">
                  {TAB_META[activeTab].title}
                </h1>
                <p className="hidden text-[12px] text-[#7a7a7a] sm:block">
                  {TAB_META[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[12px]">
              <span className="hidden rounded-full bg-white px-3 py-1 text-[#333333] ring-1 ring-[#e0e0e0] sm:inline-block">
                {SCENARIOS[scenario].shortLabel} · 未来 {horizonDays} 天
              </span>
              <span className="rounded-full bg-[#1d1d1f] px-3 py-1 font-semibold text-white tabular-nums">
                {draftOrderTotals.cases} 箱待订
              </span>
            </div>
          </div>
        </header>

        {/* 全幅纯白摘要、当日真实气象对比与情景控制区（仅在「智能补货工作台」显示，避免其他页面重复占位） */}
        {activeTab === "workbench" && (
          <section className="w-full border-b border-[#e0e0e0] bg-white">
          <div className="mx-auto max-w-[1280px] space-y-6 px-6 py-7 sm:px-8">
            {/* 当日真实气象 + AI 预测 vs 银豹公式对比 */}
            <RealWeatherForecastBar
              cityKey={cityKey}
              weather={weather}
              loadingWeather={loadingWeather}
              runningForecast={runningForecast}
              runningAgents={runningAgents}
              comparison={aiComparison}
              orderBasis={orderBasis}
              onChangeCity={(nextCity) => {
                setCityKey(nextCity);
                setAiComparison(null);
                setOrderBasis("formula");
              }}
              onRefreshWeather={() => loadRealWeather(cityKey, false)}
              onRunAiForecast={() => void handleRunAiForecast()}
              onChangeOrderBasis={(basis) => {
                setOrderBasis(basis);
                showToast(
                  basis === "ai"
                    ? "已切换为采纳 AI 真实气象预测箱数下单。"
                    : "已切换为采纳银豹公式参考箱数下单。"
                );
              }}
            />

            {/* 定时触发预测（联动多 Agent）与每日 08:00 晨报自动推送设置 */}
            <AutomationBar
              config={automation}
              runningPipeline={runningForecast || runningAgents}
              pipelineStage={pipelineStage}
              hasWebhook={Boolean(webhookUrl)}
              onChange={(next) => {
                setAutomation(next);
                showToast("定时预测与晨报推送设置已保存。");
              }}
              onRunNowWithPush={() =>
                void handleRunAiForecast({
                  refreshWeatherFirst: true,
                  forceTriggerAgents: true,
                  pushBriefingAfter: true,
                })
              }
            />

            <div className="flex flex-col justify-between gap-4 border-t border-[#f0f0f0] pt-5 lg:flex-row lg:items-center">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] text-[#7a7a7a]">公式参考情景</span>
                {(Object.keys(SCENARIOS) as ScenarioKey[]).map((key) => {
                  const cfg = SCENARIOS[key];
                  const active = scenario === key;
                  return (
                    <button
                      key={key}
                      onClick={() => setScenario(key)}
                      className={`rounded-full px-4 py-1.5 text-[13px] transition active:scale-95 ${
                        active
                          ? "border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]"
                          : "border border-[#e0e0e0] bg-white text-[#333333] hover:border-[#1d1d1f]/40"
                      }`}
                    >
                      {cfg.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[12px] text-[#7a7a7a]">常规品周期</span>
                {[1, 2, 3].map((d) => (
                  <button
                    key={d}
                    onClick={() => setHorizonDays(d)}
                    className={`rounded-full px-3.5 py-1 text-[13px] transition active:scale-95 ${
                      horizonDays === d
                        ? "border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]"
                        : "border border-[#e0e0e0] bg-white text-[#333333] hover:border-[#1d1d1f]/40"
                    }`}
                  >
                    {d} 天
                  </button>
                ))}
              </div>
            </div>

            {/* 4 张 Apple Utility KPI 卡 */}
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("stockout");
                }}
                className="apple-card p-5 text-left transition hover:border-[#1d1d1f]/40 active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#7a7a7a]">3 天内断货高危红警</div>
                <div className="mt-1.5 text-[30px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#1d1d1f] tabular-nums">
                  {summary.stockoutCriticalCount}
                  <span className="ml-1 text-[13px] font-normal text-[#7a7a7a]">SKU</span>
                </div>
                <div className="mt-2 text-[12px] text-[#0066cc]">筛选高危商品 ›</div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("order");
                }}
                className="apple-card p-5 text-left transition hover:border-[#1d1d1f]/40 active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#7a7a7a]">今日建议订货（箱规取整）</div>
                <div className="mt-1.5 text-[30px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#1d1d1f] tabular-nums">
                  {summary.totalCases}
                  <span className="ml-1 text-[13px] font-normal text-[#7a7a7a]">
                    箱 / {summary.totalUnits} 件
                  </span>
                </div>
                <div className="mt-2 text-[12px] text-[#7a7a7a] tabular-nums">
                  成本 ¥{summary.totalOrderCost} · 毛利 ¥{summary.totalEstimatedProfit}
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("blocked");
                }}
                className="apple-card p-5 text-left transition hover:border-[#1d1d1f]/40 active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#7a7a7a]">在途拦截 · 防重复下单</div>
                <div className="mt-1.5 text-[30px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#0066cc] tabular-nums">
                  {summary.inTransitBlockedCount}
                  <span className="ml-1 text-[13px] font-normal text-[#7a7a7a]">项拦截</span>
                </div>
                <div className="mt-2 text-[12px] text-[#333333] tabular-nums">
                  避免重复压仓 ¥{summary.inTransitSavedCost}
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("expiry");
                }}
                className="apple-card p-5 text-left transition hover:border-[#1d1d1f]/40 active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#7a7a7a]">临期 / 积压预警</div>
                <div className="mt-1.5 text-[30px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#1d1d1f] tabular-nums">
                  {summary.expiryRiskCount}
                  <span className="ml-1 text-[13px] font-normal text-[#7a7a7a]">项出清</span>
                </div>
                <div className="mt-2 text-[12px] text-[#0066cc]">查看出清方案 ›</div>
              </button>
            </div>
          </div>
        </section>
        )}

        {/* 深炭黑 DeepSeek 副驾驶区块（工作台视图显示） */}
        {activeTab === "workbench" && (
          <CopilotBar
            state={state}
            scenario={scenario}
            horizonDays={horizonDays}
            activeOverrides={overrides}
            llmProtocol={llmProtocol}
            llmBaseUrl={llmBaseUrl}
            apiKey={apiKey}
            model={model}
            onApplyProposal={(nextOverrides, recScenario) => {
              setOverrides(nextOverrides);
              if (recScenario) setScenario(recScenario);
            }}
            onClearOverrides={() => {
              setOverrides([]);
              showToast("已清除副驾驶调参，恢复标准银豹情景预测。");
            }}
            onNotify={showToast}
          />
        )}

        {/* 主内容区（羊皮纸底 #f5f5f7） */}
        <main className="mx-auto max-w-[1280px] px-6 py-8 sm:px-8">
          {activeTab === "workbench" && (
            <section className="apple-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f0f0] px-6 py-4">
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "all" as FilterKey, label: `全部 (${summary.totalSkus})` },
                    {
                      key: "stockout" as FilterKey,
                      label: `高危断货 (${summary.stockoutCriticalCount})`,
                    },
                    { key: "order" as FilterKey, label: `建议下单 (${summary.orderSkuCount})` },
                    {
                      key: "blocked" as FilterKey,
                      label: `在途拦截 (${summary.inTransitBlockedCount})`,
                    },
                    { key: "expiry" as FilterKey, label: `临期积压 (${summary.expiryRiskCount})` },
                    { key: "A" as FilterKey, label: `A类核心 (${summary.abcCounts.A})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setFilter(f.key)}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] transition active:scale-95 ${
                        filter === f.key
                          ? "bg-[#1d1d1f] font-semibold text-white"
                          : "bg-[#f5f5f7] text-[#333333] hover:bg-[#e8e8ed]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="text-[12px] text-[#7a7a7a]">
                  点击行展开「流水聚合 + 银豹公式」全链路溯源
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b border-[#e0e0e0] bg-[#fafafc] text-[12px] text-[#7a7a7a]">
                    <tr>
                      <th className="px-6 py-3.5 font-semibold">商品 / ABC / 保质期</th>
                      <th className="px-4 py-3.5 text-right font-semibold">在架 / 在途 / 安全</th>
                      <th className="px-4 py-3.5 text-right font-semibold">公式参考 vs AI 预测</th>
                      <th className="px-4 py-3.5 text-right font-semibold">净缺口</th>
                      <th className="px-4 py-3.5 text-center font-semibold">
                        下单箱数 ({orderBasis === "ai" && aiComparison ? "AI优先" : "公式参考"})
                      </th>
                      <th className="px-4 py-3.5 font-semibold">状态与埋点</th>
                      <th className="px-6 py-3.5 text-right font-semibold">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f0f0f0]">
                    {filteredResults.map((r: ReplenishmentResult) => {
                      const isExpanded = expandedSku === r.skuCode;
                      const isEditing = editingSku === r.skuCode;
                      const currentCases = customCases[r.skuCode] ?? r.suggestedCases;
                      const aiInsight = workflow?.skuInsights[r.skuCode];
                      const aiForecast = aiComparison?.bySku[r.skuCode];

                      return (
                        <React.Fragment key={r.skuCode}>
                          <tr className="transition hover:bg-[#fafafc]">
                            <td
                              className="cursor-pointer px-6 py-4"
                              onClick={() =>
                                setExpandedSku(isExpanded ? null : r.skuCode)
                              }
                            >
                              <div className="flex items-start gap-2.5">
                                {isExpanded ? (
                                  <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#7a7a7a]" />
                                ) : (
                                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#7a7a7a]" />
                                )}
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-[#1d1d1f]">
                                      {r.name}
                                    </span>
                                    <span className="rounded-full bg-[#f5f5f7] px-2 py-0.5 text-[11px] font-semibold text-[#1d1d1f]">
                                      {r.abcClass}类
                                    </span>
                                    {r.isShortShelfLife && (
                                      <span className="rounded-full border border-[#1d1d1f]/20 px-2 py-0.5 text-[11px] text-[#333333]">
                                        极短保 {r.shelfLifeDays}天
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-[12px] text-[#7a7a7a]">
                                    {r.skuCode} · {r.category} · 箱规 {r.casePack}件/箱 · 进价 ¥{r.cost}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4 text-right tabular-nums">
                              {isEditing ? (
                                <div className="flex flex-col items-end gap-1.5">
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#7a7a7a]">
                                    在架
                                    <input
                                      type="number"
                                      min={0}
                                      value={editDraft.onHandQty}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({
                                          ...d,
                                          onHandQty: Number(e.target.value),
                                        }))
                                      }
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#1d1d1f]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#7a7a7a]">
                                    在途
                                    <input
                                      type="number"
                                      min={0}
                                      value={editDraft.inTransitQty}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({
                                          ...d,
                                          inTransitQty: Number(e.target.value),
                                        }))
                                      }
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#1d1d1f]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#7a7a7a]">
                                    剩保(天)
                                    <input
                                      type="number"
                                      min={1}
                                      value={editDraft.remainingShelfDays}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({
                                          ...d,
                                          remainingShelfDays: Number(e.target.value),
                                        }))
                                      }
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#1d1d1f]"
                                    />
                                  </label>
                                </div>
                              ) : (
                                <div>
                                  <span className="font-semibold text-[#1d1d1f]">
                                    {r.onHandQty}
                                  </span>
                                  <span className="text-[#d2d2d7]"> / </span>
                                  <span
                                    className={
                                      r.inTransitQty > 0
                                        ? "font-semibold text-[#0066cc]"
                                        : "text-[#7a7a7a]"
                                    }
                                  >
                                    +{r.inTransitQty}
                                  </span>
                                  <span className="text-[#d2d2d7]"> / </span>
                                  <span className="text-[#7a7a7a]">{r.effectiveSafetyStock}</span>
                                  {r.inTransitQty > 0 && (
                                    <div className="text-[11px] text-[#0066cc]">
                                      {r.etaText}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-4 text-right tabular-nums">
                              {aiForecast ? (
                                <div>
                                  <div className="flex items-center justify-end gap-1.5">
                                    <span className="text-[12px] text-[#7a7a7a]">
                                      公式 {aiForecast.formulaCases}箱
                                    </span>
                                    <span className="text-[#d2d2d7]">→</span>
                                    <span className="font-semibold text-[#0066cc]">
                                      AI {aiForecast.aiSuggestedCases}箱
                                    </span>
                                    <span
                                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                                        aiForecast.deltaCases > 0
                                          ? "bg-[#0066cc]/10 text-[#0066cc]"
                                          : aiForecast.deltaCases < 0
                                          ? "bg-[#1d1d1f] text-white"
                                          : "bg-[#f5f5f7] text-[#7a7a7a]"
                                      }`}
                                    >
                                      {aiForecast.deltaCases > 0
                                        ? `+${aiForecast.deltaCases}`
                                        : aiForecast.deltaCases === 0
                                        ? "一致"
                                        : aiForecast.deltaCases}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#7a7a7a]">
                                    日测 {aiForecast.formulaDailyDemand} →{" "}
                                    <strong className="font-semibold text-[#1d1d1f]">
                                      {aiForecast.aiPredictedDailyDemand}
                                    </strong>{" "}
                                    件/天
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div className="font-semibold text-[#1d1d1f]">
                                    公式 {r.suggestedCases}箱 ({r.predictedHorizonDemand}件)
                                  </div>
                                  <div className="text-[11px] text-[#7a7a7a]">
                                    均值 {r.derivedBaseDailyDemand} → 日测{" "}
                                    {r.predictedDailyDemand}
                                  </div>
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-4 text-right tabular-nums">
                              <span
                                className={
                                  r.netGap > 0
                                    ? "font-semibold text-[#0066cc]"
                                    : "text-[#7a7a7a]"
                                }
                              >
                                {r.netGap > 0 ? `+${r.netGap}` : r.netGap}
                              </span>
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex flex-col items-center">
                                <div className="inline-flex items-center rounded-full border border-[#e0e0e0] bg-white">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomCases((prev) => ({
                                        ...prev,
                                        [r.skuCode]: Math.max(0, (prev[r.skuCode] ?? 0) - 1),
                                      }))
                                    }
                                    className="px-3 py-1 text-[#333333] transition active:scale-90"
                                  >
                                    -
                                  </button>
                                  <span
                                    className={`min-w-[2.2rem] text-center font-semibold tabular-nums ${
                                      currentCases > 0 ? "text-[#0066cc]" : "text-[#7a7a7a]"
                                    }`}
                                  >
                                    {currentCases}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomCases((prev) => ({
                                        ...prev,
                                        [r.skuCode]: (prev[r.skuCode] ?? 0) + 1,
                                      }))
                                    }
                                    className="px-3 py-1 text-[#333333] transition active:scale-90"
                                  >
                                    +
                                  </button>
                                </div>
                                <span className="mt-1 text-[11px] text-[#7a7a7a] tabular-nums">
                                  {currentCases > 0
                                    ? `${currentCases * r.casePack}件 · ¥${(
                                        currentCases *
                                        r.casePack *
                                        r.cost
                                      ).toFixed(0)}`
                                    : "无需补货"}
                                </span>
                              </div>
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-1.5">
                                {r.riskBadges.map((badge, i) => (
                                  <span
                                    key={i}
                                    className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] ${
                                      badge.includes("断货")
                                        ? "bg-[#1d1d1f] font-semibold text-white"
                                        : badge.includes("在途拦截")
                                        ? "border border-[#0066cc]/35 bg-[#0066cc]/[0.06] font-semibold text-[#0066cc]"
                                        : badge.includes("副驾驶")
                                        ? "border border-[#0066cc] text-[#0066cc]"
                                        : "bg-[#f5f5f7] text-[#333333]"
                                    }`}
                                  >
                                    {badge}
                                  </span>
                                ))}
                              </div>
                            </td>

                            <td className="px-6 py-4 text-right">
                              {isEditing ? (
                                <div className="inline-flex gap-1.5">
                                  <button
                                    onClick={() => handleSaveInlineEdit(r.skuCode)}
                                    className="apple-btn-primary inline-flex items-center px-3 py-1 text-[12px]"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => setEditingSku(null)}
                                    className="apple-btn-pearl px-2.5 py-1 text-[12px]"
                                  >
                                    取消
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setEditingSku(r.skuCode);
                                    setEditDraft({
                                      onHandQty: r.onHandQty,
                                      inTransitQty: r.inTransitQty,
                                      remainingShelfDays: r.remainingShelfDays,
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 text-[13px] text-[#0066cc] hover:underline"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  改库存
                                </button>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-[#f5f5f7]">
                              <td colSpan={7} className="px-8 py-4">
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                  <div className="rounded-[12px] border border-[#e0e0e0] bg-white p-4">
                                    <div className="text-[12px] font-semibold text-[#7a7a7a]">
                                      流水聚合 + 银豹公式全链路溯源（采自 {r.salesSampleCount} 条有效流水）
                                    </div>
                                    <div className="mt-2 font-mono text-[12px] leading-[1.6] text-[#0066cc]">
                                      {r.formulaTrace}
                                    </div>
                                    <div className="mt-2 text-[12px] text-[#7a7a7a]">
                                      仅在架可售：{r.daysOfSupplyOnHand} 天 ｜ 含在途可售：
                                      {r.daysOfSupplyTotal} 天 ｜ 批次剩余保质期：
                                      {r.remainingShelfDays} 天
                                    </div>
                                  </div>
                                  <div className="rounded-[12px] border border-[#e0e0e0] bg-white p-4">
                                    <div className="flex items-center justify-between text-[12px] font-semibold text-[#7a7a7a]">
                                      <span>
                                        {aiForecast
                                          ? `AI 真实气象预测理由（置信度：${aiForecast.confidence}）`
                                          : aiInsight
                                          ? "DeepSeek Agent 1 补货理由与风控提示"
                                          : "银豹规则引擎补货理由"}
                                      </span>
                                      {(aiForecast || aiInsight) && (
                                        <span className="text-[#0066cc]">AI 推理</span>
                                      )}
                                    </div>
                                    <p className="mt-2 text-[14px] leading-[1.47] text-[#1d1d1f]">
                                      {aiForecast?.reasoning || aiInsight?.reason || r.ruleReason}
                                    </p>
                                    {aiForecast && (
                                      <p className="mt-1.5 text-[12px] text-[#0066cc] tabular-nums">
                                        对比：银豹公式 {aiForecast.formulaDailyDemand}件/天（
                                        {aiForecast.formulaCases}箱） vs AI 预测{" "}
                                        {aiForecast.aiPredictedDailyDemand}件/天（
                                        {aiForecast.aiSuggestedCases}箱）
                                      </p>
                                    )}
                                    {r.appliedOverrideReason && (
                                      <p className="mt-1.5 text-[12px] text-[#0066cc]">
                                        副驾驶调参：{r.appliedOverrideReason}（
                                        {r.appliedOverrideMultiplier}×）
                                      </p>
                                    )}
                                    {aiInsight?.riskTip && (
                                      <p className="mt-1.5 text-[12px] text-[#7a7a7a]">
                                        风控提醒：{aiInsight.riskTip}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {activeTab === "agents" && (
            <AgentsPanel
              workflow={workflow}
              running={runningAgents}
              onRunAgents={handleRunAgents}
              webhookUrl={webhookUrl}
              onNotifyResult={showToast}
            />
          )}

          {activeTab === "analytics" && (
            <AnalyticsView
              state={state}
              summary={summary}
              aiComparison={aiComparison}
            />
          )}

          {activeTab === "orders" && (
            <section className="space-y-4">
              {state.orders.length === 0 ? (
                <div className="apple-card p-16 text-center text-[15px] text-[#7a7a7a]">
                  暂无已确认订货单。请在「补货工作台」核对箱数后点击底部「确认下单并回写在途」。
                </div>
              ) : (
                state.orders.map((order: PurchaseOrder) => (
                  <div key={order.orderId} className="apple-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0f0f0] pb-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <PackageCheck className="h-5 w-5 text-[#0066cc]" />
                          <span className="text-[17px] font-semibold text-[#1d1d1f]">
                            {order.orderId}
                          </span>
                          <span className="rounded-full bg-[#f5f5f7] px-2.5 py-0.5 text-[12px] text-[#0066cc]">
                            已确认 · 已回写在途库存
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] text-[#7a7a7a]">
                          {new Date(order.createdAt).toLocaleString("zh-CN")} · {order.scenarioLabel}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-[17px] font-semibold text-[#1d1d1f]">
                          共 {order.totalCases} 箱 / {order.totalUnits} 件
                        </div>
                        <div className="text-[13px] text-[#7a7a7a]">
                          采购总额 ¥{order.totalCost.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {order.lines.map((line) => (
                        <div
                          key={line.skuCode}
                          className="rounded-[11px] bg-[#f5f5f7] p-3.5 text-[13px]"
                        >
                          <div className="flex justify-between font-semibold text-[#1d1d1f]">
                            <span>{line.name}</span>
                            <span className="text-[#0066cc] tabular-nums">
                              +{line.cases}箱 ({line.units}件)
                            </span>
                          </div>
                          <div className="mt-1 text-[12px] text-[#7a7a7a]">
                            小计 ¥{line.lineCost.toFixed(2)}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </section>
          )}
        </main>
      </div>

      {/* 底部磨砂悬浮下单栏（自动让出左侧任务栏宽度） */}
      {activeTab === "workbench" && (
        <div
          className={`apple-frosted fixed right-0 bottom-0 left-0 z-30 border-t border-black/[0.08] transition-[left] duration-200 ${
            sidebarCollapsed ? "lg:left-[72px]" : "lg:left-[252px]"
          }`}
        >
          <div className="mx-auto flex h-[64px] max-w-[1280px] items-center justify-between gap-4 px-6 sm:px-8">
            <div className="flex flex-wrap items-center gap-4 text-[14px]">
              <div className="tabular-nums">
                <span className="text-[#7a7a7a]">待确认订货：</span>
                <strong className="font-semibold text-[#1d1d1f]">
                  {draftOrderTotals.skuCount} 个 SKU · {draftOrderTotals.cases} 箱（
                  {draftOrderTotals.units} 件）
                </strong>
              </div>
              <div className="hidden h-4 w-px bg-[#e0e0e0] sm:block" />
              <div className="tabular-nums">
                <span className="text-[#7a7a7a]">采购成本：</span>
                <strong className="font-semibold text-[#0066cc]">
                  ¥{draftOrderTotals.cost.toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={handleExportDraftCsv}
                className="apple-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-[14px]"
              >
                <Download className="h-4 w-4" />
                导出 CSV
              </button>
              <button
                onClick={handleConfirmOrder}
                disabled={draftOrderTotals.cases <= 0}
                className="apple-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[14px] disabled:opacity-45"
              >
                <PackageCheck className="h-4 w-4" />
                确认下单并回写在途
              </button>
            </div>
          </div>
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        protocol={llmProtocol}
        baseUrl={llmBaseUrl}
        apiKey={apiKey}
        model={model}
        webhookUrl={webhookUrl}
        hasEnvApiKey={hasEnvApiKey}
        hasServerApiKey={hasServerApiKey}
        maskedServerApiKey={maskedServerApiKey}
        saving={savingSettings}
        onSave={async (cfg) => {
          setSavingSettings(true);
          try {
            const res = await fetch("/api/settings", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(cfg),
            });
            const data = await res.json();
            if (!res.ok) {
              showToast(data.error || "保存服务端配置失败", true);
              return;
            }
            const s = data.settings;
            setLlmProtocol(s?.protocol || cfg.protocol);
            setLlmBaseUrl(s?.baseUrl || cfg.baseUrl);
            setModel(s?.model || cfg.model);
            setWebhookUrl(s?.webhookUrl ?? cfg.webhookUrl);
            setHasServerApiKey(Boolean(s?.hasServerApiKey));
            setMaskedServerApiKey(s?.maskedApiKey || "");
            setHasEnvApiKey(Boolean(s?.hasEnvApiKey));
            // Key 已安全保存至服务端共享，清空前端明文输入态
            setApiKey("");
            try {
              localStorage.setItem("opc_llm_protocol", s?.protocol || cfg.protocol);
              localStorage.setItem("opc_llm_base_url", s?.baseUrl || cfg.baseUrl);
              localStorage.removeItem("opc_llm_key");
              localStorage.setItem("opc_llm_model", s?.model || cfg.model);
              localStorage.setItem("opc_notify_webhook", s?.webhookUrl ?? cfg.webhookUrl);
            } catch {
              // ignore
            }
            showToast(
              `${(s?.protocol || cfg.protocol) === "anthropic" ? "Anthropic 协议" : "OpenAI 兼容协议"} API 配置已同步至服务端，其他访客登录后也可直接使用。`
            );
          } catch {
            showToast("同步配置至服务端失败，请检查网络连接", true);
          } finally {
            setSavingSettings(false);
          }
        }}
      />

      <ImportDataModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        skus={state.skus}
        onImportStockCsv={handleImportStockCsv}
        onAppendSales={handleAppendSales}
      />
    </div>
  );
}
