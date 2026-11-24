"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/cn";

export const inputCls =
  "h-12 w-full rounded-xl border border-navy/10 bg-white px-4 text-[15px] text-navy outline-none transition placeholder:text-slate-ink/50 focus:border-teal/50 focus:ring-4 focus:ring-teal/10";

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-navy">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-[12px] text-slate-ink">{hint}</p>}
    </div>
  );
}

/** Pill segmented control with a sliding indicator. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = "md",
  ariaLabel,
}: {
  value: T;
  options: readonly { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex rounded-xl bg-navy/[0.05] p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn("relative flex-1 rounded-lg font-medium transition-colors", size === "sm" ? "px-2 py-1.5 text-[12.5px]" : "px-3 py-2.5 text-[13.5px]", on ? "text-white" : "text-navy/60 hover:text-navy")}
          >
            {on && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-lg bg-navy shadow-sm" transition={{ type: "spring", stiffness: 450, damping: 34 }} />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Stepper({ value, min, max, step = 1, onChange, format, ariaLabel }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => ReactNode; ariaLabel: string }) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <div className="flex h-12 items-center justify-between rounded-xl border border-navy/10 bg-white px-1.5" role="group" aria-label={ariaLabel}>
      <button type="button" aria-label="Decrease" disabled={value <= min} onClick={() => onChange(clamp(value - step))} className="grid h-9 w-9 place-items-center rounded-lg text-navy transition hover:bg-navy/[0.05] disabled:opacity-30">
        <Minus size={16} />
      </button>
      <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-mono text-[15px] font-semibold tabular-nums text-navy" aria-live="polite">
        {format ? format(value) : value}
      </motion.span>
      <button type="button" aria-label="Increase" disabled={value >= max} onClick={() => onChange(clamp(value + step))} className="grid h-9 w-9 place-items-center rounded-lg text-navy transition hover:bg-navy/[0.05] disabled:opacity-30">
        <Plus size={16} />
      </button>
    </div>
  );
}

export function Switch({ on, onChange, label, hint, icon }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; icon?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 text-left">
      {icon && <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors", on ? "bg-teal/10 text-teal" : "bg-navy/[0.05] text-slate-ink")}>{icon}</span>}
      <span className="flex-1">
        <span className="block text-[14px] font-medium text-navy">{label}</span>
        {hint && <span className="block text-[12.5px] leading-snug text-slate-ink">{hint}</span>}
      </span>
      <span className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300", on ? "bg-teal" : "bg-navy/15")}>
        <motion.span className="absolute top-1 h-5 w-5 rounded-full bg-white shadow" animate={{ left: on ? 24 : 4 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} />
      </span>
    </button>
  );
}

/** Large selectable card used in onboarding. */
export function ChoiceCard({ selected, onClick, title, sub, icon, accent = "maple" }: { selected: boolean; onClick: () => void; title: string; sub?: string; icon?: ReactNode; accent?: "maple" | "teal" | "gold" | "mint" }) {
  const ring = { maple: "border-maple shadow-[0_10px_30px_-12px_rgba(200,16,46,0.45)]", teal: "border-teal shadow-[0_10px_30px_-12px_rgba(42,111,151,0.45)]", gold: "border-gold shadow-[0_10px_30px_-12px_rgba(246,196,83,0.6)]", mint: "border-mint shadow-[0_10px_30px_-12px_rgba(52,211,153,0.5)]" }[accent];
  const bg = { maple: "bg-maple", teal: "bg-teal", gold: "bg-gold", mint: "bg-mint" }[accent];
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      aria-pressed={selected}
      className={cn("relative flex w-full items-center gap-4 rounded-2xl border-2 bg-white p-4 text-left transition-colors sm:p-5", selected ? ring : "border-navy/[0.07] hover:border-navy/20")}
    >
      {icon && <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors", selected ? `${bg} text-white` : "bg-navy/[0.05] text-navy")}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-semibold text-navy">{title}</span>
        {sub && <span className="mt-0.5 block text-[13px] leading-snug text-slate-ink">{sub}</span>}
      </span>
      <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors", selected ? `${bg} border-transparent` : "border-navy/15")}>
        {selected && (
          <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} viewBox="0 0 24 24" className="h-3.5 w-3.5 text-white" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </motion.svg>
        )}
      </span>
    </motion.button>
  );
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-pressed={selected}
      className={cn("rounded-full border px-4 py-2 text-[13.5px] font-medium transition-colors", selected ? "border-navy bg-navy text-white" : "border-navy/10 bg-white text-navy hover:border-navy/30")}
    >
      {children}
    </motion.button>
  );
}
