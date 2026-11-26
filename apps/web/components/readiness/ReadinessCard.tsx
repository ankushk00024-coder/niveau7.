"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarClock, Lock, Radar, Target } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { SKILL_LABEL, formatDate } from "@/lib/goals";
import type { ReadinessInfo } from "@/lib/types";
import { cn } from "@/lib/cn";

export const BAND_COPY = {
  ready: { en: "Ready to book", fr: "Prêt à réserver", cls: "bg-mint/20 text-emerald-300", light: "bg-mint/15 text-emerald-700", stroke: "#34d399" },
  close: { en: "Close", fr: "Presque", cls: "bg-gold/20 text-gold", light: "bg-gold/20 text-[#9a6b00]", stroke: "#f6c453" },
  not_yet: { en: "Not yet", fr: "Pas encore", cls: "bg-maple/25 text-maple-300", light: "bg-maple/10 text-maple", stroke: "#ff4458" },
} as const;

export function ReadinessCard({ dark = false, className }: { dark?: boolean; className?: string }) {
  const { t, locale } = useI18n();
  const [r, setR] = useState<ReadinessInfo | null>(null);
  const tracked = useRef(false);
  useEffect(() => {
    data.getReadiness().then((x) => {
      setR(x);
      if (!tracked.current && x.band) {
        tracked.current = true;
        data.track({ name: "readiness_viewed", props: { band: x.band } });
      }
    });
  }, []);

  const base = dark ? "bg-white/[0.05] ring-1 ring-white/10 text-white" : "border border-navy/[0.06] bg-white text-navy";
  if (!r) return <div className={cn("h-48 animate-pulse rounded-[24px]", dark ? "bg-white/[0.04]" : "bg-white", className)} />;

  const R = 46;
  const C = 2 * Math.PI * R;
  const sub = dark ? "text-white/60" : "text-slate-ink";

  if (!r.complete)
    return (
      <section className={cn("rounded-[24px] p-5", base, className)} data-testid="readiness-card">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] opacity-70">
          <Target size={13} /> {t({ en: "Readiness score", fr: "Score de préparation" })}
        </div>
        <div className="mt-3 flex items-start gap-3">
          <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", dark ? "bg-white/10" : "bg-light")}>
            <Lock size={18} />
          </span>
          <div>
            <div className="font-semibold">{t({ en: "Unlocks with all four skills", fr: "Se débloque avec les quatre compétences" })}</div>
            <p className={cn("mt-0.5 text-[13px]", sub)}>
              {t({ en: "Still to measure: ", fr: "Reste à mesurer : " })}
              {r.missing.map((s) => t(SKILL_LABEL[s])).join(", ")}.
            </p>
          </div>
        </div>
        <Link href="/app/diagnostic" className={cn("mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold", dark ? "bg-white text-ink-900" : "bg-navy text-white")}>
          <Radar size={14} /> {t({ en: "Finish the level test", fr: "Terminer le test de niveau" })}
        </Link>
      </section>
    );

  const pct = Math.round((r.value ?? 0) * 100);
  const b = BAND_COPY[r.band!];
  return (
    <section className={cn("rounded-[24px] p-5", base, className)} data-testid="readiness-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] opacity-70">
          <Target size={13} /> {t({ en: "Readiness score", fr: "Score de préparation" })}
        </div>
        <span className={cn("rounded-full px-3 py-1 text-[12px] font-semibold", dark ? b.cls : b.light)}>{t(b)}</span>
      </div>
      <div className="mt-4 flex items-center gap-5">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90">
            <circle cx="55" cy="55" r={R} fill="none" stroke={dark ? "rgba(255,255,255,0.08)" : "rgba(20,33,61,0.07)"} strokeWidth="10" />
            <motion.circle cx="55" cy="55" r={R} fill="none" stroke={b.stroke} strokeWidth="10" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - (r.value ?? 0)) }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <span className="font-display text-[2.1rem] leading-none" aria-label={`readiness ${pct}%`}>
              {pct}
              <span className="text-base opacity-60">%</span>
            </span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {r.per_skill.map((s, i) => (
            <div key={s.skill} className="flex items-center gap-2 text-[12px]">
              <span className={cn("w-[74px] shrink-0 truncate", s.skill === r.blocker ? "font-semibold" : sub)}>{t(SKILL_LABEL[s.skill])}</span>
              <span className={cn("h-1.5 flex-1 overflow-hidden rounded-full", dark ? "bg-white/10" : "bg-navy/[0.06]")}>
                <motion.span className={cn("block h-full rounded-full", s.skill === r.blocker ? "bg-maple-400" : "bg-gradient-to-r from-teal to-aqua")} initial={{ width: 0 }} animate={{ width: `${Math.round(s.p * 100)}%` }} transition={{ delay: 0.2 + i * 0.07, duration: 0.8 }} />
              </span>
              <span className={cn("w-9 text-right font-mono", sub)}>{Math.round(s.p * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
      <p className={cn("mt-4 text-[13px] leading-relaxed", sub)}>
        {r.blocker && (
          <>
            {t({ en: "Main blocker: ", fr: "Principal frein : " })}
            <span className={cn("font-semibold", dark ? "text-white" : "text-navy")}>{t(SKILL_LABEL[r.blocker])}</span>.{" "}
          </>
        )}
        {r.band !== "ready" &&
          (r.date_80 ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock size={13} className="shrink-0" />
              {t({ en: `At your pace, 80% around ${formatDate(r.date_80, locale)} (~${r.weeks_to_80} wk).`, fr: `À votre rythme, 80 % vers le ${formatDate(r.date_80, locale)} (~${r.weeks_to_80} sem.).` })}
            </span>
          ) : (
            t({ en: "80% isn’t in sight at the current pace — more hours on the blocker will move it.", fr: "80 % n’est pas en vue au rythme actuel — plus d’heures sur le frein le rapprochera." })
          ))}
        {r.band === "ready" && t({ en: "Every skill is likely at target. Time to pick a date.", fr: "Chaque compétence est probablement au niveau visé. Choisissez une date." })}
      </p>
      <Link href="/app/tools/booking" className={cn("mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold", dark ? "text-aqua" : "text-teal")}>
        {t({ en: "Booking Strategist", fr: "Stratège de réservation" })} <ArrowRight size={14} />
      </Link>
    </section>
  );
}
