import { Cpu, Sparkles, Activity } from 'lucide-react';
import type { AudienceLens } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface TechEvolutionSectionProps {
  lens: AudienceLens;
}

export function TechEvolutionSection({ lens }: TechEvolutionSectionProps) {
  const { skuBaseline, v1MonthlyCostMin, v1MonthlyCostMax, v2MonthlyCostMax } =
    SITE_CONFIG.v1v2Simulation;

  const thousandStoreMinWan = Math.round((v1MonthlyCostMin * 1000) / 10000);
  const thousandStoreMaxWan = Math.round((v1MonthlyCostMax * 1000) / 10000);

  return (
    <section id="tech-evolution" className="border-b border-[#29292e] bg-[#161618] py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-widest text-[#ceff00]">
              05 // DUAL-ENGINE MOAT & COST EVOLUTION
            </span>
            {lens === 'investor' && (
              <span className="rounded-[4px] border border-[#ceff00]/40 bg-[#ceff00]/10 px-2 py-0.5 font-mono text-[11px] text-[#ceff00]">
                反套壳核心护城河
              </span>
            )}
          </div>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[#ececee] sm:text-4xl">
            清醒避开 Token 黑洞：从 V1 冷启动演进至「ML + LLM 双引擎」
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#a0a0a8] sm:text-base">
            很多 AI 零售项目死在千店规模下的 Token 账单与黑盒幻觉。V1 用确定性公式 + LLM 跑通冷启动闭环；拿到闪电仓与试点门店真实流水后，立即切换为<strong className="text-[#ececee]">专用时序模型扛 99% 日算 + LLM 专注 1% 突发语义</strong>。
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-[4px] bg-[#ceff00] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#161618]">
                PRIMARY ENGINE // 扛起 99% 高频日算
              </span>
              <Cpu className="h-5 w-5 text-[#ceff00]" />
            </div>
            <h3 className="mt-4 text-xl font-semibold text-[#ececee]">
              专用时序预测模型（LightGBM / Prophet）
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#a0a0a8]">
              <li>
                • <strong className="text-[#ececee]">零 Token 消耗</strong>：轻量云端/本地推理，支撑闪电仓 3,000–5,000 SKU 毫秒级日算，单店月成本 &lt; ¥{v2MonthlyCostMax}。
              </li>
              <li>
                • <strong className="text-[#ececee]">可量化、可回测</strong>：直接学习 POS 历史流水、星期、节假日、气温与价格弹性，严格追踪 MAPE 误差收敛。
              </li>
              <li>
                • <strong className="text-[#ececee]">单店数据飞轮</strong>：按周自动重训，越用越懂周边写字楼/酒店/社区客群习惯，形成真实数据壁垒。
              </li>
            </ul>
          </div>

          <div className="rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-[4px] border border-[#22c55e]/40 bg-[#22c55e]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#22c55e]">
                COPILOT LAYER // 专注 1% 突发语义
              </span>
              <Sparkles className="h-5 w-5 text-[#22c55e]" />
            </div>
            <h3 className="mt-4 text-xl font-semibold text-[#ececee]">
              LLM 语义副驾驶（低频按需调用）
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#a0a0a8]">
              <li>
                • <strong className="text-[#ececee]">Token 成本骤降 90%+</strong>：不再输入海量原始流水，仅处理异常汇总与店长自然语言指令。
              </li>
              <li>
                • <strong className="text-[#ececee]">专治极端非线性盲区</strong>：联动台风路径、琼州海峡停复航公告、演唱会/展会等历史数据里没有的突发事件。
              </li>
              <li>
                • <strong className="text-[#ececee]">人性化经营触达</strong>：把冰冷的预测数字翻译成店长秒懂的断货归因、临期套餐与企微晨报。
              </li>
            </ul>
          </div>
        </div>

        {/* V1 vs V2 成本与能力演进可视化对照 */}
        <div className="mt-4 rounded-[12px] border border-[#29292e] bg-[#1d1d20] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-2 border-b border-[#29292e] pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#ceff00]" />
              <h3 className="font-mono text-sm font-semibold text-[#ececee]">
                COST & CAPABILITY BENCHMARK // 规模化推理成本演进
              </h3>
            </div>
            <span className="font-mono text-[11px] text-[#82828b]">
              * 成本项为基于公开 API 单价的 {skuBaseline.toLocaleString('zh-CN')} SKU 规模推演（非虚构实测）
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
                  <span className="text-[#a0a0a8]">
                    若强行用纯 LLM 按日算 {skuBaseline} SKU（套壳坑）
                  </span>
                  <span className="shrink-0 font-mono tabular-nums font-semibold text-[#f59e0b]">
                    约 ¥{v1MonthlyCostMin}–¥{v1MonthlyCostMax} / 店 / 月
                  </span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-[4px] bg-[#26262a]">
                  <div className="h-full w-[92%] bg-[#f59e0b]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#82828b]">
                  千店规模下仅 Token 账单即达 {thousandStoreMinWan}–{thousandStoreMaxWan} 万/月，直接吃光软件毛利。
                </p>
              </div>

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
                  <span className="font-semibold text-[#ececee]">
                    鲜算 V2 双引擎（专用时序主算 + LLM 低频副驾驶）
                  </span>
                  <span className="shrink-0 font-mono tabular-nums font-semibold text-[#ceff00]">
                    &lt; ¥{v2MonthlyCostMax} / 店 / 月
                  </span>
                </div>
                <div className="mt-2 h-3 w-full overflow-hidden rounded-[4px] bg-[#26262a]">
                  <div className="h-full w-[5%] min-w-[20px] bg-[#ceff00]" />
                </div>
                <p className="mt-1.5 text-[11px] text-[#82828b]">
                  单店边际算力成本下降 90%+，稳守 80%+ 纯软件 SaaS 高毛利率。
                </p>
              </div>
            </div>

            <div className="overflow-x-auto lg:col-span-6">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#29292e] font-mono text-[11px] uppercase text-[#82828b]">
                    <th className="pb-2.5 font-medium">演进维度</th>
                    <th className="pb-2.5 font-medium">V1 冷启动（已交付）</th>
                    <th className="pb-2.5 font-semibold text-[#ceff00]">V2 规模化（试点后）</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#29292e] text-[#a0a0a8]">
                  <tr>
                    <td className="py-2.5 font-medium text-[#ececee]">SKU 承载上限</td>
                    <td className="py-2.5">百级核心 SKU 试点</td>
                    <td className="py-2.5 font-medium text-[#ececee]">5,000+ SKU 毫秒级日算</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium text-[#ececee]">准确率验证</td>
                    <td className="py-2.5">待 Phase 1 影子实测</td>
                    <td className="py-2.5 font-medium text-[#ececee]">周级 MAPE 量化收敛</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-medium text-[#ececee]">极端场景应对</td>
                    <td className="py-2.5">天气 + 自然语言副驾驶</td>
                    <td className="py-2.5 font-medium text-[#ececee]">台风停航/潮汐自动触发</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
