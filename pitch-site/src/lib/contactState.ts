export type ContactRole = 'demand' | 'investor';

export const DEMAND_INTENTS = [
  '申请 4 周免费影子试点',
  '预约 15 分钟实机演示',
  '区域连锁试点与深度合作洽谈',
  'POS / 渠道生态挂载合作',
] as const;

export const INVESTOR_INTENTS = [
  '获取完整商业计划书（BP）与调研报告',
  '预约创始人深度交流与实机演示',
  '种子轮 / 天使轮投资意向沟通',
  '引荐便利店连锁试点或 POS 渠道资源',
] as const;

export const DEFAULT_SCALE_BY_ROLE: Record<ContactRole, string> = {
  demand: '10–50 家门店',
  investor: '种子轮 / 早期天使',
};

export interface ContactFormCoreState {
  role: ContactRole;
  scaleOrStage: string;
  intent: string;
}

export interface ContactPrefillRequest {
  id: number;
  role?: ContactRole;
  scaleOrStage?: string;
  intent?: string;
}

export function applyRoleSwitch(
  current: ContactFormCoreState,
  nextRole: ContactRole,
): ContactFormCoreState {
  if (current.role === nextRole) {
    return current;
  }
  const validIntents: readonly string[] =
    nextRole === 'demand' ? DEMAND_INTENTS : INVESTOR_INTENTS;
  return {
    role: nextRole,
    scaleOrStage: DEFAULT_SCALE_BY_ROLE[nextRole],
    intent: validIntents.includes(current.intent) ? current.intent : validIntents[0],
  };
}

export function applyPrefillRequest(
  current: ContactFormCoreState,
  req: ContactPrefillRequest,
): ContactFormCoreState {
  const targetRole = req.role ?? current.role;
  const switched =
    targetRole !== current.role ? applyRoleSwitch(current, targetRole) : current;
  const validIntents: readonly string[] =
    targetRole === 'demand' ? DEMAND_INTENTS : INVESTOR_INTENTS;

  return {
    role: targetRole,
    scaleOrStage: req.scaleOrStage !== undefined ? req.scaleOrStage : switched.scaleOrStage,
    intent:
      req.intent !== undefined && validIntents.includes(req.intent)
        ? req.intent
        : switched.intent,
  };
}
