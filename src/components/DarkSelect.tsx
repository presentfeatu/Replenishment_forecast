"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface DarkSelectOption {
  value: string;
  label: string;
  badge?: string;
}

interface DarkSelectProps {
  value: string;
  options: DarkSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
  size?: "sm" | "md";
  placement?: "bottom" | "top";
  className?: string;
  menuClassName?: string;
}

export function DarkSelect({
  value,
  options,
  onChange,
  disabled = false,
  placeholder = "请选择",
  size = "md",
  placement = "bottom",
  className = "",
  menuClassName = "",
}: DarkSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const heightClass = size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-xs";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`gd-input flex w-full items-center justify-between gap-2 text-left transition disabled:opacity-50 ${heightClass} ${
          open ? "border-[#ceff00]" : ""
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <span className="truncate font-medium text-[#ececee]">
            {selected ? selected.label : placeholder}
          </span>
          {selected?.badge && (
            <span className="shrink-0 rounded bg-[#232327] px-1.5 py-0.5 font-mono text-[10px] text-[#82828b]">
              {selected.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#82828b] transition-transform duration-150 ${
            open ? "rotate-180 text-[#ceff00]" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute right-0 left-0 z-50 max-h-64 overflow-y-auto rounded-[10px] border border-[#383840] bg-[#1d1d20] p-1 ${
            placement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } ${menuClassName}`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-[7px] px-2.5 py-2 text-left text-xs transition ${
                  active
                    ? "bg-[#ceff00]/12 text-[#ececee]"
                    : "text-[#a0a0a8] hover:bg-[#232327] hover:text-[#ececee]"
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <span className="truncate font-medium">{opt.label}</span>
                  {opt.badge && (
                    <span className="shrink-0 rounded bg-[#161618] px-1.5 py-0.5 font-mono text-[10px] text-[#82828b]">
                      {opt.badge}
                    </span>
                  )}
                </span>
                {active && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#ceff00]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
