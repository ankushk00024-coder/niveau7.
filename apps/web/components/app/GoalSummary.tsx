"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, CalendarDays, Clock, Pencil, Target } from "lucide-react";
import { EXAM_LABEL, GOAL_LABEL, SKILL_LABEL, formatMonth } from "@/lib/goals";
import { CEFR_LABEL, cefrOf } from "@/lib/placement/check";
import { weeksToTarget } from "@/lib/ml/forecast";
import { SKILLS } from "@/lib/core/nclc";
import { useI18n } from "@/lib/i18n";
import type { Goal } from "@/lib/types";

export function GoalSummary({ goal, week, level }: { goal: Goal; week?: { minutes: number; goal_minutes: number } | null; level?: number | null }) {
  const { t, locale } = useI18n();
  const target = Math.min(...SKILLS.map((s) => goal.target_nclc[s]));
  const cefr = level != null ? cefrOf(level) : null;
  const weeks = level != null && level < target ? weeksToTarget(level, target, Math.max(1, goal.hours_per_week), 0.25) : null;
  const uniformTarget = SKILLS.every((s) => goal.target_nclc[s] === goal.target_nclc.listening);
  const doneH = week ? Math.round((week.minutes / 60) * 10) / 10 : null;
  const pct = week && week.goal_minutes > 0 ? Math.min(100, (week.minutes / week.goal_minutes) * 100) : 0;
  const fmt = (n: number) => String(n).replace(".", locale === "fr" ? "," : ".");
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white p-4 sm:p-5" data-testid="goal-card">
      <div className="relative flex items-center justify-between gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-ink">
          {t({ en: "Your goal", fr: "Votre objectif" })} · <span className="text-teal">{t(GOAL_LABEL[goal.goal])}</span>
        </div>
        <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-medium text-slate-ink transition hover:bg-navy/[0.04] hover:text-navy">
          <Pencil size={12} /> {t({ en: "Edit", fr: "Modifier" })}
        </Link>
      </div>
      {cefr && (
        <div className="relative mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl bg-ink-900 px-4 py-3 text-white" data-testid="current-stage">
          <span className="text-[12px] uppercase tracking-[0.14em] text-white/55">{t({ en: "Your current stage", fr: "Votre niveau actuel" })}</span>
          <span className="flex items-baseline gap-2">
            <span className="font-display text-[1.9rem] leading-none">{cefr}</span>
            <span className="text-[13px] text-white/70">{t(CEFR_LABEL[cefr])}</span>
          </span>
          <span className="text-[13.5px] text-white/85 sm:ml-auto">
            {weeks == null
              ? t({ en: `You’re at your target — keep it sharp.`, fr: `Vous êtes à votre cible — gardez le rythme.` })
              : t({ en: `NCLC ${target} in about ${weeks} weeks at ${goal.hours_per_week} h/week`, fr: `NCLC ${target} dans environ ${weeks} semaines à ${goal.hours_per_week} h/sem.` })}
          </span>
        </div>
      )}
      <div className="relative mt-3 grid grid-cols-3 gap-2 sm:gap-3">
        <Item icon={<Target size={15} />} label={t({ en: "Target", fr: "Cible" })}>
          {uniformTarget ? `NCLC ${goal.target_nclc.listening}` : <span className="font-mono text-[12.5px]">{SKILLS.map((s) => `${SKILL_LABEL[s].code} ${goal.target_nclc[s]}`).join(" · ")}</span>}
        </Item>
        <Item icon={<CalendarDays size={15} />} label={goal.exam ? EXAM_LABEL[goal.exam] : t({ en: "Exam", fr: "Examen" })}>
          {goal.exam_date ? <span className="capitalize">{formatMonth(goal.exam_date, locale, true)}</span> : t({ en: "Month not set", fr: "Mois à choisir" })}
        </Item>
        <Item icon={<Clock size={15} />} label={t({ en: "This week", fr: "Cette semaine" })}>
          {doneH != null ? (
            <span>
              {fmt(doneH)}
              <span className="font-normal text-slate-ink"> / {fmt(goal.hours_per_week)} h</span>
            </span>
          ) : (
            `${fmt(goal.hours_per_week)} h`
          )}
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-navy/[0.08]" aria-hidden>
            <motion.div className={pct >= 100 ? "h-full rounded-full bg-mint" : "h-full rounded-full bg-gradient-to-r from-teal to-aqua"} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
          </div>
        </Item>
      </div>
    </motion.section>
  );
}

function Item({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-light/80 p-3">
      <div className="flex items-center gap-1.5 truncate text-[11.5px] text-slate-ink">
        <span className="shrink-0 text-teal">{icon}</span> <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 text-[15px] font-semibold text-navy">{children}</div>
    </div>
  );
}

export function GoalCta() {
  const { t } = useI18n();
  return (
    <Link href="/onboarding" className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-[24px] bg-gradient-to-r from-maple to-maple-400 p-6 text-white shadow-[0_20px_50px_-20px_rgba(200,16,46,0.8)]">
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/40 blur-2xl" />
      <div className="relative">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">{t({ en: "3 minutes", fr: "3 minutes" })}</div>
        <div className="mt-1 text-xl font-semibold">{t({ en: "Set your goal", fr: "Fixez votre objectif" })}</div>
        <div className="mt-0.5 text-[13.5px] text-white/80">{t({ en: "Get your level and your plan.", fr: "Obtenez votre niveau et votre plan." })}</div>
      </div>
      <ArrowRight className="relative shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
