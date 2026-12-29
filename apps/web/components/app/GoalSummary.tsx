"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, Pencil, Target } from "lucide-react";
import { GOAL_LABEL, SKILL_LABEL } from "@/lib/goals";
import { CEFR_LABEL, cefrOf } from "@/lib/placement/check";
import { STAGE_START, trackNote, trackPosition } from "@/lib/core/progress";
import { weeksToTarget } from "@/lib/ml/forecast";
import { SKILLS } from "@/lib/core/nclc";
import { useI18n } from "@/lib/i18n";
import type { Goal } from "@/lib/types";

/**
 * Goal card: current stage with an honest bar to NCLC 7 (empty on day one, full at the target), the target, and the
 * time spent this week (live — even 10 minutes moves it). Exam and exam month live in the profile.
 */
export function GoalSummary({
  goal,
  week,
  level,
  progress,
}: {
  goal: Goal;
  week?: { minutes: number; goal_minutes: number } | null;
  level?: number | null;
  /** kept for callers; the bar now shows the learner's level on the A1 → NCLC target scale */
  progress?: number;
}) {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const target = Math.min(...SKILLS.map((s) => goal.target_nclc[s]));
  const cefr = level != null ? cefrOf(level) : null;
  const weeks = level != null && level < target ? weeksToTarget(level, target, Math.max(1, goal.hours_per_week), 0.25) : null;
  const uniformTarget = SKILLS.every((s) => goal.target_nclc[s] === goal.target_nclc.listening);
  const fmt = (n: number) => String(n).replace(".", locale === "fr" ? "," : ".");
  const pct = week && week.goal_minutes > 0 ? Math.min(100, (week.minutes / week.goal_minutes) * 100) : 0;
  const mins = week ? Math.floor(week.minutes) : 0;
  const raw = week?.minutes ?? 0;
  const spent = raw > 0 && mins === 0 ? t({ en: "< 1 min", fr: "< 1 min" }) : mins < 60 ? `${mins} min` : `${fmt(Math.floor(mins / 60))} h ${String(mins % 60).padStart(2, "0")}`;

  // a short glow each time the week bar grows
  const [glow, setGlow] = useState(false);
  const prev = useRef(pct);
  useEffect(() => {
    if (pct > prev.current && !reduce) {
      setGlow(true);
      const id = setTimeout(() => setGlow(false), 1200);
      prev.current = pct;
      return () => clearTimeout(id);
    }
    prev.current = pct;
  }, [pct, reduce]);

  return (
    <section className="rounded-[24px] border border-navy/[0.06] bg-white p-4 sm:p-5" data-testid="goal-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-navy">
          {t({ en: "Your goal:", fr: "Votre objectif :" })} <span className="text-ink-900">{t(GOAL_LABEL[goal.goal])}</span>
        </p>
        <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-slate-ink transition hover:bg-navy/[0.04] hover:text-navy">
          <Pencil size={13} /> {t({ en: "Edit", fr: "Modifier" })}
        </Link>
      </div>

      {cefr && (
        <div className="relative mt-3 overflow-hidden rounded-2xl bg-ink-900 px-4 py-4 text-white" data-testid="current-stage">
          <div className="relative flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-[13px] text-white/70">{t({ en: "Your current stage", fr: "Votre niveau actuel" })}</span>
            <span className="flex items-baseline gap-2">
              <span className="font-display text-[1.9rem] leading-none">{cefr}</span>
              <span className="text-[14px] text-white/75">{t(CEFR_LABEL[cefr])}</span>
            </span>
            <span className="text-[14px] text-white/90 sm:ml-auto">
              {weeks == null
                ? t({ en: "You’re at your target. Keep it sharp.", fr: "Vous êtes à votre cible. Gardez le rythme." })
                : t({ en: `NCLC ${target} in about ${weeks} ${weeks === 1 ? "week" : "weeks"} at ${goal.hours_per_week} h/week`, fr: `NCLC ${target} dans environ ${weeks} ${weeks === 1 ? "semaine" : "semaines"} à ${goal.hours_per_week} h/sem.` })}
            </span>
          </div>
          <StageTrack level={level!} target={target} />
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
        <div className="min-w-0 rounded-2xl bg-light/80 p-3.5">
          <div className="flex items-center gap-1.5 text-[13px] text-slate-ink">
            <Target size={15} className="shrink-0 text-navy-600" /> {t({ en: "Target", fr: "Cible" })}
          </div>
          <div className="mt-1 text-[17px] font-semibold text-navy">
            {uniformTarget ? `NCLC ${goal.target_nclc.listening}` : <span className="text-[13.5px]">{SKILLS.map((s) => `${SKILL_LABEL[s].code} ${goal.target_nclc[s]}`).join(", ")}</span>}
          </div>
        </div>
        <div className="min-w-0 rounded-2xl bg-light/80 p-3.5" data-testid="week-time">
          <div className="flex items-center gap-1.5 text-[13px] text-slate-ink">
            <Clock size={15} className="shrink-0 text-navy-600" /> {t({ en: "This week", fr: "Cette semaine" })}
          </div>
          <div className="mt-1 text-[17px] font-semibold text-navy">
            {spent}
            <span className="font-normal text-slate-ink"> / {fmt(goal.hours_per_week)} h</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy/[0.08]" aria-hidden>
            <motion.div
              className={pct >= 100 ? "h-full rounded-full bg-mint" : "h-full rounded-full bg-navy-600"}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(pct, raw > 0 ? 1.5 : 0)}%`, boxShadow: glow ? "0 0 12px 2px rgba(31,78,158,0.55)" : "0 0 0 0 rgba(31,78,158,0)" }}
              transition={{ duration: reduce ? 0 : 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function GoalCta() {
  const { t } = useI18n();
  return (
    <Link href="/onboarding" className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white">
      <div className="relative">
        <div className="text-xl font-semibold">{t({ en: "Set your goal", fr: "Fixez votre objectif" })}</div>
        <div className="mt-0.5 text-[14px] text-white/80">{t({ en: "3 minutes. Get your level and your plan.", fr: "3 minutes. Obtenez votre niveau et votre plan." })}</div>
      </div>
      <ArrowRight className="relative shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

/**
 * Progress bar to the target with a white line at every stage boundary (A1 → A2 → B1 → B2), so learners see each
 * stage they pass. Fill = current level on the NCLC scale; passed stages get a tick, the current one is highlighted.
 */
export function StageTrack({ level, target }: { level: number; target: number }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const { pct, next, reached } = trackNote(level, target);
  const stages = STAGE_START.filter((s) => s.at < target);
  const current = cefrOf(level);
  return (
    <div className="relative mt-4" data-testid="target-progress" data-value={pct}>
      <div className="relative h-3 rounded-full bg-white/12" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t({ en: `Progress to NCLC ${target}: ${pct}%`, fr: `Progression vers NCLC ${target} : ${pct} %` })}>
        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-maple-400" initial={{ width: 0 }} animate={{ width: `${Math.max(pct, 2)}%` }} transition={{ duration: reduce ? 0 : 1.2, ease: [0.16, 1, 0.3, 1] }} />
        {stages.slice(1).map((s) => (
          <span key={s.cefr} data-testid="stage-mark" aria-hidden className="absolute -top-1 -bottom-1 w-[3px] -translate-x-1/2 rounded-full bg-white" style={{ left: `${trackPosition(s.at, target) * 100}%` }} />
        ))}
      </div>
      <ol className="relative mt-2 h-9 text-[11.5px] sm:text-[12.5px]" aria-label={t({ en: "Stages", fr: "Étapes" })}>
        {stages.map((s, i) => {
          const from = trackPosition(s.at, target) * 100;
          const to = i + 1 < stages.length ? trackPosition(stages[i + 1].at, target) * 100 : 100;
          const passed = level >= (stages[i + 1]?.at ?? target);
          const here = s.cefr === current && !passed;
          return (
            <li key={s.cefr} className="absolute top-0 flex flex-col items-center text-center" style={{ left: `${from}%`, width: `${to - from}%` }} data-testid="stage-label" data-state={passed ? "passed" : here ? "current" : "next"}>
              <span className={here ? "font-semibold text-white" : passed ? "text-white/85" : "text-white/70"}>
                {passed ? "✓ " : ""}
                {s.cefr}
              </span>
              <span className={here ? "truncate text-white/85" : "hidden truncate text-white/65 sm:block"} style={{ maxWidth: "100%" }}>
                {t(CEFR_LABEL[s.cefr])}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-1 flex items-center justify-between gap-3 text-[12.5px] text-white/75">
        <span>{next ? t({ en: `Next: ${next.cefr} at NCLC ${next.at}`, fr: `Prochaine étape : ${next.cefr} à NCLC ${next.at}` }) : reached ? t({ en: "Target reached", fr: "Cible atteinte" }) : t({ en: `${pct}% of the way there`, fr: `${pct} % du chemin parcouru` })}</span>
        <span className="shrink-0 font-semibold text-white">NCLC {target}</span>
      </div>
    </div>
  );
}
