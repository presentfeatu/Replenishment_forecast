import { useState } from 'react';
import { Menu, X, ArrowUpRight, Sparkles } from 'lucide-react';
import type { PageView } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface NavbarProps {
  currentView: PageView;
  onNavigate: (view: PageView) => void;
  onQuickContact: () => void;
}

const VIEW_TABS: { value: PageView; label: string; sub: string }[] = [
  { value: 'overview', label: '项目总览', sub: 'Overview' },
  { value: 'demand', label: '需求方视角', sub: 'For Retailers' },
  { value: 'investor', label: '生态与资本', sub: 'Partners & Capital' },
];

export function Navbar({ currentView, onNavigate, onQuickContact }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#29292e] bg-[#161618]/90 backdrop-blur-md">
      <div className="flex h-14 w-full items-center justify-between gap-4 px-5 sm:px-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          className="flex shrink-0 items-center gap-2.5 text-left"
        >
          <span className="grid h-4 w-4 shrink-0 grid-cols-2 gap-[2px] p-[1px]">
            <span className="rounded-[1px] bg-[#ececee]" />
            <span className="rounded-[1px] bg-[#ceff00]" />
            <span className="rounded-[1px] bg-[#4d4d55]" />
            <span className="rounded-[1px] bg-[#ececee]" />
          </span>
          <div className="flex items-center gap-2 font-mono text-[15px] font-bold tracking-tight text-[#ececee]">
            <span>
              Fresh<span className="text-[#ceff00]">Cast</span>
            </span>
            <span className="hidden border-l border-[#29292e] pl-2 font-sans text-xs font-medium text-[#a0a0a8] sm:inline">
              {SITE_CONFIG.brand.zhName}
            </span>
          </div>
        </button>

        {/* Editorial hierarchy nav: primary Overview + divider + peer perspective views */}
        <nav
          className="hidden items-center gap-1 md:inline-flex"
          aria-label="页面导航"
        >
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className={`relative whitespace-nowrap rounded-[6px] px-3 py-1.5 text-[13px] font-semibold transition-colors ${
              currentView === 'overview'
                ? 'text-[#ececee]'
                : 'text-[#a0a0a8] hover:text-[#ececee]'
            }`}
          >
            项目总览
            {currentView === 'overview' && (
              <span className="absolute right-3 bottom-0 left-3 h-[2px] rounded-full bg-[#ceff00]" />
            )}
          </button>

          <span className="mx-1.5 h-3.5 w-px bg-[#29292e]" aria-hidden="true" />

          <div className="inline-flex items-center gap-0.5 rounded-[7px] bg-[#1d1d20]/70 p-0.5">
            {VIEW_TABS.filter((t) => t.value !== 'overview').map((tab) => {
              const active =
                currentView === tab.value || (currentView === 'bp' && tab.value === 'investor');
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onNavigate(tab.value)}
                  className={`relative whitespace-nowrap rounded-[5px] px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#26262a] text-[#ececee]'
                      : 'text-[#82828b] hover:text-[#ececee]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#ceff00]" />
                    )}
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            type="button"
            onClick={onQuickContact}
            className="whitespace-nowrap rounded-[7px] px-2.5 py-1.5 text-xs font-medium text-[#a0a0a8] transition-colors hover:bg-[#1d1d20] hover:text-[#ececee]"
          >
            预约对接
          </button>
          <a
            href={SITE_CONFIG.contact.workbenchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[#ceff00] px-3.5 py-1.5 text-xs font-bold text-[#161618] ring-2 ring-[#ceff00]/15 transition-all hover:bg-[#d9ff33] hover:ring-[#ceff00]/30"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>试跑 AI 工作台</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[#29292e] bg-[#1d1d20] text-[#ececee] md:hidden"
          aria-label="打开菜单"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#29292e] bg-[#161618] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {VIEW_TABS.map((tab) => {
              const active = currentView === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onNavigate(tab.value);
                  }}
                  className={`flex items-center justify-between rounded-[8px] border px-3.5 py-2.5 text-xs font-medium ${
                    active
                      ? 'border-[#ceff00] bg-[#ceff00] font-semibold text-[#161618]'
                      : 'border-[#29292e] bg-[#1d1d20] text-[#ececee]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10px] opacity-70">{tab.sub}</span>
                </button>
              );
            })}
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onQuickContact();
                }}
                className="flex items-center justify-center rounded-[8px] border border-[#29292e] bg-[#1d1d20] py-2 text-xs font-medium text-[#ececee]"
              >
                预约对接
              </button>
              <a
                href={SITE_CONFIG.contact.workbenchUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-[8px] bg-[#ceff00] py-2 text-xs font-bold text-[#161618] ring-2 ring-[#ceff00]/15"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>试跑 AI 工作台</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
