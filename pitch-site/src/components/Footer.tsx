import type { PageView } from '../types/audience';
import { SITE_CONFIG } from '../config/siteConfig';

interface FooterProps {
  onNavigate: (view: PageView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-[#29292e] bg-[#161618] py-4">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-4 text-xs text-[#82828b] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <span className="font-mono font-bold text-[#ececee]">
            Fresh<span className="text-[#ceff00]">Cast</span> · {SITE_CONFIG.brand.zhName}
          </span>
          <span className="hidden text-[#29292e] sm:inline">|</span>
          <span>{SITE_CONFIG.brand.tagline}</span>
        </div>
        <div className="flex flex-wrap items-center gap-4 font-mono">
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hover:text-[#ceff00]"
          >
            项目总览
          </button>
          <button
            type="button"
            onClick={() => onNavigate('demand')}
            className="hover:text-[#ceff00]"
          >
            需求方视角
          </button>
          <button
            type="button"
            onClick={() => onNavigate('investor')}
            className="hover:text-[#ceff00]"
          >
            生态与资本
          </button>
        </div>
      </div>
    </footer>
  );
}
