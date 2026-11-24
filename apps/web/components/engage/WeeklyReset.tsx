"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, CalendarCheck, Flame, Sparkles, TrendingDown, TrendingUp, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { SKILL_LABEL, formatDate } from "@/lib/goals";
import type { WeeklyResetCard } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Monday summary card (also shown on Tuesday if missed). `?weekly=1` shows it any day. */
export function WeeklyReset() {
  const { t, locale } = useI18n();
  const [w, setW] = useState<WeeklyResetCard | null>(null);
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("weekly") === "1";
    const day = new Date().getDay();
    if (!forced && day !== 1 && day !== 2) return;
    data.getWeeklyReset().then((x) => {
      if (x.dismissed && !forced) return;
      if (!forced && x.active_days === 0 && !x.movement.length) return;
      setW(x);
      data.track({ name: "weekly_reset_viewed", props: { week: x.week_start } });
    });
  }, []);

  return (
    <AnimatePresence>
      {w && (
        <motion.section initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} className="relative overflow-hidden rounded-[26px] border border-teal/20 bg-gradient-to-br from-white via-white to-aqua/10 p-5 sm:p-6" data-testid="weekly-reset">
          <motion.div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br from-aqua/30 to-mint/20 blur-2xl" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 5, repeat: Infinity }} aria-hidden />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-teal">
                <CalendarCheck size={13} /> {t({ en: "Weekly reset", fr: "Bilan de la semaine" })}
              </div>
              <h3 className="mt-1 text-[1.35rem] font-semibold tracking-[-0.02em] text-navy">
                {t({ en: `Week of ${formatDate(w.week_start, locale, { month: "long", day: "numeric" })}`, fr: `Semaine du ${formatDate(w.week_start, locale, { month: "long", day: "numeric" })}` })}
              </h3>
            </div>
            <button
              onClick={async () => {
                await data.dismissWeeklyReset(w.week_start);
                setW(null);
              }}
              className="text-slate-ink hover:text-navy"
              aria-label={t({ en: "Dismiss", fr: "Fermer" })}
            >
              <X size={18} />
            </button>
          </div>
          <div className="relative mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Sparkles, v: `${w.effort_minutes}`, l: t({ en: "effort minutes", fr: "minutes d’effort" }) },
              { icon: Flame, v: `${w.qualified_days}`, l: t({ en: "qualified days", fr: "jours validés" }) },
              { icon: CalendarCheck, v: `${w.active_days}/7`, l: t({ en: "days you showed up", fr: "jours de présence" }) },
            ].map((x, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }} className="rounded-2xl bg-white/80 p-3.5 ring-1 ring-navy/[0.06]">
                <x.icon size={15} className="text-maple" />
                <div className="mt-1.5 font-display text-3xl leading-none text-navy">{x.v}</div>
                <div className="text-[11.5px] text-slate-ink">{x.l}</div>
              </motion.div>
            ))}
          </div>
          {w.movement.length > 0 && (
            <div className="relative mt-3 flex flex-wrap gap-2">
              {w.movement.map((m) => (
                <span key={m.skill} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium", m.delta > 0 ? "bg-mint/15 text-emerald-700" : m.delta < 0 ? "bg-maple/10 text-maple" : "bg-navy/[0.05] text-navy")}>
                  {m.delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {t(SKILL_LABEL[m.skill])} {m.from.toFixed(1)} → {m.to.toFixed(1)}
                </span>
              ))}
            </div>
          )}
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy p-4 text-white">
            <span className="text-[14px]">
              {w.focus
                ? t({ en: `This week’s focus: ${SKILL_LABEL[w.focus].en.toLowerCase()}${w.focus_share != null ? ` (${Math.round(w.focus_share * 100)}% of your time)` : ""}.`, fr: `Priorité de la semaine : ${SKILL_LABEL[w.focus].fr.toLowerCase()}${w.focus_share != null ? ` (${Math.round(w.focus_share * 100)} % de votre temps)` : ""}.` })
                : t({ en: "New week, clean slate.", fr: "Nouvelle semaine, page blanche." })}
            </span>
            <Link href="/app/plan" className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-[13px] font-semibold text-navy">
              {t({ en: "See the week", fr: "Voir la semaine" })} <ArrowRight size={14} />
            </Link>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
