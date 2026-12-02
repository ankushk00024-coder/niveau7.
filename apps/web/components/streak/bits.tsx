"use client";

import { motion, useReducedMotion } from "motion/react";
import { Snowflake } from "lucide-react";
import type { DuoStreak, StreakDay } from "@/lib/engage/duo-streak";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/** The streak flame: solid brand colours (Signal Red outer, gold core). Grey when today isn't done yet. */
export function Flame({ size = 64, lit = true, className }: { size?: number; lit?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 80" width={size} height={(size * 80) / 64} className={className} aria-hidden>
      <path
        d="M32 2c4 12 18 20 22 36 5 20-8 40-22 40S5 66 10 46c3-11 10-15 12-26 6 6 7 12 6 18 6-8 8-20 4-36Z"
        fill={lit ? "#F91D27" : "#C9D2E3"}
      />
      <path d="M32 40c3 7 11 11 11 21 0 9-5 15-11 15s-11-6-11-15c0-6 4-9 6-14 2 3 3 6 3 9 3-4 4-9 2-16Z" fill={lit ? "#F2B705" : "#E3E9F2"} />
    </svg>
  );
}

const WD = { en: ["M", "T", "W", "T", "F", "S", "S"], fr: ["L", "M", "M", "J", "V", "S", "D"] };

/** This week, Monday first: a flame on each practised day, a snowflake on a frozen day. */
export function WeekRow({ s, dark = false }: { s: DuoStreak; dark?: boolean }) {
  const { locale } = useI18n();
  const week = s.calendar.slice(-7);
  return (
    <ol className="grid grid-cols-7 gap-1.5" aria-label={locale === "fr" ? "Cette semaine" : "This week"}>
      {week.map((d, i) => (
        <li key={d.day} className="flex flex-col items-center gap-1.5">
          <span className={cn("text-[12px] font-bold", dark ? "text-white/70" : "text-slate-ink", d.day === s.today && (dark ? "text-white" : "text-navy"))}>{WD[locale][i]}</span>
          <DayDot d={d} today={d.day === s.today} dark={dark} />
        </li>
      ))}
    </ol>
  );
}

function DayDot({ d, today, dark }: { d: StreakDay; today: boolean; dark: boolean }) {
  const label = d.practiced ? "practised" : d.frozen ? "streak freeze used" : d.future ? "" : "missed";
  return (
    <span
      title={`${d.day}${label ? ` · ${label}` : ""}`}
      className={cn(
        "grid h-9 w-9 place-items-center rounded-full",
        d.practiced ? "bg-maple-400" : d.frozen ? "bg-[#DDEBFF]" : dark ? "bg-white/10" : "bg-mist",
        today && !d.practiced && (dark ? "ring-2 ring-white/70" : "ring-2 ring-navy/40"),
      )}
    >
      {d.practiced ? <Flame size={15} /> : d.frozen ? <Snowflake size={16} className="text-[#1f6fd1]" /> : null}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Six weeks, Monday first. */
export function StreakCalendar({ s }: { s: DuoStreak }) {
  const { locale } = useI18n();
  const months = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { month: "long", year: "numeric" });
  const first = s.calendar[0].day;
  const last = s.today;
  const label = `${months.format(new Date(`${first}T12:00:00`))} – ${months.format(new Date(`${last}T12:00:00`))}`;
  return (
    <div>
      <div className="mb-3 text-[13px] font-bold text-slate-ink">{label}</div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WD[locale].map((w, i) => (
          <span key={i} className="text-[11px] font-bold text-slate-ink">
            {w}
          </span>
        ))}
        {s.calendar.map((d) => (
          <span
            key={d.day}
            title={d.day}
            className={cn(
              "mx-auto grid h-8 w-8 place-items-center rounded-full text-[12px] font-bold",
              d.future ? "text-slate-ink/40" : d.practiced ? "bg-maple-400 text-white" : d.frozen ? "bg-[#DDEBFF] text-[#1f4e9e]" : "text-navy",
              d.day === s.today && !d.practiced && "ring-2 ring-navy/40",
            )}
          >
            {Number(d.day.slice(8))}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-slate-ink">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-maple-400" /> {locale === "fr" ? "Jour pratiqué" : "Practised"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#DDEBFF]" /> {locale === "fr" ? "Protection utilisée" : "Freeze used"}
        </span>
      </div>
    </div>
  );
}

/** Two freeze slots: filled = ready to protect a missed day. */
export function Freezes({ n }: { n: number }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2" role="img" aria-label={t({ en: `${n} of 2 streak freezes`, fr: `${n} protection${n > 1 ? "s" : ""} sur 2` })}>
      {[0, 1].map((i) => (
        <span key={i} className={cn("grid h-10 w-10 place-items-center rounded-2xl border-2", i < n ? "border-[#9cc4f5] bg-[#DDEBFF]" : "border-dashed border-mist bg-white")}>
          <Snowflake size={18} className={i < n ? "text-[#1f6fd1]" : "text-mist"} />
        </span>
      ))}
    </div>
  );
}

/** A number that counts up once (reduced motion: shows the final value). */
export function CountUp({ from, to, className }: { from: number; to: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span key={`${from}-${to}`} className={className} initial={reduce ? false : { y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}>
      {to}
    </motion.span>
  );
}
