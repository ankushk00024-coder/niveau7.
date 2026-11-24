"use client";

import { cn } from "@/lib/cn";

export function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
      <div className="mb-3 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
        <span className="text-teal">{icon}</span> {title}
      </div>
      {children}
    </div>
  );
}

export function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string, string][] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, label, sub]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v} className={cn("rounded-2xl border-2 px-2.5 py-2.5 text-left transition", value === v ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy hover:border-navy/20")}>
          <span className="block text-[14px] font-semibold">{label}</span>
          <span className={cn("block text-[11px] leading-tight", value === v ? "text-white/65" : "text-slate-ink")}>{sub}</span>
        </button>
      ))}
    </div>
  );
}
