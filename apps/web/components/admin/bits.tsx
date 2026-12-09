"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { AgentRunStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[1.5rem] font-semibold sm:text-[1.75rem] tracking-[-0.02em] text-navy">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-slate-ink">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Kpi({ label, value, hint, tone = "navy", i = 0 }: { label: string; value: ReactNode; hint?: string; tone?: "navy" | "maple" | "teal" | "mint" | "gold"; i?: number }) {
  const bar = { navy: "bg-navy", maple: "bg-maple", teal: "bg-teal", mint: "bg-mint", gold: "bg-gold" }[tone];
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="relative min-w-0 overflow-hidden rounded-2xl border border-navy/[0.06] bg-white p-3.5 sm:p-5">
      <span className={cn("absolute left-0 top-4 h-7 w-1 rounded-r sm:top-5 sm:h-8", bar)} />
      <div className="text-[12px] font-medium leading-tight text-slate-ink">{label}</div>
      <div className="mt-1.5 truncate font-mono text-[1.3rem] font-semibold tabular-nums text-navy sm:mt-2 sm:text-[1.7rem]">{value}</div>
      {hint && <div className="mt-1 text-[11.5px] leading-snug text-slate-ink sm:text-[12px]">{hint}</div>}
    </motion.div>
  );
}

const STATUS_STYLE: Record<AgentRunStatus, string> = {
  ok: "bg-mint/15 text-emerald-800",
  retried: "bg-gold/20 text-amber-700",
  fallback: "bg-teal/15 text-teal",
  timeout: "bg-maple/10 text-maple",
  invalid_output: "bg-maple/10 text-maple",
  error: "bg-maple/15 text-maple",
  over_budget: "bg-teal-400/15 text-[#6d5bd0]",
};
export function StatusPill({ s }: { s: AgentRunStatus }) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 font-mono text-[11px] font-medium", STATUS_STYLE[s])}>{s}</span>;
}

export function Sparkline({ values, color = "#2a6f97", className }: { values: number[]; color?: string; className?: string }) {
  const max = Math.max(...values, 1);
  const w = 120;
  const h = 32;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / max) * (h - 4) - 2}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-8 w-28", className)} preserveAspectRatio="none">
      <motion.polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
    </svg>
  );
}

export function fmtAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
