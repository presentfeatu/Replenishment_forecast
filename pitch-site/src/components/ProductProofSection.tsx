import { useState } from 'react';
import { Database, Calculator, Bot, CheckCircle2, ArrowRight } from 'lucide-react';
import type { AudienceLens } from '../types/audience';

interface ProductProofSectionProps {
  lens: AudienceLens;
}

const ARCHITECTURE_LAYERS = [
  {
    id: 'layer1',
    step: 'LAYER // 01',
    icon: Database,
    title: '销售流水真驱动底座（零二次录入）',
    summary: '彻底移除静态销量常量，100% 由现有 POS / 闪电仓历史与新增流水实时聚合。',
    bullets: [
      '覆盖常温软饮、极短保鲜食、低温乳品、现制咖啡及闪电仓高周转 SKU',
      '实时维护在架库存、在途采购数、剩余保质期与历史报损台账',
      '支持行内秒改库存、录入新流水与盘点 CSV 批量校准（先治账实不符）',
    ],
  },
  {
    id: 'layer2',
    step: 'LAYER // 02',
    icon: Calculator,
    title: '银豹确定性补货引擎（Neurosymbolic 防套壳核心）',
    summary: '绝不让大模型瞎算箱数，所有核心采购箱规 100% 由可审计、可溯源的确定性公式算出。',
    bullets: [
      '极短保控量：保质期 ≤ 3 天按「近 3 日工作日均值 × 1.05」1 天滚动补货',
      '标准净缺口公式：预计需求 + 安全库存 − 在架 − 在途，按最小箱规向上取整',
      '在途防重拦截 + 全链路公式溯源，彻底破解“店长不信黑盒算法乱改单”顽疾',
    ],
  },
  {
    id: 'layer3',
    step: 'LAYER // 03',
    icon: Bot,
    title: 'DeepSeek 三步多 Agent + 受控场景副驾驶',
    summary: '让大模型专注突发语义推理、临期组合出清与 IM 触达，严守安全护栏。',
    bullets: [
      '三步协同：Agent 1 断货/报损归因 → Agent 2 临期组合套餐 → Agent 3 企微/飞书晨报',
      '自然语言场景副驾驶：解析“台风停航 / 演唱会 / 园区招聘会”，输出受控系数 [0.2×, 3.0×]',
      'Human-in-the-loop：先展示调参前后对比、店长人工采纳生效，断网自动降级本地规则',
    ],
  },
];

const DELIVERED_CASES = [
  {
    tag: 'D03 实机验证 · 在途防重',
    title: '农夫山泉 550ml · 自动省下 2 箱重复压仓',
    detail: '货架仅剩低水位，但引擎识别在途 48 件（2 箱），自动扣减净缺口拦截重复订货，守住门店现金流。',
    metric: '拦截 48 件重复订货',
  },
  {
    tag: 'V1 实机演示 · 零硬件出清',
    title: '低温酸奶 / 鲜食 · 20:00 动态折扣 + 早餐组合',
    detail: '无需改造电子价签，Agent 2 自动生成“晚间 7 折单品 + 高频咖啡减 2 元”策略并直推企微晨报。',
    metric: '零电子价签改造',
  },
  {
    tag: 'V1 实机演示 · 突发场景',
    title: '自然语言一句指令 · 秒级试算前后对比',
    detail: '输入“台风预警停航 2 天”或“明天园区万人招聘会”，副驾驶定向输出受控系数与增补箱数对比表。',
    metric: '[0.2×, 3.0×] 防幻觉钳制',
  },
];

export function ProductProofSection({ lens }: ProductProofSectionProps) {
  const [activeLayer, setActiveLayer] = useState(ARCHITECTURE_LAYERS[1].id);
  const current =
    ARCHITECTURE_LAYERS.find((l) => l.id === activeLayer) ?? ARCHITECTURE_LAYERS[0];

  return (
    <section id="product-proof" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              02 // DELIVERED V1 ARCHITECTURE PROOF
            </span>
            {lens !== 'all' && (
              <span className="rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2 py-0.5 font-mono text-[11px] text-[#22c55e]">
                非 PPT 概念 · V1 代码已跑通
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            不是空谈概念：V1 确定性算账 + 多 Agent 闭环已可现场实操
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            采用与国际巨头 o9 Solutions 同频的 <strong className="text-[#ececee]">Neurosymbolic AI（神经符号 AI）</strong> 分层设计——确定性公式扛算账底线，大模型扛突发语义与经营建议，彻底杜绝“AI 幻觉瞎下单”。
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {ARCHITECTURE_LAYERS.map((layer) => {
              const Icon = layer.icon;
              const isSelected = layer.id === activeLayer;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayer(layer.id)}
                  className={`w-full rounded-[12px] border p-5 text-left transition-colors ${
                    isSelected
                      ? 'border-[#ceff00] bg-[#232327]'
                      : 'border-[#29292e] bg-[#1d1d20] hover:border-[#383840] hover:bg-[#232327]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-[11px] font-semibold ${
                        isSelected ? 'text-[#ceff00]' : 'text-[#82828b]'
                      }`}
                    >
                      {layer.step}
                    </span>
                    <Icon
                      className={`h-4 w-4 ${isSelected ? 'text-[#ceff00]' : 'text-[#82828b]'}`}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#ececee]">{layer.title}</h3>
                    <ArrowRight
                      className={`h-4 w-4 shrink-0 transition-transform ${
                        isSelected ? 'translate-x-0.5 text-[#ceff00]' : 'text-[#4d4d55]'
                      }`}
                    />
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">{layer.summary}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8 lg:col-span-7">
            <div>
              <div className="inline-flex items-center gap-2 rounded-[6px] border border-[#29292e] bg-[#161618] px-3 py-1 font-mono text-xs text-[#ceff00]">
                <span>{current.step}</span>
                <span className="text-[#4d4d55]">/</span>
                <span className="text-[#a0a0a8]">ENGINEERING SPEC</span>
              </div>
              <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#ececee]">
                {current.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#a0a0a8]">{current.summary}</p>
              <ul className="mt-6 space-y-3.5">
                {current.bullets.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#ececee]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ceff00]" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 border-t border-[#29292e] pt-4 font-mono text-xs text-[#82828b]">
              GUARDRAIL: 所有 AI 调参均受安全上下界钳制、支持无 Key 优雅降级；浏览器会话级隔离保证多评委/多门店并发演示零串台。
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-[12px] border border-[#29292e] bg-[#29292e] md:grid-cols-3">
          {DELIVERED_CASES.map((item) => (
            <div key={item.title} className="bg-[#1d1d20] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#82828b]">{item.tag}</span>
                <span className="rounded-[4px] border border-[#ceff00]/30 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                  {item.metric}
                </span>
              </div>
              <h4 className="mt-3 text-sm font-semibold text-[#ececee]">{item.title}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-[#a0a0a8]">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
