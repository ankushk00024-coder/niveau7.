"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, CalendarDays, Clock, MapPin, Pencil, Target } from "lucide-react";
import { EXAM_LABEL, GOAL_LABEL, SKILL_LABEL, formatDate, weeksUntil } from "@/lib/goals";
import { SKILLS } from "@/lib/core/nclc";
import { useI18n } from "@/lib/i18n";
import type { Goal } from "@/lib/types";

export function GoalSummary({ goal }: { goal: Goal }) {
  const { t, locale } = useI18n();
  const w = goal.exam_date ? weeksUntil(goal.exam_date) : null;
  const uniformTarget = SKILLS.every((s) => goal.target_nclc[s] === goal.target_nclc.listening);
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[24px] border border-navy/[0.06] bg-white p-6">
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/15 blur-2xl" />
      <div className="relative flex items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-ink">{t({ en: "Your goal", fr: "Votre objectif" })}</div>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-navy">
            {t(GOAL_LABEL[goal.goal])} · <span className="text-teal">{goal.exam ? EXAM_LABEL[goal.exam] : t({ en: "exam to choose", fr: "examen à choisir" })}</span>
          </h3>
        </div>
        <Link href="/onboarding" className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-navy/10 px-3 py-1.5 text-[12.5px] font-medium text-navy transition hover:border-navy/30">
          <Pencil size={13} /> {t({ en: "Edit", fr: "Modifier" })}
        </Link>
      </div>
      <div className="relative mt-5 grid gap-3 sm:grid-cols-3">
        <Item icon={<Target size={16} />} label={t({ en: "Target", fr: "Cible" })}>
          {uniformTarget ? (
            `NCLC ${goal.target_nclc.listening}`
          ) : (
            <span className="flex flex-wrap gap-x-2 font-mono text-[13px]">
              {SKILLS.map((s) => (
                <span key={s}>
                  {SKILL_LABEL[s].code} {goal.target_nclc[s]}
                </span>
              ))}
            </span>
          )}
        </Item>
        <Item icon={<CalendarDays size={16} />} label={t({ en: "Exam", fr: "Examen" })}>
          {goal.exam_date ? (
            <>
              {formatDate(goal.exam_date, locale, { month: "short", day: "numeric", year: "numeric" })}
              <span className="ml-1.5 text-[12.5px] font-normal text-slate-ink">
                {w != null && w > 0 ? t({ en: `· ${w} wk`, fr: `· ${w} sem.` }) : ""}
              </span>
            </>
          ) : (
            t({ en: "Not booked", fr: "Pas réservé" })
          )}
        </Item>
        <Item icon={<Clock size={16} />} label={t({ en: "Weekly time", fr: "Temps par semaine" })}>
          {goal.hours_per_week} h
        </Item>
      </div>
      {goal.practice_anchor && (
        <p className="relative mt-4 flex items-center gap-2 text-[13.5px] text-slate-ink">
          <MapPin size={14} className="shrink-0 text-maple" /> <span className="italic">“{goal.practice_anchor}”</span>
        </p>
      )}
    </motion.section>
  );
}

function Item({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-light/80 p-3.5">
      <div className="flex items-center gap-1.5 text-[12px] text-slate-ink">
        <span className="text-teal">{icon}</span> {label}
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
        <div className="mt-0.5 text-[13.5px] text-white/80">{t({ en: "Exam, target, date and weekly time — then see what seven is worth.", fr: "Examen, cible, date et temps — puis voyez ce que vaut le sept." })}</div>
      </div>
      <ArrowRight className="relative shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}
