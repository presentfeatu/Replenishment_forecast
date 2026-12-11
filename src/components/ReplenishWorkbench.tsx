"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createD03InitialState, SCENARIOS } from "@/data/d03Seed";
import { LlmProtocol } from "@/lib/llmClient";
import {
  detectPresetAndMapping,
  parseWorkbookBuffer,
  transformCatalogStockRows,
  transformSalesRows,
} from "@/lib/excelAdapters";
import {
  buildPurchaseOrderWorkbook,
  type PoExportFormat,
} from "@/lib/poExporter";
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
  WarehouseMeta,
} from "@/types/inventory";
import { AnalyticsView } from "@/components/AnalyticsView";
import { AgentsPanel } from "@/components/AgentsPanel";
import {
  AutomationBar,
  AutomationConfig,
  DEFAULT_AUTOMATION_CONFIG,
} from "@/components/AutomationBar";
import { CopilotBar } from "@/components/CopilotBar";
import { DarkSelect } from "@/components/DarkSelect";
import {
  ImportDataModal,
  SettingsModal,
  type ImportedWarehousePayload,
} from "@/components/Modals";
import { RealWeatherForecastBar } from "@/components/RealWeatherForecastBar";
import {
  BarChart3,
  BellRing,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type TabKey = "workbench" | "agents" | "analytics" | "orders" | "import";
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
    title: "AI 智能店助",
    subtitle: "3 位数字员工值班 · 断货巡检 · 临期促销 · 群晨报播报",
  },
  analytics: {
    title: "动销图表与流水台账",
    subtitle: "ABC 动销分级 · 历史流水与报损明细",
  },
  orders: {
    title: "已确认订货单",
    subtitle: "采购记录审计 · 已实时回写在途库存",
  },
  import: {
    title: "导入 Excel / 流水",
    subtitle: "自有数据上传权限申请 · 主流平台一键示例体验",
  },
};

const createEmptyInitialState = (): StoreState => ({
  storeName: "默认主仓",
  dataNotice: "上传牵牛花 / 银豹 / 美团闪购 Excel 表格即可开始智能补货。",
  skus: [],
  sales: [],
  wastes: [],
  orders: [],
  lastUpdatedAt: new Date().toISOString(),
});

export function ReplenishWorkbench() {
  const router = useRouter();
  const [state, setState] = useState<StoreState>(() => createEmptyInitialState());
  const [sessionLoaded, setSessionLoaded] = useState<boolean>(false);
  const [scenario, setScenario] = useState<ScenarioKey>("normal_weekday");
  const [scenarioMode, setScenarioMode] = useState<"auto" | "manual">("auto");
  const scenarioModeRef = useRef<"auto" | "manual">("auto");
  useEffect(() => {
    scenarioModeRef.current = scenarioMode;
  }, [scenarioMode]);
  const [horizonDays, setHorizonDays] = useState<number>(1);
  const [overrides, setOverrides] = useState<CopilotOverride[]>([]);
  const [hydrated, setHydrated] = useState<boolean>(false);
  const [automationOpen, setAutomationOpen] = useState<boolean>(false);
  const [showAdvancedControls, setShowAdvancedControls] = useState<boolean>(false);

  const [workflow, setWorkflow] = useState<MultiAgentWorkflowResult | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("workbench");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const PAGE_SIZE = 50;
  const [poFormat, setPoFormat] = useState<PoExportFormat>("qianniuhua");
  const [expandedSku, setExpandedSku] = useState<string | null>("SKU-1001");

  // 多租户与多仓状态
  const [sessionRole, setSessionRole] = useState<"admin" | "tenant" | "demo">("demo");
  const [allowUpload, setAllowUpload] = useState<boolean>(false);
  const [uploadRequested, setUploadRequested] = useState<boolean>(false);
  const [requestingUpload, setRequestingUpload] = useState<boolean>(false);
  const [aiQuota, setAiQuota] = useState<{
    unlimited: boolean;
    forecast: { used: number; limit: number; remaining: number };
    agents: { used: number; limit: number; remaining: number };
    copilot: { used: number; limit: number; remaining: number };
  } | null>(null);
  const canUpload = sessionRole === "admin" || allowUpload;
  const [companyName, setCompanyName] = useState<string>("公共演示环境 (D03)");
  const [editingCompanyName, setEditingCompanyName] = useState<boolean>(false);
  const [companyNameDraft, setCompanyNameDraft] = useState<string>("");
  const [warehouses, setWarehouses] = useState<WarehouseMeta[]>([]);
  const [activeWarehouseId, setActiveWarehouseId] = useState<string>("");
  const [switchingWarehouse, setSwitchingWarehouse] = useState<boolean>(false);
  const [deleteTargetWh, setDeleteTargetWh] = useState<WarehouseMeta | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState<string>("");
  const [createWhOpen, setCreateWhOpen] = useState<boolean>(false);
  const [createWhName, setCreateWhName] = useState<string>("");
  const [creatingWh, setCreatingWh] = useState<boolean>(false);
  const [loadingSamplePreset, setLoadingSamplePreset] = useState<string | null>(null);
  const skipNextServerSaveRef = useRef<boolean>(true);
  const tenantIdRef = useRef<string>("default");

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
  const [geoCoords, setGeoCoords] = useState<{
    lat: number;
    lon: number;
    label?: string;
  } | null>(null);
  const [locatingWeather, setLocatingWeather] = useState<boolean>(false);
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

    // 拉取当前登录会话、租户多仓及服务端配置
    Promise.all([
      fetch("/api/auth/session", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(async ([sess, settingsData]) => {
        const s = settingsData?.settings;
        if (s) {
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
            if (s.hasServerApiKey) setApiKey("");
          }
        }

        if (sess?.authenticated) {
          const role = sess.role as "admin" | "tenant" | "demo";
          const tid = sess.tenantId || role;
          tenantIdRef.current = tid;
          setSessionRole(role);
          setAllowUpload(role === "admin" || Boolean(sess.allowUpload));
          setUploadRequested(Boolean(sess.uploadRequested));
          if (sess.aiQuota) setAiQuota(sess.aiQuota);
          if (sess.companyName) setCompanyName(sess.companyName);

          if (role === "demo") {
            // 仅演示口令加载本地缓存或 D03 演示数据，普通注册用户不预置演示数据
            try {
              const rawSession = localStorage.getItem(SESSION_STORAGE_KEY);
              if (rawSession) {
                const parsed = JSON.parse(rawSession) as PersistedSession;
                if (parsed?.state?.skus?.length > 0 && Array.isArray(parsed.state.sales)) {
                  setState(parsed.state);
                  if (parsed.scenario) setScenario(parsed.scenario);
                  if (parsed.horizonDays) setHorizonDays(parsed.horizonDays);
                  if (Array.isArray(parsed.overrides)) setOverrides(parsed.overrides);
                } else {
                  setState(createD03InitialState());
                }
              } else {
                setState(createD03InitialState());
              }
              const rawAiCache = localStorage.getItem(`opc_ai_cache_${tid}_demo`);
              if (rawAiCache) {
                const cached = JSON.parse(rawAiCache) as {
                  workflow?: MultiAgentWorkflowResult | null;
                  aiComparison?: AiForecastComparisonResult | null;
                };
                if (cached.workflow) setWorkflow(cached.workflow);
                if (cached.aiComparison) {
                  setAiComparison(cached.aiComparison);
                  setOrderBasis("ai");
                }
              }
            } catch {
              setState(createD03InitialState());
            }
          } else {
            const [whRes, tSetRes] = await Promise.all([
              fetch("/api/tenant/warehouses", { cache: "no-store" }),
              fetch("/api/tenant/settings", { cache: "no-store" }),
            ]);
            const whData = whRes.ok ? await whRes.json() : null;
            const tSetData = tSetRes.ok ? await tSetRes.json() : null;
            if (tSetData && typeof tSetData.webhookUrl === "string" && tSetData.webhookUrl) {
              setWebhookUrl(tSetData.webhookUrl);
            }
            if (whData?.meta?.warehouses?.length > 0) {
              const whList = whData.meta.warehouses as WarehouseMeta[];
              setWarehouses(whList);
              let savedWhId: string | null = null;
              try {
                savedWhId = localStorage.getItem(`opc_active_warehouse_${tid}`);
              } catch {
                // ignore
              }
              const targetWh =
                whList.find((w) => w.id === savedWhId) ||
                whList.find((w) => w.skuCount > 0) ||
                whList[0];
              const targetId = targetWh.id;
              setActiveWarehouseId(targetId);
              try {
                localStorage.setItem(`opc_active_warehouse_${tid}`, targetId);
              } catch {
                // ignore
              }
              const stRes = await fetch(`/api/tenant/warehouses/${targetId}`, {
                cache: "no-store",
              });
              if (stRes.ok) {
                const stData = await stRes.json();
                if (stData?.state) {
                  skipNextServerSaveRef.current = true;
                  setState(stData.state);
                }
              }
              try {
                const rawAiCache = localStorage.getItem(`opc_ai_cache_${tid}_${targetId}`);
                if (rawAiCache) {
                  const cached = JSON.parse(rawAiCache) as {
                    workflow?: MultiAgentWorkflowResult | null;
                    aiComparison?: AiForecastComparisonResult | null;
                  };
                  if (cached.workflow) setWorkflow(cached.workflow);
                  if (cached.aiComparison) {
                    setAiComparison(cached.aiComparison);
                    setOrderBasis("ai");
                  }
                }
              } catch {
                // ignore
              }
            }
          }
        }
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        setSessionLoaded(true);
      });
  }, []);

  // 持久化当前选中仓库与该仓库最近一次 AI 巡检/预测结果，防止刷新丢失
  useEffect(() => {
    if (!sessionLoaded) return;
    const tid = tenantIdRef.current;
    if (sessionRole !== "demo" && activeWarehouseId) {
      try {
        localStorage.setItem(`opc_active_warehouse_${tid}`, activeWarehouseId);
      } catch {
        // ignore
      }
    }
    const cacheWhId = sessionRole === "demo" ? "demo" : activeWarehouseId;
    if (!cacheWhId) return;
    if (workflow || aiComparison) {
      try {
        localStorage.setItem(
          `opc_ai_cache_${tid}_${cacheWhId}`,
          JSON.stringify({ workflow, aiComparison })
        );
      } catch {
        // ignore
      }
    }
  }, [sessionLoaded, sessionRole, activeWarehouseId, workflow, aiComparison]);

  // 演示模式走 localStorage；真实租户/管理员走服务端多仓防抖持久化
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(AUTOMATION_STORAGE_KEY, JSON.stringify(automation));
    } catch {
      // ignore
    }

    if (sessionRole === "demo") {
      try {
        const payload: PersistedSession = { state, scenario, horizonDays, overrides };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // ignore
      }
      return;
    }

    if (!activeWarehouseId) return;
    if (skipNextServerSaveRef.current) {
      skipNextServerSaveRef.current = false;
      return;
    }

    const timer = setTimeout(() => {
      fetch(`/api/tenant/warehouses/${activeWarehouseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.meta?.warehouses) {
            setWarehouses(data.meta.warehouses);
          }
        })
        .catch(() => {
          // ignore
        });
    }, 500);
    return () => clearTimeout(timer);
  }, [state, scenario, horizonDays, overrides, automation, hydrated, sessionRole, activeWarehouseId]);

  const summary = useMemo(
    () => runReplenishmentEngine(state, { scenario, horizonDays, overrides }),
    [state, scenario, horizonDays, overrides]
  );

  // 拉取当日真实天气数据（支持预设城市或浏览器真实经纬度）
  const loadRealWeather = useCallback(
    async (
      targetCity: string,
      syncScenario = false,
      coords?: { lat: number; lon: number; label?: string } | null
    ) => {
      setLoadingWeather(true);
      try {
        const url =
          targetCity === "geo" && coords
            ? `/api/weather?lat=${encodeURIComponent(String(coords.lat))}&lon=${encodeURIComponent(
                String(coords.lon)
              )}${coords.label ? `&label=${encodeURIComponent(coords.label)}` : ""}`
            : `/api/weather?city=${encodeURIComponent(targetCity)}`;
        const res = await fetch(url, { cache: "no-store" });
        const data = await res.json();
        if (data?.weather) {
          setWeather(data.weather);
          if (
            syncScenario &&
            data.weather.mappedScenario &&
            scenarioModeRef.current === "auto"
          ) {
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

  const handleLocateWeather = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      showToast("当前浏览器不支持地理定位，请手动选择城市", true);
      return;
    }
    setLocatingWeather(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextCoords = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        setGeoCoords(nextCoords);
        setCityKey("geo");
        setAiComparison(null);
        setOrderBasis("formula");
        try {
          localStorage.setItem("opc_geo_coords", JSON.stringify(nextCoords));
        } catch {
          // ignore
        }
        await loadRealWeather("geo", true, nextCoords);
        setLocatingWeather(false);
        showToast("已按当前真实定位刷新当地实时气象。");
      },
      (err) => {
        setLocatingWeather(false);
        if (err.code === err.PERMISSION_DENIED) {
          showToast("您拒绝了浏览器定位权限，请在地址栏允许定位或手动选择城市", true);
        } else {
          showToast("获取实时定位超时或失败，请检查系统定位设置", true);
        }
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }, [loadRealWeather, showToast]);

  useEffect(() => {
    try {
      const savedGeo = localStorage.getItem("opc_geo_coords");
      if (savedGeo) {
        const parsed = JSON.parse(savedGeo) as { lat: number; lon: number };
        if (Number.isFinite(parsed?.lat) && Number.isFinite(parsed?.lon)) {
          setGeoCoords(parsed);
          setCityKey("geo");
          void loadRealWeather("geo", true, parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    void loadRealWeather("haikou", true);
  }, [loadRealWeather]);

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
      options?: {
        switchToAgentsTab?: boolean;
        silentToast?: boolean;
        skipAutoPush?: boolean;
      }
    ): Promise<MultiAgentWorkflowResult | null> => {
      setRunningAgents(true);
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey) headers["x-llm-key"] = apiKey;

        const res = await fetch("/api/agents/run", {
          method: "POST",
          headers,
          body: JSON.stringify({
            warehouseId: sessionRole !== "demo" ? activeWarehouseId : undefined,
            state: sessionRole !== "demo" && state.skus.length > 50 ? undefined : state,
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
        if (data.quota) setAiQuota(data.quota);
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

        let autoPushNote = "";
        if (
          !options?.skipAutoPush &&
          webhookUrl.trim() &&
          data.workflow?.wecomBriefing?.markdown
        ) {
          try {
            const pushRes = await fetch("/api/notify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                webhookUrl: webhookUrl.trim(),
                title: data.workflow.wecomBriefing.title,
                markdown: data.workflow.wecomBriefing.markdown,
              }),
            });
            const pushData = await pushRes.json().catch(() => ({}));
            if (pushRes.ok) {
              setAutomation((prev) => ({
                ...prev,
                lastBriefingRunAt: new Date().toISOString(),
              }));
              autoPushNote = "，并已自动推送至飞书/企微群。";
            } else {
              autoPushNote = `（自动推送群消息失败：${pushData.error || "请检查 Webhook"}）`;
            }
          } catch {
            autoPushNote = "（自动推送群消息网络异常）";
          }
        }

        if (!options?.silentToast) {
          showToast(
            data.workflow.mode === "deepseek_live"
              ? `已完成 AI 智能店助巡检${autoPushNote || "。"}`
              : `已完成本地策略巡检${autoPushNote || "。"}`
          );
        } else if (autoPushNote) {
          showToast(`AI 智能店助巡检完成${autoPushNote}`);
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
      webhookUrl,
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
            warehouseId: sessionRole !== "demo" ? activeWarehouseId : undefined,
            state: sessionRole !== "demo" && state.skus.length > 50 ? undefined : state,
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
        if (data.quota) setAiQuota(data.quota);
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
            skipAutoPush: Boolean(opts?.pushBriefingAfter),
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

      // 按用户设定的最多 3 个固定时间点触发（每个时间点每天仅执行一次）
      const slots = (automation.scheduledTimes || ["08:00"]).slice(0, 3);
      const slotKey = `${todayKey}@${hhmm}`;
      const alreadyRan = (automation.executedSlotsToday || []).includes(slotKey);

      if (
        (automation.autoForecastEnabled || automation.dailyBriefingEnabled) &&
        slots.includes(hhmm) &&
        !alreadyRan
      ) {
        setAutomation((prev) => ({
          ...prev,
          executedSlotsToday: [
            ...(prev.executedSlotsToday || []).filter((k) => k.startsWith(todayKey)),
            slotKey,
          ],
        }));
        void handleRunAiForecast({
          refreshWeatherFirst: true,
          forceTriggerAgents:
            automation.dailyBriefingEnabled || automation.autoTriggerAgents,
          pushBriefingAfter: automation.dailyBriefingEnabled,
        });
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
    setScenarioMode("auto");
    setScenario(weather?.mappedScenario || "normal_weekday");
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
    let profit = 0;
    for (const r of summary.results) {
      const c = customCases[r.skuCode] ?? 0;
      if (c > 0) {
        skuCount += 1;
        cases += c;
        const u = c * r.casePack;
        units += u;
        cost += u * r.cost;
        profit += u * (r.price - r.cost);
      }
    }
    return {
      skuCount,
      cases,
      units,
      cost: Math.round(cost * 100) / 100,
      profit: Math.round(profit * 100) / 100,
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

  const handleSaveCompanyName = async () => {
    const trimmed = companyNameDraft.trim().slice(0, 40);
    if (!trimmed) {
      setEditingCompanyName(false);
      return;
    }
    setCompanyName(trimmed);
    setEditingCompanyName(false);
    try {
      if (sessionRole !== "demo") {
        await fetch("/api/tenant/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ companyName: trimmed }),
        });
      }
      localStorage.setItem("opc_company_name", trimmed);
      showToast(`已更新品牌名称为「${trimmed}」`);
    } catch {
      showToast("名称已更新（本地生效）");
    }
  };

  const handleSwitchWarehouse = async (whId: string) => {
    if (!whId || whId === activeWarehouseId || sessionRole === "demo") return;
    setSwitchingWarehouse(true);
    try {
      const res = await fetch(`/api/tenant/warehouses/${whId}`, { cache: "no-store" });
      if (!res.ok) {
        showToast("切换仓库失败", true);
        return;
      }
      const data = await res.json();
      if (data?.state) {
        skipNextServerSaveRef.current = true;
        setActiveWarehouseId(whId);
        setState(data.state);
        try {
          localStorage.setItem(`opc_active_warehouse_${tenantIdRef.current}`, whId);
          const rawAiCache = localStorage.getItem(
            `opc_ai_cache_${tenantIdRef.current}_${whId}`
          );
          if (rawAiCache) {
            const cached = JSON.parse(rawAiCache) as {
              workflow?: MultiAgentWorkflowResult | null;
              aiComparison?: AiForecastComparisonResult | null;
            };
            setWorkflow(cached.workflow || null);
            setAiComparison(cached.aiComparison || null);
            setOrderBasis(cached.aiComparison ? "ai" : "formula");
          } else {
            setWorkflow(null);
            setAiComparison(null);
            setOrderBasis("formula");
          }
        } catch {
          setWorkflow(null);
          setAiComparison(null);
        }
        setPage(1);
        showToast(`已切换至「${data.state.storeName}」`);
      }
    } finally {
      setSwitchingWarehouse(false);
    }
  };

  const handleCreateWarehouse = () => {
    if (sessionRole === "demo") {
      showToast("请使用专属访问密钥登录后管理多仓", true);
      return;
    }
    if (warehouses.length >= 30) {
      showToast("已达到单账号 30 仓上限", true);
      return;
    }
    setCreateWhName(`分仓 ${warehouses.length + 1}`);
    setCreateWhOpen(true);
  };

  const handleConfirmCreateWarehouse = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = createWhName.trim();
    if (!trimmed || creatingWh) return;
    setCreatingWh(true);
    try {
      const res = await fetch("/api/tenant/warehouses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, cityKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "新建仓库失败", true);
        return;
      }
      setCreateWhOpen(false);
      setCreateWhName("");
      if (data.meta?.warehouses) setWarehouses(data.meta.warehouses);
      if (data.warehouse?.id) {
        await handleSwitchWarehouse(data.warehouse.id);
      }
    } catch {
      showToast("新建仓库请求异常", true);
    } finally {
      setCreatingWh(false);
    }
  };

  const handleDeleteWarehouse = () => {
    if (sessionRole === "demo" || !activeWarehouseId) return;
    const currentWh = warehouses.find((w) => w.id === activeWarehouseId);
    if (!currentWh) return;
    setDeleteConfirmInput("");
    setDeleteTargetWh(currentWh);
  };

  const handleConfirmDeleteWarehouse = async () => {
    if (!deleteTargetWh) return;
    if (deleteConfirmInput.trim() !== deleteTargetWh.name.trim()) {
      showToast("输入的仓库名称不匹配，请核对后再删除", true);
      return;
    }

    const target = deleteTargetWh;
    setSwitchingWarehouse(true);
    try {
      const res = await fetch(`/api/tenant/warehouses/${target.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "删除仓库失败", true);
        return;
      }
      setDeleteTargetWh(null);
      setDeleteConfirmInput("");
      const nextList: WarehouseMeta[] = data.meta?.warehouses || [];
      setWarehouses(nextList);
      if (nextList.length > 0) {
        const nextId = nextList[0].id;
        const stRes = await fetch(`/api/tenant/warehouses/${nextId}`, {
          cache: "no-store",
        });
        if (stRes.ok) {
          const stData = await stRes.json();
          if (stData?.state) {
            skipNextServerSaveRef.current = true;
            setActiveWarehouseId(nextId);
            setState(stData.state);
            setWorkflow(null);
            setAiComparison(null);
            setPage(1);
          }
        }
      }
      showToast(`已永久删除仓库「${target.name}」`);
    } catch {
      showToast("删除仓库请求异常", true);
    } finally {
      setSwitchingWarehouse(false);
    }
  };

  const handleOpenImportModal = () => {
    if (!canUpload) {
      setActiveTab("import");
      return;
    }
    setImportOpen(true);
  };

  const handleRequestUploadAccess = async () => {
    if (requestingUpload || uploadRequested) return;
    setRequestingUpload(true);
    try {
      const res = await fetch("/api/tenant/upload-request", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "提交申请失败", true);
        return;
      }
      setUploadRequested(true);
      showToast("已向管理员提交自有上传权限申请，审核开放后刷新页面即可使用");
    } catch {
      showToast("网络异常，申请提交失败", true);
    } finally {
      setRequestingUpload(false);
    }
  };

  const handleImportExcelBatches = async (payload: ImportedWarehousePayload) => {
    if (sessionRole !== "demo" && activeWarehouseId) {
      const res = await fetch(`/api/tenant/warehouses/${activeWarehouseId}/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: payload.mode,
          warehouseBatches: payload.warehouseBatches,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "服务端导入合并失败");
      }
      if (data.meta?.warehouses) setWarehouses(data.meta.warehouses);
      if (data.activeWarehouseId) setActiveWarehouseId(data.activeWarehouseId);
      if (data.state) {
        skipNextServerSaveRef.current = true;
        setState(data.state);
      }
      setWorkflow(null);
      setAiComparison(null);
      setPage(1);
      setActiveTab("workbench");
      const r = data.report;
      showToast(
        `导入完成：新增 ${r.skusAdded} SKU、更新 ${r.skusUpdated} SKU、合并 ${r.salesMerged} 条流水${
          r.salesUnmatched > 0 ? `（${r.salesUnmatched} 条未匹配条码已跳过）` : ""
        }${payload.summaryText ? ` · ${payload.summaryText}` : ""}`
      );
      return;
    }

    // 演示账号本地合并体验
    const firstBatch = payload.warehouseBatches[0];
    if (!firstBatch) return;
    setState((prev) => {
      const nextSkus =
        payload.mode === "replace" && firstBatch.skus?.length
          ? [...firstBatch.skus]
          : [...prev.skus];
      if (payload.mode === "upsert" && firstBatch.skus?.length) {
        const idxMap = new Map(nextSkus.map((s, i) => [s.skuCode.toUpperCase(), i]));
        for (const incoming of firstBatch.skus) {
          const hit = idxMap.get(incoming.skuCode.toUpperCase());
          if (hit !== undefined) nextSkus[hit] = { ...nextSkus[hit], ...incoming };
          else {
            idxMap.set(incoming.skuCode.toUpperCase(), nextSkus.length);
            nextSkus.push(incoming);
          }
        }
      }
      const nextSales = [...prev.sales, ...(firstBatch.sales || [])];
      return {
        ...prev,
        storeName: firstBatch.warehouseName || prev.storeName,
        skus: nextSkus,
        sales: nextSales,
        lastUpdatedAt: new Date().toISOString(),
      };
    });
    setWorkflow(null);
    setAiComparison(null);
    setPage(1);
    showToast(
      `演示会话已载入 Excel 数据${payload.summaryText ? ` · ${payload.summaryText}` : ""}`
    );
  };

  const handleQuickLoadSample = async (
    preset: "qianniuhua" | "pospal" | "meituan_shangou"
  ) => {
    if (loadingSamplePreset) return;
    setLoadingSamplePreset(preset);
    try {
      const res = await fetch(`/api/samples/${preset}`, { cache: "no-store" });
      if (!res.ok) throw new Error("获取示例数据包失败");
      const buf = await res.arrayBuffer();
      const wb = parseWorkbookBuffer(buf);
      const batchMap = new Map<
        string,
        {
          warehouseName?: string;
          skus?: import("@/types/inventory").SkuItem[];
          sales?: import("@/types/inventory").SalesRecord[];
        }
      >();
      const ensure = (wh: string) => {
        const key = wh.trim();
        let b = batchMap.get(key);
        if (!b) {
          b = { warehouseName: key || undefined };
          batchMap.set(key, b);
        }
        return b;
      };
      const notes: string[] = [];
      for (const sheetName of wb.sheetNames) {
        const sheet = wb.sheets[sheetName];
        if (!sheet || sheet.rows.length === 0) continue;
        const det = detectPresetAndMapping(sheet.headers, preset);
        if (det.dataKind === "catalog_stock") {
          const r = transformCatalogStockRows(sheet.rows, det.mapping);
          for (const [wh, list] of Object.entries(r.byWarehouse)) {
            const b = ensure(wh);
            b.skus = [...(b.skus || []), ...list];
          }
        } else {
          const r = transformSalesRows(sheet.rows, det.mapping);
          for (const [wh, list] of Object.entries(r.byWarehouse)) {
            const b = ensure(wh);
            b.sales = [...(b.sales || []), ...list];
          }
          if (r.filteredRefundRows > 0) {
            notes.push(`自动剔除 ${r.filteredRefundRows} 条退款单`);
          }
        }
      }
      await handleImportExcelBatches({
        mode: "upsert",
        warehouseBatches: Array.from(batchMap.values()),
        summaryText: notes.join(" · "),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "一键载入示例失败", true);
    } finally {
      setLoadingSamplePreset(null);
    }
  };

  const handleExportDraftXlsx = (format: PoExportFormat = poFormat) => {
    const lines = summary.results
      .map((r) => {
        const c = customCases[r.skuCode] ?? r.suggestedCases;
        if (c <= 0) return null;
        return {
          skuCode: r.skuCode,
          barcode: r.barcode,
          name: r.name,
          casePack: r.casePack,
          cases: c,
          units: c * r.casePack,
          unitCost: r.cost,
          reason: r.ruleReason || r.formulaTrace,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (lines.length === 0) {
      showToast("暂无可导出的下单行", true);
      return;
    }

    const dateStr = new Date().toISOString().slice(0, 10);
    const buf = buildPurchaseOrderWorkbook(lines, format, {
      warehouseName: state.storeName,
      date: dateStr,
    });
    const blob = new Blob([buf.buffer as ArrayBuffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const labelMap: Record<PoExportFormat, string> = {
      qianniuhua: "牵牛花采购单",
      pospal: "银豹采购单",
      supplier: "供应商发单清单",
    };
    a.href = url;
    a.download = `${labelMap[format]}_${state.storeName}_${dateStr}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${labelMap[format]}（${lines.length} 个 SKU）`);
  };

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summary.results.filter((r) => {
      if (filter === "order" && r.suggestedCases <= 0) return false;
      if (filter === "stockout" && !r.isStockoutHighRisk) return false;
      if (filter === "blocked" && !r.inTransitBlocked) return false;
      if (filter === "expiry" && !r.isExpiryOrOverstockRisk) return false;
      if (filter === "A" && r.abcClass !== "A") return false;
      if (q) {
        const hit =
          r.skuCode.toLowerCase().includes(q) ||
          (r.barcode && r.barcode.toLowerCase().includes(q)) ||
          r.name.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [summary, filter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedResults = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredResults.slice(start, start + PAGE_SIZE);
  }, [filteredResults, safePage]);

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
      label: "AI 智能店助",
      icon: Bot,
      badge: workflow
        ? workflow.mode === "deepseek_live"
          ? "已巡检"
          : "就绪"
        : "3 员工",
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
          className={`flex min-h-[56px] items-center gap-2 border-b border-[#29292e] px-4 py-2 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="grid h-5 w-5 shrink-0 grid-cols-2 gap-[2.5px] p-[1px]">
              <span className="rounded-[1px] bg-[#ececee]" />
              <span className="rounded-[1px] bg-[#ceff00]" />
              <span className="rounded-[1px] bg-[#4d4d55]" />
              <span className="rounded-[1px] bg-[#ececee]" />
            </span>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate font-mono text-[15px] font-bold tracking-tight text-[#ececee]">
                  Fresh<span className="text-[#ceff00]">Cast</span>
                </div>
                {editingCompanyName ? (
                  <div className="mt-1 flex min-w-0 items-center gap-1">
                    <input
                      type="text"
                      autoFocus
                      maxLength={40}
                      value={companyNameDraft}
                      onChange={(e) => setCompanyNameDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleSaveCompanyName();
                        if (e.key === "Escape") setEditingCompanyName(false);
                      }}
                      className="gd-input h-6 min-w-0 flex-1 px-2 text-[11px] focus-visible:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveCompanyName()}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#ceff00] text-[#161618]"
                      title="保存名称"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyNameDraft(companyName);
                      setEditingCompanyName(true);
                    }}
                    title="点击修改品牌 / 门店名称"
                    className="group flex max-w-full items-center gap-1 text-left text-[11px] text-[#82828b] transition hover:text-[#ececee]"
                  >
                    <span className="truncate">{companyName}</span>
                    <Edit3 className="h-2.5 w-2.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
                  </button>
                )}
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              onClick={() => setSidebarCollapsed(true)}
              className="hidden rounded-[8px] p-1.5 text-[#82828b] transition hover:bg-[#161618] hover:text-[#ececee] lg:inline-flex"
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
              className="rounded-[8px] p-2 text-[#82828b] transition hover:bg-[#161618] hover:text-[#ececee]"
              title="展开左侧任务栏"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* 多仓切换器（真实租户/管理员可用） */}
        {!collapsed && sessionRole !== "demo" && warehouses.length > 0 && (
          <div className="border-b border-[#29292e] px-3 py-3">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#82828b]">
                WAREHOUSE ({warehouses.length}/30)
              </span>
              <div className="flex items-center gap-2">
                {warehouses.length >= 1 && (
                  <button
                    type="button"
                    disabled={switchingWarehouse}
                    onClick={handleDeleteWarehouse}
                    title="删除当前选中的仓库"
                    className="inline-flex items-center gap-0.5 text-[11px] text-[#82828b] transition hover:text-[#ef4444] disabled:opacity-40"
                  >
                    <Trash2 className="h-3 w-3" />
                    删除
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCreateWarehouse}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#ceff00] hover:underline"
                >
                  <Plus className="h-3 w-3" />
                  新建仓
                </button>
              </div>
            </div>
            <DarkSelect
              value={activeWarehouseId}
              disabled={switchingWarehouse}
              onChange={(val) => handleSwitchWarehouse(val)}
              options={warehouses.map((w) => ({
                value: w.id,
                label: w.name,
                badge: `${w.skuCount} SKU`,
              }))}
            />
          </div>
        )}

        {/* 主任务导航 */}
        <div className="px-3 pt-5">
          {!collapsed && (
            <div className="mb-2 px-3 text-[11px] font-semibold tracking-[0.02em] text-[#82828b]">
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
                  className={`flex w-full items-center rounded-[8px] px-3 py-2 text-[13px] transition active:scale-[0.98] ${
                    collapsed ? "justify-center" : "justify-between"
                  } ${
                    active
                      ? "bg-[#ceff00] font-semibold text-[#161618]"
                      : "text-[#a0a0a8] hover:bg-[#232327] hover:text-[#ececee]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[#161618]" : "text-[#82828b]"
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        active
                          ? "bg-[#161618]/15 text-[#161618]"
                          : "bg-[#232327] text-[#ceff00]"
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
        <div className="mt-6 border-t border-[#29292e] px-3 pt-5">
          {!collapsed && (
            <div className="mb-2 px-3 text-[11px] font-semibold tracking-[0.02em] text-[#82828b]">
              数据与配置
            </div>
          )}
          <div className="space-y-1">
            <button
              onClick={() => {
                handleOpenImportModal();
                setMobileMenuOpen(false);
              }}
              title={
                collapsed
                  ? canUpload
                    ? "导入 Excel / 录入流水"
                    : "自有表格上传（需联系管理员开放）"
                  : undefined
              }
              className={`flex w-full items-center gap-2.5 rounded-[8px] border px-3 py-2 text-[13px] font-medium transition ${
                activeTab === "import"
                  ? "border-[#ceff00] bg-[#ceff00] font-semibold text-[#161618]"
                  : canUpload
                  ? "border-[#ceff00]/35 bg-[#ceff00]/[0.08] text-[#ceff00] hover:bg-[#ceff00]/15"
                  : "border-[#29292e] bg-[#161618] text-[#82828b] hover:border-[#383840] hover:text-[#a0a0a8]"
              } ${collapsed ? "justify-center" : ""}`}
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              {!collapsed && (
                <span className="flex flex-1 items-center justify-between gap-1.5">
                  <span>导入 Excel / 流水</span>
                  {!canUpload && (
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                        activeTab === "import"
                          ? "border-[#161618]/25 bg-[#161618]/15 text-[#161618]"
                          : "border-[#f59e0b]/35 bg-[#f59e0b]/10 text-[#fbbf24]"
                      }`}
                    >
                      需开放
                    </span>
                  )}
                </span>
              )}
            </button>
            {sessionRole === "admin" && (
              <Link
                href="/admin"
                title={collapsed ? "密钥与试用管理后台" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] text-[#d4d4d8] transition hover:bg-[#232327] ${
                  collapsed ? "justify-center" : ""
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#ceff00]" />
                {!collapsed && <span>密钥审批后台 (/admin)</span>}
              </Link>
            )}
            <button
              onClick={() => {
                setAutomationOpen(true);
                setMobileMenuOpen(false);
              }}
              title={collapsed ? "定时预测与晨报" : undefined}
              className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-[13px] text-[#d4d4d8] transition hover:bg-[#232327] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Clock className="h-4 w-4 shrink-0 text-[#82828b]" />
                {!collapsed && <span className="truncate">定时预测与晨报</span>}
              </span>
              {!collapsed &&
                (automation.autoForecastEnabled || automation.dailyBriefingEnabled) && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-[#22c55e]" />
                )}
            </button>
            {sessionRole === "admin" && (
              <button
                onClick={() => {
                  handleResetD03();
                  setMobileMenuOpen(false);
                }}
                title={collapsed ? "重置 D03 演示数据（仅管理员）" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] text-[#82828b] transition hover:bg-[#232327] hover:text-[#ececee] ${
                  collapsed ? "justify-center" : ""
                }`}
              >
                <RotateCcw className="h-4 w-4 shrink-0 text-[#82828b]" />
                {!collapsed && <span>重置 D03 数据</span>}
              </button>
            )}
            <button
              onClick={() => {
                setSettingsOpen(true);
                setMobileMenuOpen(false);
              }}
              title={
                collapsed
                  ? sessionRole === "admin"
                    ? "模型与群推送配置"
                    : "飞书 / 企微群推送"
                  : undefined
              }
              className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-[13px] text-[#d4d4d8] transition hover:bg-[#232327] ${
                collapsed ? "justify-center" : ""
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {sessionRole === "admin" ? (
                  <KeyRound className="h-4 w-4 shrink-0 text-[#82828b]" />
                ) : (
                  <BellRing className="h-4 w-4 shrink-0 text-[#82828b]" />
                )}
                {!collapsed && (
                  <span className="truncate">
                    {sessionRole === "admin"
                      ? "模型与群推送配置"
                      : "飞书 / 企微群推送"}
                  </span>
                )}
              </span>
              {!collapsed && webhookUrl && (
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#22c55e]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 底部主操作与门店状态 */}
      <div className="border-t border-[#29292e] p-3">
        {!collapsed && (
          <div className="mb-3 flex items-center justify-between rounded-[8px] border border-[#29292e] bg-[#161618] px-3 py-2.5 text-[11px] leading-[1.45] text-[#82828b]">
            <div className="min-w-0 pr-2">
              <div className="truncate font-semibold text-[#ececee]">{state.storeName}</div>
              <div className="mt-0.5 truncate">
                {sessionRole === "tenant"
                  ? "云端多仓 · 密钥隔离"
                  : sessionRole === "admin"
                  ? "管理员模式"
                  : "演示会话 · 本地缓存"}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="退出登录"
              className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#29292e] bg-[#1d1d20] px-2.5 py-1 text-[11px] text-[#d4d4d8] transition hover:border-[#383840] hover:text-[#ececee]"
            >
              <LogOut className="h-3 w-3" />
              退出
            </button>
          </div>
        )}
        {(() => {
          const isBusy =
            runningForecast ||
            runningAgents ||
            loadingWeather ||
            locatingWeather ||
            switchingWarehouse ||
            Boolean(loadingSamplePreset);

          const activeTaskLabel = runningForecast
            ? pipelineStage || "AI 结合实时气象预测中…"
            : runningAgents
            ? pipelineStage || "3 位 AI 店助正在巡检全仓…"
            : locatingWeather
            ? "获取浏览器真实定位中…"
            : loadingWeather
            ? "同步实测气象数据中…"
            : switchingWarehouse
            ? "切换仓库数据中…"
            : loadingSamplePreset
            ? "载入示例仓数据中…"
            : state.skus.length === 0
            ? "等待导入商品与流水"
            : "系统就绪 · 实时守护中";

          const scheduledTimes =
            automation.autoForecastEnabled || automation.dailyBriefingEnabled
              ? [...(automation.scheduledTimes || [])].sort()
              : [];

          const lastRunIso = workflow?.generatedAt || automation.lastForecastRunAt;
          const lastRunText = (() => {
            if (!lastRunIso) return "尚未运行";
            const d = new Date(lastRunIso);
            return Number.isNaN(d.getTime())
              ? "尚未运行"
              : d.toLocaleTimeString("zh-CN", { hour12: false });
          })();

          if (collapsed) {
            return (
              <div
                title={`当前状态：${activeTaskLabel}`}
                className={`flex h-9 w-full items-center justify-center rounded-[8px] border ${
                  isBusy
                    ? "border-[#ceff00]/50 bg-[#ceff00]/10 text-[#ceff00]"
                    : state.skus.length === 0
                    ? "border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#fbbf24]"
                    : "border-[#29292e] bg-[#161618] text-[#4ade80]"
                }`}
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      state.skus.length === 0 ? "bg-[#fbbf24]" : "bg-[#22c55e]"
                    }`}
                  />
                )}
              </div>
            );
          }

          return (
            <div
              className={`rounded-[8px] border px-3 py-2.5 text-[11px] transition-colors ${
                isBusy
                  ? "border-[#ceff00]/50 bg-[#ceff00]/[0.06]"
                  : "border-[#29292e] bg-[#161618]"
              }`}
            >
              {/* 顶部：实时执行状态 */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#ceff00]" />
                  ) : (
                    <span className="relative flex h-2 w-2 shrink-0">
                      {state.skus.length > 0 && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22c55e] opacity-60" />
                      )}
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          state.skus.length === 0 ? "bg-[#fbbf24]" : "bg-[#22c55e]"
                        }`}
                      />
                    </span>
                  )}
                  <span
                    className={`truncate font-semibold ${
                      isBusy ? "text-[#ceff00]" : "text-[#ececee]"
                    }`}
                  >
                    {activeTaskLabel}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[9px] uppercase tracking-wider text-[#6b6b74]">
                  {isBusy ? "BUSY" : "LIVE"}
                </span>
              </div>

              {/* 关键运行态指标 */}
              <div className="mt-2 space-y-1 border-t border-[#29292e]/80 pt-2 font-mono text-[10px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#82828b]">当前口径</span>
                  <span
                    className={
                      orderBasis === "ai" && aiComparison
                        ? "font-semibold text-[#ceff00]"
                        : "text-[#d4d4d8]"
                    }
                  >
                    {orderBasis === "ai" && aiComparison ? "AI 气象精算" : "公式参考基线"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#82828b]">定时调度</span>
                  <button
                    type="button"
                    onClick={() => setAutomationOpen(true)}
                    className="truncate text-right text-[#d4d4d8] transition hover:text-[#ceff00]"
                  >
                    {scheduledTimes.length > 0
                      ? scheduledTimes.join(" / ")
                      : "未开启 · 点击设置"}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#82828b]">群推送</span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className={`transition hover:underline ${
                      webhookUrl.trim() ? "text-[#4ade80]" : "text-[#82828b] hover:text-[#ececee]"
                    }`}
                  >
                    {webhookUrl.trim() ? "飞书/企微 已接通" : "未配置"}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#82828b]">最近执行</span>
                  <button
                    type="button"
                    onClick={() => workflow && setActiveTab("agents")}
                    className={`tabular-nums ${
                      workflow
                        ? "text-[#d4d4d8] hover:text-[#ceff00]"
                        : "cursor-default text-[#6b6b74]"
                    }`}
                  >
                    {lastRunText}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {!collapsed && aiQuota && !aiQuota.unlimited && (
          <div className="mt-2.5 rounded-[8px] border border-[#29292e] bg-[#161618] px-3 py-2 font-mono text-[10px] text-[#82828b]">
            <div className="flex items-center justify-between text-[#a0a0a8]">
              <span>今日 AI 剩余次数</span>
              <span>00:00 重置</span>
            </div>
            <div className="mt-1 flex items-center justify-between tabular-nums">
              <span>预测 {aiQuota.forecast.remaining}/{aiQuota.forecast.limit}</span>
              <span>巡检 {aiQuota.agents.remaining}/{aiQuota.agents.limit}</span>
              <span>调参 {aiQuota.copilot.remaining}/{aiQuota.copilot.limit}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#161618] text-[#ececee]">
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
        className={`fixed top-0 bottom-0 left-0 z-40 hidden border-r border-[#29292e] bg-[#1d1d20] transition-[width] duration-200 lg:block ${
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
          <aside className="relative z-10 w-[260px] bg-[#1d1d20]">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-3.5 right-3 rounded-full bg-[#161618] p-1.5 text-[#ececee]"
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
                className="rounded-[8px] p-1.5 text-[#ececee] hover:bg-black/5 lg:hidden"
                aria-label="打开任务栏"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-[19px] leading-[1.2] font-semibold tracking-[-0.2px] text-[#ececee]">
                  {TAB_META[activeTab].title}
                </h1>
                <p className="hidden text-[12px] text-[#82828b] sm:block">
                  {TAB_META[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-[12px]">
              {state.skus.length > 0 && (
                <div
                  title="常规商品订货覆盖天数（按今日预测日销量 × 天数备货）；极短保鲜食（≤3天）固定按 1 天滚动补货"
                  className="inline-flex items-center gap-1 rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-2 py-1"
                >
                  <span className="hidden text-[11px] text-[#82828b] sm:inline">
                    备货够卖
                  </span>
                  <div className="inline-flex items-center gap-0.5">
                    {[1, 2, 3].map((d) => {
                      const active = horizonDays === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            if (horizonDays === d) return;
                            setHorizonDays(d);
                            showToast(
                              `已切换为备货够卖 ${d} 天（极短保鲜食仍固定按 1 天滚动补货）`
                            );
                          }}
                          className={`rounded-[5px] px-2 py-0.5 font-mono text-[11px] tabular-nums transition ${
                            active
                              ? "bg-[#ceff00] font-semibold text-[#161618]"
                              : "text-[#a0a0a8] hover:bg-[#26262a] hover:text-[#ececee]"
                          }`}
                        >
                          {d}天
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <span className="rounded-[8px] border border-[#29292e] bg-[#1d1d20] px-3 py-1 font-mono font-semibold text-[#ececee] tabular-nums">
                {draftOrderTotals.cases} 箱待订
              </span>
            </div>
          </div>
        </header>

        {/* 核心工作台顶部：仅在已有 SKU 数据时展示精简版 3 步进度 + 气象 + KPI + 可折叠高级调参 */}
        {activeTab === "workbench" && sessionLoaded && state.skus.length > 0 && (
          <section className="w-full border-b border-[#29292e] bg-[#1d1d20]">
          <div className="mx-auto max-w-[1280px] space-y-5 px-6 py-6 sm:px-8">
            {/* 3 步极简流程进度条 */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={handleOpenImportModal}
                className="flex items-center justify-between rounded-[10px] border border-[#22c55e]/35 bg-[#22c55e]/[0.06] px-3.5 py-2.5 text-left transition hover:border-[#22c55e]/60"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#22c55e] font-mono text-[11px] font-bold text-[#161618]">
                    ✓
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#ececee]">
                      01 导入商品与流水
                    </div>
                    <div className="font-mono text-[11px] text-[#82828b]">
                      已载入 {state.skus.length} SKU · {state.sales.length} 条流水
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#4ade80]">继续导入</span>
              </button>

              <button
                type="button"
                onClick={() => void handleRunAiForecast()}
                disabled={runningForecast || runningAgents}
                className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                  aiComparison
                    ? "border-[#22c55e]/35 bg-[#22c55e]/[0.06]"
                    : "border-[#ceff00]/50 bg-[#ceff00]/[0.08]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] font-bold text-[#161618] ${
                      aiComparison ? "bg-[#22c55e]" : "bg-[#ceff00]"
                    }`}
                  >
                    {aiComparison ? "✓" : "2"}
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#ececee]">
                      02 核对断货与 AI 预测
                    </div>
                    <div className="font-mono text-[11px] text-[#a0a0a8]">
                      {aiComparison
                        ? `已完成 AI 气象精算（${summary.stockoutCriticalCount} 红警）`
                        : "点击一键结合实测天气重算"}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#ceff00]">
                  {runningForecast ? "预测中…" : "去精算"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleExportDraftXlsx(poFormat)}
                disabled={draftOrderTotals.cases <= 0}
                className="flex items-center justify-between rounded-[10px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5 text-left transition hover:border-[#383840] disabled:opacity-45"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#26262a] font-mono text-[11px] font-bold text-[#ececee]">
                    3
                  </span>
                  <div>
                    <div className="text-xs font-semibold text-[#ececee]">
                      03 导出采购单下单
                    </div>
                    <div className="font-mono text-[11px] text-[#82828b]">
                      待订 {draftOrderTotals.cases} 箱 · ¥{draftOrderTotals.cost.toFixed(0)}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-[#ceff00]">导出 .xlsx</span>
              </button>
            </div>

            {/* 当日真实气象（顶部紧凑卡） → 今日经营情景调参（插槽） → AI 预测对比卡 */}
            <RealWeatherForecastBar
              cityKey={cityKey}
              weather={weather}
              loadingWeather={loadingWeather}
              locatingWeather={locatingWeather}
              runningForecast={runningForecast}
              runningAgents={runningAgents}
              comparison={aiComparison}
              orderBasis={orderBasis}
              scenarioLabel={SCENARIOS[scenario].shortLabel}
              scenarioMode={scenarioMode}
              overrideCount={overrides.length}
              lastForecastRunAt={automation.lastForecastRunAt}
              forecastQuota={
                aiQuota
                  ? { ...aiQuota.forecast, unlimited: aiQuota.unlimited }
                  : null
              }
              middleSlot={
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAdvancedControls((v) => !v)}
                    className={`flex w-full items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 text-left transition ${
                      showAdvancedControls
                        ? "border-[#ceff00]/60 bg-[#ceff00]/[0.08]"
                        : "border-[#ceff00]/30 bg-[#ceff00]/[0.04] hover:border-[#ceff00]/55 hover:bg-[#ceff00]/[0.08]"
                    }`}
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#ceff00]/15 text-[#ceff00]">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-xs font-semibold text-[#ececee]">
                        突发场景与情景调参
                      </span>
                      <span className="rounded-full border border-[#29292e] bg-[#161618] px-2 py-0.5 font-mono text-[11px] text-[#d4d4d8]">
                        {SCENARIOS[scenario].shortLabel} ·{" "}
                        {scenarioMode === "auto" ? "跟随天气" : "手动"}
                      </span>
                      {overrides.length > 0 ? (
                        <span className="rounded-full border border-[#ceff00]/45 bg-[#ceff00]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#ceff00]">
                          已生效 {overrides.length} 条特殊调参
                        </span>
                      ) : (
                        <span className="hidden text-[11px] text-[#a0a0a8] md:inline">
                          台风 / 园区活动 / 大促？一句话让 AI 试算调整
                        </span>
                      )}
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#ceff00]/40 bg-[#ceff00]/12 px-2.5 py-1 text-[11px] font-semibold text-[#ceff00]">
                      <span>{showAdvancedControls ? "收起" : "展开调参"}</span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          showAdvancedControls ? "rotate-180" : ""
                        }`}
                      />
                    </span>
                  </button>

                  {showAdvancedControls && (
                    <div className="mt-3 space-y-4 rounded-[10px] border border-[#29292e] bg-[#161618] p-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-[#ececee]">
                              今日经营情景（需求强度）
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#82828b]">
                              决定「今天客流比平时强还是弱」，直接乘在每日基准销量上。
                            </p>
                          </div>
                          {scenarioMode === "auto" ? (
                            <button
                              type="button"
                              onClick={() => setScenarioMode("manual")}
                              className="gd-btn-secondary px-3 py-1 text-[11px]"
                            >
                              手动覆盖情景
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setScenarioMode("auto");
                                if (weather?.mappedScenario) setScenario(weather.mappedScenario);
                              }}
                              className="rounded-[7px] border border-[#ceff00]/45 bg-[#ceff00]/10 px-3 py-1 text-[11px] font-semibold text-[#ceff00]"
                            >
                              恢复跟随实时天气
                            </button>
                          )}
                        </div>

                        {scenarioMode === "auto" ? (
                          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ceff00]/35 bg-[#ceff00]/10 px-3 py-1 font-semibold text-[#ceff00]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#ceff00]" />
                              {SCENARIOS[scenario].shortLabel}
                            </span>
                            <span className="text-[#82828b]">
                              已按当日实时天气
                              {weather ? `（${weather.city} · ${weather.currentCondition}）` : ""}
                              自动设定，切换城市或定位会自动同步。
                            </span>
                          </div>
                        ) : (
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            {(Object.keys(SCENARIOS) as ScenarioKey[]).map((key) => {
                              const cfg = SCENARIOS[key];
                              const active = scenario === key;
                              return (
                                <button
                                  key={key}
                                  onClick={() => setScenario(key)}
                                  className={`rounded-full px-3.5 py-1 text-[12px] transition active:scale-95 ${
                                    active
                                      ? "border border-[#ceff00] bg-[#ceff00]/12 font-semibold text-[#ceff00]"
                                      : "border border-[#29292e] bg-[#1d1d20] text-[#a0a0a8] hover:border-[#383840]"
                                  }`}
                                >
                                  {cfg.shortLabel}
                                </button>
                              );
                            })}
                            <span className="text-[11px] text-[#82828b]">
                              手动模式下刷新天气不会覆盖你的选择
                            </span>
                          </div>
                        )}
                      </div>

                      <CopilotBar
                        embedded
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
                          if (recScenario) {
                            setScenarioMode("manual");
                            setScenario(recScenario);
                          }
                        }}
                        onClearOverrides={() => {
                          setOverrides([]);
                          showToast("已清除特殊情况调参，恢复标准情景预测。");
                        }}
                        onNotify={showToast}
                        onQuotaUpdate={setAiQuota}
                      />
                    </div>
                  )}
                </div>
              }
              onChangeCity={(nextCity) => {
                setCityKey(nextCity);
                if (nextCity !== "geo") {
                  setGeoCoords(null);
                  try {
                    localStorage.removeItem("opc_geo_coords");
                  } catch {
                    // ignore
                  }
                  void loadRealWeather(nextCity, true);
                } else if (geoCoords) {
                  void loadRealWeather("geo", true, geoCoords);
                }
                setAiComparison(null);
                setOrderBasis("formula");
              }}
              onLocateWeather={handleLocateWeather}
              onRefreshWeather={() => loadRealWeather(cityKey, false, geoCoords)}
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

            {/* 4 张 KPI 概览卡 */}
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("stockout");
                }}
                className="apple-card p-4 text-left transition hover:border-[#383840] active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#82828b]">3 天内断货高危红警</div>
                <div className="mt-1.5 font-mono text-[28px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#ececee] tabular-nums">
                  {summary.stockoutCriticalCount}
                  <span className="ml-1 text-[12px] font-normal text-[#82828b]">SKU</span>
                </div>
                <div className="mt-1.5 text-[11px] text-[#ceff00]">筛选高危商品 ›</div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("order");
                }}
                className="apple-card p-4 text-left transition hover:border-[#383840] active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#82828b]">
                  今日建议订货（{orderBasis === "ai" && aiComparison ? "AI 口径" : "公式口径"}）
                </div>
                <div className="mt-1.5 font-mono text-[28px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#ececee] tabular-nums">
                  {draftOrderTotals.cases}
                  <span className="ml-1 text-[12px] font-normal text-[#82828b]">
                    箱 / {draftOrderTotals.units} 件
                  </span>
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#82828b] tabular-nums">
                  成本 ¥{draftOrderTotals.cost.toFixed(0)} · 毛利 ¥{draftOrderTotals.profit.toFixed(0)}
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("blocked");
                }}
                className="apple-card p-4 text-left transition hover:border-[#383840] active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#82828b]">在途拦截 · 防重复下单</div>
                <div className="mt-1.5 font-mono text-[28px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#ceff00] tabular-nums">
                  {summary.inTransitBlockedCount}
                  <span className="ml-1 text-[12px] font-normal text-[#82828b]">项拦截</span>
                </div>
                <div className="mt-1.5 font-mono text-[11px] text-[#d4d4d8] tabular-nums">
                  避免重复压仓 ¥{summary.inTransitSavedCost}
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveTab("workbench");
                  setFilter("expiry");
                }}
                className="apple-card p-4 text-left transition hover:border-[#383840] active:scale-[0.99]"
              >
                <div className="text-[12px] text-[#82828b]">临期 / 积压预警</div>
                <div className="mt-1.5 font-mono text-[28px] leading-[1.1] font-semibold tracking-[-0.3px] text-[#ececee] tabular-nums">
                  {summary.expiryRiskCount}
                  <span className="ml-1 text-[12px] font-normal text-[#82828b]">项出清</span>
                </div>
                <div className="mt-1.5 text-[11px] text-[#ceff00]">查看出清方案 ›</div>
              </button>
            </div>
          </div>
        </section>
        )}

        {/* 主内容区 */}
        <main className="mx-auto max-w-[1280px] px-6 py-8 sm:px-8">
          {activeTab === "workbench" && !sessionLoaded && (
            <div className="gd-card flex items-center justify-center gap-2.5 py-20 text-xs text-[#a0a0a8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#ceff00]" />
              正在加载您的专属仓库数据…
            </div>
          )}

          {sessionLoaded &&
            (activeTab === "import" ||
              (activeTab === "workbench" && state.skus.length === 0)) && (
            <section className="mx-auto max-w-4xl space-y-6">
              {/* 顶部 3 步指引条 */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[12px] border border-[#ceff00]/60 bg-[#ceff00]/[0.06] p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ceff00] font-mono text-[11px] font-bold text-[#161618]">
                      1
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#ceff00]">
                      STEP 01 · 当前步骤
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-[#ececee]">
                    导入商品与销售流水
                  </div>
                  <p className="mt-1 text-xs text-[#a0a0a8]">
                    上传现有系统导出的 .xlsx / .csv 表格，无需人工整理格式。
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-4 opacity-75">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#26262a] font-mono text-[11px] font-bold text-[#a0a0a8]">
                      2
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#82828b]">
                      STEP 02
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-[#ececee]">
                    AI 结合实测天气算单
                  </div>
                  <p className="mt-1 text-xs text-[#82828b]">
                    自动标出 3 天内断货红警、在途防重拦截与建议订货箱数。
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-4 opacity-75">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#26262a] font-mono text-[11px] font-bold text-[#a0a0a8]">
                      3
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#82828b]">
                      STEP 03
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-[#ececee]">
                    一键导出采购单下单
                  </div>
                  <p className="mt-1 text-xs text-[#82828b]">
                    导出牵牛花 / 银豹采购单 .xlsx 或供应商清单，直接回传下单。
                  </p>
                </div>
              </div>

              {/* 核心导入主卡 */}
              <div className="gd-card-featured p-8 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#ceff00]/12 text-[#ceff00]">
                  <FileSpreadsheet className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#ececee]">
                  第一步：为「{state.storeName}」导入商品库存与销售流水
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#a0a0a8]">
                  直接上传从美团牵牛花、银豹 PosPal 或美团闪购导出的原生表格，系统会自动识别中文表头、修复 69 条码、剔除退款单并自动分仓。
                </p>

                <div className="mt-6 flex flex-col items-center justify-center gap-2.5">
                  {canUpload ? (
                    <button
                      type="button"
                      onClick={handleOpenImportModal}
                      className="gd-btn-primary inline-flex h-11 items-center gap-2 px-7 text-sm"
                    >
                      <Upload className="h-4 w-4" />
                      立即上传 Excel / CSV 表格
                    </button>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            showToast(
                              uploadRequested
                                ? "您的开通申请已提交，管理员开放后刷新页面即可直接上传"
                                : "请点击右侧高亮的「申请使用」按钮提交开通申请"
                            )
                          }
                          className="inline-flex h-11 cursor-not-allowed items-center gap-2.5 rounded-[8px] border border-[#29292e] bg-[#161618] px-5 text-sm font-medium text-[#82828b] transition hover:border-[#383840]"
                        >
                          <Upload className="h-4 w-4 text-[#6b6b74]" />
                          <span>上传自有 Excel / CSV 表格</span>
                          <span className="rounded-full border border-[#f59e0b]/40 bg-[#f59e0b]/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#fbbf24]">
                            {uploadRequested ? "等待管理员开放中" : "请点右侧「申请使用」 →"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={uploadRequested || requestingUpload}
                          onClick={handleRequestUploadAccess}
                          className={`inline-flex h-11 items-center gap-1.5 rounded-[8px] px-5 text-sm font-semibold transition ${
                            uploadRequested
                              ? "border border-[#22c55e]/40 bg-[#22c55e]/10 text-[#4ade80]"
                              : "bg-[#ceff00] text-[#161618] hover:bg-[#d9ff33]"
                          }`}
                        >
                          {requestingUpload ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : uploadRequested ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {uploadRequested
                              ? "已提交申请 · 等待管理员开放"
                              : "申请使用"}
                          </span>
                        </button>
                      </div>
                      <p className="max-w-xl text-xs leading-relaxed text-[#82828b]">
                        非常抱歉：上传自有数据并触发 AI 预测会产生真实模型 Token 消耗，受限于当前项目资金暂默认关闭。如需试用真实数据，请点击「申请使用」通知管理员为您单独开放；当前可免费点击下方任一平台「一键体验示例」。
                      </p>
                    </>
                  )}
                </div>

                {/* 3 套主流平台导出路径 + 一键体验示例 */}
                <div className="mt-8 grid grid-cols-1 gap-3 border-t border-[#29292e] pt-6 text-left sm:grid-cols-3">
                  {[
                    {
                      preset: "qianniuhua" as const,
                      title: "美团牵牛花（闪电仓）",
                      path: "后台 → 商品/库存导出 + 销售明细导出",
                      href: "/api/samples/qianniuhua",
                    },
                    {
                      preset: "pospal" as const,
                      title: "银豹 PosPal（便利店）",
                      path: "云后台 → 商品资料/库存查询 + 销售单据",
                      href: "/api/samples/pospal",
                    },
                    {
                      preset: "meituan_shangou" as const,
                      title: "美团闪购商家后台",
                      path: "商家中心 → 商品管理 + 订单明细导出",
                      href: "/api/samples/meituan_shangou",
                    },
                  ].map((item) => {
                    const isLoading = loadingSamplePreset === item.preset;
                    return (
                      <div
                        key={item.preset}
                        className="flex flex-col justify-between rounded-[10px] border border-[#29292e] bg-[#161618] p-4"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[#ececee]">
                            {item.title}
                          </div>
                          <div className="mt-1 text-[11px] leading-relaxed text-[#82828b]">
                            {item.path}
                          </div>
                        </div>
                        <div className="mt-4 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={Boolean(loadingSamplePreset)}
                            onClick={() => void handleQuickLoadSample(item.preset)}
                            className="gd-btn-secondary inline-flex h-8 flex-1 items-center justify-center gap-1.5 px-2.5 text-[11px] font-medium text-[#ceff00] hover:border-[#ceff00]/60 disabled:opacity-45"
                          >
                            {isLoading ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            {isLoading ? "载入中…" : "一键体验示例"}
                          </button>
                          <a
                            href={item.href}
                            title="下载原表查看格式"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#29292e] bg-[#1d1d20] text-[#82828b] transition hover:border-[#383840] hover:text-[#ececee]"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {activeTab === "workbench" && sessionLoaded && state.skus.length > 0 && (
            <section className="apple-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29292e] px-6 py-4">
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
                      onClick={() => {
                        setFilter(f.key);
                        setPage(1);
                      }}
                      className={`rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition active:scale-95 ${
                        filter === f.key
                          ? "bg-[#ceff00] font-semibold text-[#161618]"
                          : "border border-[#29292e] bg-[#161618] text-[#a0a0a8] hover:border-[#383840] hover:text-[#ececee]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#82828b]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="搜索 69 条码 / SKU / 品名 / 分类"
                    className="gd-input h-8 w-full pr-3 pl-8 text-xs"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[14px]">
                  <thead className="border-b border-[#29292e] bg-[#161618] font-mono text-[11px] uppercase text-[#82828b]">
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
                  <tbody className="divide-y divide-[#29292e]">
                    {paginatedResults.map((r: ReplenishmentResult) => {
                      const isExpanded = expandedSku === r.skuCode;
                      const isEditing = editingSku === r.skuCode;
                      const currentCases = customCases[r.skuCode] ?? r.suggestedCases;
                      const aiInsight = workflow?.skuInsights[r.skuCode];
                      const aiForecast = aiComparison?.bySku[r.skuCode];

                      return (
                        <React.Fragment key={r.skuCode}>
                          <tr className="transition hover:bg-[#232327]">
                            <td
                              className="cursor-pointer px-6 py-4"
                              onClick={() =>
                                setExpandedSku(isExpanded ? null : r.skuCode)
                              }
                            >
                              <div className="flex items-start gap-2.5">
                                {isExpanded ? (
                                  <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#82828b]" />
                                ) : (
                                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#82828b]" />
                                )}
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-[#ececee]">
                                      {r.name}
                                    </span>
                                    <span className="rounded-full bg-[#161618] px-2 py-0.5 text-[11px] font-semibold text-[#ececee]">
                                      {r.abcClass}类
                                    </span>
                                    {r.isShortShelfLife && (
                                      <span className="rounded-full border border-[#1d1d1f]/20 px-2 py-0.5 text-[11px] text-[#d4d4d8]">
                                        极短保 {r.shelfLifeDays}天
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-[12px] text-[#82828b]">
                                    {r.skuCode} · {r.category} · 箱规 {r.casePack}件/箱 · 进价 ¥{r.cost}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-4 text-right tabular-nums">
                              {isEditing ? (
                                <div className="flex flex-col items-end gap-1.5">
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#82828b]">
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
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#ececee]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#82828b]">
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
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#ececee]"
                                    />
                                  </label>
                                  <label className="flex items-center gap-1.5 text-[12px] text-[#82828b]">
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
                                      className="w-16 rounded-[8px] border border-[#0071e3] px-2 py-1 text-right text-[13px] text-[#ececee]"
                                    />
                                  </label>
                                </div>
                              ) : (
                                <div>
                                  <span className="font-semibold text-[#ececee]">
                                    {r.onHandQty}
                                  </span>
                                  <span className="text-[#d2d2d7]"> / </span>
                                  <span
                                    className={
                                      r.inTransitQty > 0
                                        ? "font-semibold text-[#ceff00]"
                                        : "text-[#82828b]"
                                    }
                                  >
                                    +{r.inTransitQty}
                                  </span>
                                  <span className="text-[#d2d2d7]"> / </span>
                                  <span className="text-[#82828b]">{r.effectiveSafetyStock}</span>
                                  {r.inTransitQty > 0 && (
                                    <div className="text-[11px] text-[#ceff00]">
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
                                    <span className="text-[12px] text-[#82828b]">
                                      公式 {aiForecast.formulaCases}箱
                                    </span>
                                    <span className="text-[#d2d2d7]">→</span>
                                    <span className="font-semibold text-[#ceff00]">
                                      AI {aiForecast.aiSuggestedCases}箱
                                    </span>
                                    <span
                                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold ${
                                        aiForecast.deltaCases > 0
                                          ? "bg-[#ceff00]/10 text-[#ceff00]"
                                          : aiForecast.deltaCases < 0
                                          ? "bg-[#1d1d1f] text-white"
                                          : "bg-[#161618] text-[#82828b]"
                                      }`}
                                    >
                                      {aiForecast.deltaCases > 0
                                        ? `+${aiForecast.deltaCases}`
                                        : aiForecast.deltaCases === 0
                                        ? "一致"
                                        : aiForecast.deltaCases}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#82828b]">
                                    日测 {aiForecast.formulaDailyDemand} →{" "}
                                    <strong className="font-semibold text-[#ececee]">
                                      {aiForecast.aiPredictedDailyDemand}
                                    </strong>{" "}
                                    件/天
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <div className="font-semibold text-[#ececee]">
                                    公式 {r.suggestedCases}箱 ({r.predictedHorizonDemand}件)
                                  </div>
                                  <div className="text-[11px] text-[#82828b]">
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
                                    ? "font-semibold text-[#ceff00]"
                                    : "text-[#82828b]"
                                }
                              >
                                {r.netGap > 0 ? `+${r.netGap}` : r.netGap}
                              </span>
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex flex-col items-center">
                                <div className="inline-flex items-center rounded-full border border-[#29292e] bg-[#1d1d20]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCustomCases((prev) => ({
                                        ...prev,
                                        [r.skuCode]: Math.max(0, (prev[r.skuCode] ?? 0) - 1),
                                      }))
                                    }
                                    className="px-3 py-1 text-[#d4d4d8] transition active:scale-90"
                                  >
                                    -
                                  </button>
                                  <span
                                    className={`min-w-[2.2rem] text-center font-semibold tabular-nums ${
                                      currentCases > 0 ? "text-[#ceff00]" : "text-[#82828b]"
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
                                    className="px-3 py-1 text-[#d4d4d8] transition active:scale-90"
                                  >
                                    +
                                  </button>
                                </div>
                                <span className="mt-1 text-[11px] text-[#82828b] tabular-nums">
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
                                        ? "border border-[#ceff00]/35 bg-[#ceff00]/[0.08] font-semibold text-[#ceff00]"
                                        : badge.includes("副驾驶")
                                        ? "border border-[#ceff00] text-[#ceff00]"
                                        : "bg-[#161618] text-[#d4d4d8]"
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
                                  className="inline-flex items-center gap-1 text-[13px] text-[#ceff00] hover:underline"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  改库存
                                </button>
                              )}
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-[#161618]">
                              <td colSpan={7} className="px-8 py-4">
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                  <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-4">
                                    <div className="text-[12px] font-semibold text-[#82828b]">
                                      流水聚合 + 银豹公式全链路溯源（采自 {r.salesSampleCount} 条有效流水）
                                    </div>
                                    <div className="mt-2 font-mono text-[12px] leading-[1.6] text-[#ceff00]">
                                      {r.formulaTrace}
                                    </div>
                                    <div className="mt-2 text-[12px] text-[#82828b]">
                                      仅在架可售：{r.daysOfSupplyOnHand} 天 ｜ 含在途可售：
                                      {r.daysOfSupplyTotal} 天 ｜ 批次剩余保质期：
                                      {r.remainingShelfDays} 天
                                    </div>
                                  </div>
                                  <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-4">
                                    <div className="flex items-center justify-between text-[12px] font-semibold text-[#82828b]">
                                      <span>
                                        {aiForecast
                                          ? `AI 真实气象预测理由（置信度：${aiForecast.confidence}）`
                                          : aiInsight
                                          ? "DeepSeek Agent 1 补货理由与风控提示"
                                          : "银豹规则引擎补货理由"}
                                      </span>
                                      {(aiForecast || aiInsight) && (
                                        <span className="text-[#ceff00]">AI 推理</span>
                                      )}
                                    </div>
                                    <p className="mt-2 text-[14px] leading-[1.47] text-[#ececee]">
                                      {aiForecast?.reasoning || aiInsight?.reason || r.ruleReason}
                                    </p>
                                    {aiForecast && (
                                      <p className="mt-1.5 text-[12px] text-[#ceff00] tabular-nums">
                                        对比：银豹公式 {aiForecast.formulaDailyDemand}件/天（
                                        {aiForecast.formulaCases}箱） vs AI 预测{" "}
                                        {aiForecast.aiPredictedDailyDemand}件/天（
                                        {aiForecast.aiSuggestedCases}箱）
                                      </p>
                                    )}
                                    {r.appliedOverrideReason && (
                                      <p className="mt-1.5 text-[12px] text-[#ceff00]">
                                        副驾驶调参：{r.appliedOverrideReason}（
                                        {r.appliedOverrideMultiplier}×）
                                      </p>
                                    )}
                                    {aiInsight?.riskTip && (
                                      <p className="mt-1.5 text-[12px] text-[#82828b]">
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
                {filteredResults.length > PAGE_SIZE && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#29292e] bg-[#161618] px-6 py-3 text-xs text-[#a0a0a8]">
                    <span className="font-mono tabular-nums">
                      第 {(safePage - 1) * PAGE_SIZE + 1}–
                      {Math.min(safePage * PAGE_SIZE, filteredResults.length)} 条，共{" "}
                      {filteredResults.length} 个 SKU
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="gd-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-xs disabled:opacity-35"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        上一页
                      </button>
                      <span className="font-mono tabular-nums text-[#ececee]">
                        {safePage} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="gd-btn-secondary inline-flex h-8 items-center gap-1 px-2.5 text-xs disabled:opacity-35"
                      >
                        下一页
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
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
              lastAgentsRunAt={workflow?.generatedAt || null}
              agentsQuota={
                aiQuota
                  ? { ...aiQuota.agents, unlimited: aiQuota.unlimited }
                  : null
              }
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
                <div className="apple-card p-16 text-center text-[15px] text-[#82828b]">
                  暂无已确认订货单。请在「补货工作台」核对箱数后点击底部「确认下单并回写在途」。
                </div>
              ) : (
                state.orders.map((order: PurchaseOrder) => (
                  <div key={order.orderId} className="apple-card p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#29292e] pb-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <PackageCheck className="h-5 w-5 text-[#ceff00]" />
                          <span className="text-[17px] font-semibold text-[#ececee]">
                            {order.orderId}
                          </span>
                          <span className="rounded-full bg-[#161618] px-2.5 py-0.5 text-[12px] text-[#ceff00]">
                            已确认 · 已回写在途库存
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] text-[#82828b]">
                          {new Date(order.createdAt).toLocaleString("zh-CN")} · {order.scenarioLabel}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <div className="text-[17px] font-semibold text-[#ececee]">
                          共 {order.totalCases} 箱 / {order.totalUnits} 件
                        </div>
                        <div className="text-[13px] text-[#82828b]">
                          采购总额 ¥{order.totalCost.toFixed(2)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {order.lines.map((line) => (
                        <div
                          key={line.skuCode}
                          className="rounded-[11px] bg-[#161618] p-3.5 text-[13px]"
                        >
                          <div className="flex justify-between font-semibold text-[#ececee]">
                            <span>{line.name}</span>
                            <span className="text-[#ceff00] tabular-nums">
                              +{line.cases}箱 ({line.units}件)
                            </span>
                          </div>
                          <div className="mt-1 text-[12px] text-[#82828b]">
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

      {/* 底部磨砂悬浮下单栏（仅在有商品数据时显示） */}
      {activeTab === "workbench" && sessionLoaded && state.skus.length > 0 && (
        <div
          className={`apple-frosted fixed right-0 bottom-0 left-0 z-30 border-t border-black/[0.08] transition-[left] duration-200 ${
            sidebarCollapsed ? "lg:left-[72px]" : "lg:left-[252px]"
          }`}
        >
          <div className="mx-auto flex h-[64px] max-w-[1280px] items-center justify-between gap-4 px-6 sm:px-8">
            <div className="flex flex-wrap items-center gap-4 text-[14px]">
              <div className="tabular-nums">
                <span className="text-[#82828b]">待确认订货：</span>
                <strong className="font-semibold text-[#ececee]">
                  {draftOrderTotals.skuCount} 个 SKU · {draftOrderTotals.cases} 箱（
                  {draftOrderTotals.units} 件）
                </strong>
              </div>
              <div className="hidden h-4 w-px bg-[#e0e0e0] sm:block" />
              <div className="tabular-nums">
                <span className="text-[#82828b]">采购成本：</span>
                <strong className="font-semibold text-[#ceff00]">
                  ¥{draftOrderTotals.cost.toFixed(2)}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <DarkSelect
                value={poFormat}
                onChange={(val) => setPoFormat(val as PoExportFormat)}
                placement="top"
                className="w-48"
                options={[
                  { value: "qianniuhua", label: "牵牛花采购单", badge: ".xlsx" },
                  { value: "pospal", label: "银豹采购单", badge: ".xlsx" },
                  { value: "supplier", label: "供应商发单清单", badge: ".xlsx" },
                ]}
              />
              <button
                onClick={() => handleExportDraftXlsx(poFormat)}
                className="gd-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs"
              >
                <Download className="h-3.5 w-3.5" />
                导出采购单
              </button>
              <button
                onClick={handleConfirmOrder}
                disabled={draftOrderTotals.cases <= 0}
                className="gd-btn-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs disabled:opacity-45"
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
        role={sessionRole}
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
            if (sessionRole === "admin") {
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
              setApiKey("");
              showToast("全局大模型与推送配置已同步至服务端。");
            } else if (sessionRole === "tenant") {
              const res = await fetch("/api/tenant/settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ webhookUrl: cfg.webhookUrl }),
              });
              if (!res.ok) {
                const data = await res.json();
                showToast(data.error || "保存租户推送配置失败", true);
                return;
              }
              setWebhookUrl(cfg.webhookUrl);
              showToast("本店专属企微/飞书 Webhook 已保存至云端。");
            } else {
              setWebhookUrl(cfg.webhookUrl);
              try {
                localStorage.setItem("opc_notify_webhook", cfg.webhookUrl);
              } catch {
                // ignore
              }
              showToast("演示会话 Webhook 已保存至当前浏览器。");
            }
          } catch {
            showToast("保存配置失败，请检查网络连接", true);
          } finally {
            setSavingSettings(false);
          }
        }}
      />

      <ImportDataModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        skus={state.skus}
        onImportExcelBatches={handleImportExcelBatches}
        onAppendSales={handleAppendSales}
      />

      {automationOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="gd-card w-full max-w-2xl p-6">
            <div className="mb-4 flex items-center justify-between border-b border-[#29292e] pb-3.5">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#ceff00]">
                  AUTOMATION // SCHEDULE &amp; DAILY BRIEFING
                </div>
                <h3 className="mt-0.5 flex items-center gap-2 text-base font-semibold text-[#ececee]">
                  <Clock className="h-4 w-4 text-[#ceff00]" />
                  定时预测与晨报推送设置（每日最多 3 个时间点）
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAutomationOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AutomationBar
              config={automation}
              runningPipeline={runningForecast || runningAgents}
              pipelineStage={pipelineStage}
              hasWebhook={Boolean(webhookUrl)}
              onChange={(next) => {
                setAutomation(next);
                showToast("定时预测与晨报推送设置已保存。");
              }}
              onRunNowWithPush={() => {
                setAutomationOpen(false);
                void handleRunAiForecast({
                  refreshWeatherFirst: true,
                  forceTriggerAgents: true,
                  pushBriefingAfter: true,
                });
              }}
            />
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setAutomationOpen(false)}
                className="gd-btn-primary px-5 py-2 text-xs"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}

      {createWhOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => !creatingWh && setCreateWhOpen(false)}
        >
          <form
            onSubmit={handleConfirmCreateWarehouse}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[14px] border border-[#29292e] bg-[#1d1d20] p-6"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#ceff00]">
                NEW WAREHOUSE // {warehouses.length} / 30
              </span>
              <button
                type="button"
                disabled={creatingWh}
                onClick={() => setCreateWhOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-base font-semibold text-[#ececee]">
              新建仓库 / 门店
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#a0a0a8]">
              每个仓库拥有独立的商品库存、销售流水、AI 预测与订货单记录，支持最多 30 个分仓并行管理。
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block font-mono text-[11px] text-[#a0a0a8]">
                仓库 / 门店名称 <span className="text-[#ceff00]">*</span>
              </label>
              <input
                type="text"
                autoFocus
                required
                maxLength={40}
                value={createWhName}
                onChange={(e) => setCreateWhName(e.target.value)}
                placeholder="例如：海口国贸 24 小时闪电仓"
                className="gd-input h-10 w-full px-3 text-sm"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={creatingWh}
                onClick={() => setCreateWhOpen(false)}
                className="gd-btn-secondary px-4 py-2 text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={creatingWh || !createWhName.trim()}
                className="gd-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-40"
              >
                {creatingWh ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {creatingWh ? "创建中…" : "确认创建"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTargetWh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[12px] border border-[#ef4444]/40 bg-[#1d1d20] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#f87171]">
                DANGER ZONE // DELETE WAREHOUSE
              </span>
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetWh(null);
                  setDeleteConfirmInput("");
                }}
                className="flex h-7 w-7 items-center justify-center rounded bg-[#26262a] text-[#a0a0a8] hover:text-[#ececee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2 text-base font-semibold text-[#ececee]">
              确认永久删除仓库？
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">
              该操作将永久清空此仓库下的全部商品档案（{deleteTargetWh.skuCount} SKU）、历史销售流水与订货单记录，且无法恢复。
            </p>

            <div className="mt-4 rounded-[8px] border border-[#29292e] bg-[#161618] px-3.5 py-2.5 text-xs text-[#a0a0a8]">
              请完整输入仓库名称以确认删除：
              <div className="mt-1 font-mono font-semibold text-[#ececee] select-all">
                {deleteTargetWh.name}
              </div>
            </div>

            <input
              type="text"
              autoFocus
              value={deleteConfirmInput}
              onChange={(e) => setDeleteConfirmInput(e.target.value)}
              placeholder={`输入「${deleteTargetWh.name}」确认`}
              className="gd-input mt-3 h-10 w-full px-3 text-xs focus:border-[#ef4444]"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTargetWh(null);
                  setDeleteConfirmInput("");
                }}
                className="gd-btn-secondary px-4 py-2 text-xs"
              >
                取消
              </button>
              <button
                type="button"
                disabled={
                  switchingWarehouse ||
                  deleteConfirmInput.trim() !== deleteTargetWh.name.trim()
                }
                onClick={() => void handleConfirmDeleteWarehouse()}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#ef4444] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#dc2626] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {switchingWarehouse ? "正在删除…" : "确认永久删除"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
