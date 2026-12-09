import { SITE_CONFIG } from '../config/siteConfig.ts';

export interface LeadFormPayload {
  role: 'demand' | 'investor';
  name: string;
  organization: string;
  scaleOrStage: string;
  posSystem?: string;
  intent: string;
  contact: string;
  notes?: string;
}

export function formatLeadSummary(payload: LeadFormPayload): string {
  const roleLabel =
    payload.role === 'demand'
      ? '需求提出方 / 门店与连锁负责人'
      : '投资人 / 产业生态合作方';

  const lines: string[] = [
    `【${SITE_CONFIG.brand.zhName} · ${SITE_CONFIG.brand.enName} 合作对接意向单】`,
    `角色类型：${roleLabel}`,
    `联系人：${payload.name.trim() || '未填写'}`,
    `机构 / 企业：${payload.organization.trim() || '未填写'}`,
    `${payload.role === 'demand' ? '门店规模' : '关注阶段'}：${payload.scaleOrStage.trim() || '未填写'}`,
  ];

  if (payload.role === 'demand' && payload.posSystem?.trim()) {
    lines.push(`当前 POS / 收银系统：${payload.posSystem.trim()}`);
  }

  lines.push(`核心意向：${payload.intent.trim() || '未填写'}`);
  lines.push(`联系方式：${payload.contact.trim() || '未填写'}`);

  if (payload.notes?.trim()) {
    lines.push(`补充说明：${payload.notes.trim()}`);
  }

  return lines.join('\n');
}

export function buildMailtoUrl(email: string, payload: LeadFormPayload): string {
  const subjectPrefix =
    payload.role === 'demand' ? '影子试点与演示对接' : '项目融资与深度交流';
  const subject = `[${SITE_CONFIG.brand.zhName}] ${subjectPrefix} - ${payload.organization.trim() || payload.name.trim() || '合作咨询'}`;
  const body = formatLeadSummary(payload);
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
