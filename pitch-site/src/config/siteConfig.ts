/**
 * 鲜算补货（FreshCast）商业计划网站集中配置文件
 * 上线前只需修改本文件中的占位信息（联系方式、定价、融资诉求等），1 分钟即可完成个性化替换。
 */
const viteEnv = (
  import.meta as unknown as { env?: Record<string, string | undefined> }
).env;
const API_BASE_URL = (
  viteEnv?.VITE_API_BASE_URL || 'http://localhost:3000'
).replace(/\/$/, '');

export const SITE_CONFIG = {
  brand: {
    zhName: '鲜算补货',
    enName: 'FreshCast',
    tagline: '区域连锁与闪电仓的平权版 AI 副店长',
    subTagline: 'OPC HACKATHON 2026 · M1-03 // COMMERCIAL PLAN · 最佳商业潜力奖',
    teamName: 'FreshCast 鲜算补货',
    domainHint: 'freshcast.cn',
  },

  /** 首批免费试点店铺招募进度（后续有新店报名直接改 enrolledSlots 即可） */
  pilotProgram: {
    totalSlots: 10,
    enrolledSlots: 0,
    freeTrialDays: 30,
  },

  /** 联系方式与可选表单中转端点（请上线前替换为真实信息） */
  contact: {
    wechatId: 'Reason20230106',
    email: 'wangziyang192@gmail.com', // TODO: 替换为你的真实邮箱
    phoneDisplay: '13514518630（预约后提供直联）',
    city: '海南（海口/三亚样本试点）· 全国可远程接入',
    /**
     * 预约表单自动提交端点（默认直连主站工作台 /api/trial-requests，进入 /admin 审核队列）。
     * 生产部署时通过环境变量 VITE_API_BASE_URL 指向你的工作台域名即可。
     */
    leadEndpointUrl: `${API_BASE_URL}/api/trial-requests`,
    pilotProgressUrl: `${API_BASE_URL}/api/pilot-progress`,
    workbenchUrl: API_BASE_URL,
    bpPdfUrl: '/FreshCast_BP_2026.pdf',
    bpPdfDownloadName: 'FreshCast_鲜算补货_商业计划书_2026.pdf',
  },

  /** 商业化定价梯队参数（同时被 ROI 测算器与商业模式板块复用） */
  pricing: {
    pilotWeeks: 4,
    singleStoreMonthly: 399, // 单店/单仓标准 SaaS 版（¥/店/月）
    chainStoreMonthly: 699, // 区域连锁专业版（¥/店/月，含多店协同与专用模型周训）
    chainThreshold: 10, // >= 10 家店自动按区域连锁专业版测算
    v2ComputeCostPerStore: 10, // V2 专用模型单店月算力成本上限（¥/店/月）
  },

  /** ROI 测算器默认参数与保守财务假设 */
  roiDefaults: {
    defaultStores: 10,
    defaultDailyRevenue: 8000, // 单店/单仓日均营收（元）
    defaultDailyWaste: 180, // 单店日均短保/鲜食报损额（元）
    defaultWasteReductionRate: 0.25, // 默认降损比例 25%（参考全球标杆 Afresh 实证上限）
    stockoutRecoveryRate: 0.015, // 防断货保守挽回营收比例 1.5%
    grossMarginRate: 0.28, // 便利店综合毛利率 28%（严格按毛利折算净利，不虚高）
    managerHoursSavedPerDay: 1.2, // 单店店长每日节省人工核算小时数
  },

  /** V1 vs V2 成本推演参数（基于公开 API 单价的千级 SKU 规模推演，非虚构实测） */
  v1v2Simulation: {
    skuBaseline: 1500,
    v1MonthlyCostMin: 180,
    v1MonthlyCostMax: 300,
    v2MonthlyCostMax: 10,
  },

  /** 投资人通道：当前阶段与融资/资源诉求（可按需修改） */
  financing: {
    stage: '种子轮 / 天使轮前（V1 已就绪，启动首批闪电仓 & 区域连锁影子试点）',
    targetFunding: '开放早期种子资金沟通（具体额度面议）',
    fundUsage:
      '40% 专用时序模型与台风/潮汐极端场景引擎研发 · 35% 首批 10–30 家闪电仓与本土连锁样板接入 · 25% POS 生态渠道拓展',
    strategicResourcesNeeded: [
      '海口/三亚或全国即时零售闪电仓仓主（1–30 仓，数据最干净的首批种子客户）',
      '10–100 家规模的本土区域便利店连锁 / 社区生鲜超市（鲜食短保专区降损试点）',
      '银豹、科脉、牵牛花等 POS 生态渠道引荐及关注垂直零售 AI 的早期投资人',
    ],
  },
} as const;
