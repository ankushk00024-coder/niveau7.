"use client";

import Link from "next/link";
import { useState } from "react";
import { BarChart3, Check, ChevronRight, Loader2, Pencil } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { EXAM_LABEL, GOAL_LABEL, examOptionsFor, formatMonth, monthOptions } from "@/lib/goals";
import type { ExamType, Goal } from "@/lib/types";
import { cn } from "@/lib/cn";

/** Profile → Your exam: which test and which month (moved here from the dashboard), plus the CRS calculator. */
export function ExamSettings({ goal, onSaved }: { goal: Goal; onSaved: (g: Goal) => void }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const months = monthOptions().slice(1, 13);
  const exams = examOptionsFor(goal.goal);
  const current = goal.exam_date ? goal.exam_date.slice(0, 7) : null;

  async function save(patch: Partial<Goal>, key: string) {
    setBusy(key);
    try {
      onSaved(await data.updateGoal(goal.id, patch));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-[24px] border border-navy/[0.06] bg-white p-6" data-testid="exam-settings">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-navy">{t({ en: "Your exam", fr: "Votre examen" })}</h2>
        <Link href="/onboarding" className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium text-slate-ink hover:bg-light hover:text-navy">
          <Pencil size={13} /> {t(GOAL_LABEL[goal.goal])}
        </Link>
      </div>

      <p className="mt-4 text-[14px] font-medium text-navy">{t({ en: "Test", fr: "Test" })}</p>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={t({ en: "Exam", fr: "Examen" })}>
        {exams.map((e: ExamType) => {
          const on = goal.exam === e;
          return (
            <button
              key={e}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => !on && save({ exam: e }, e)}
              className={cn("inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[14.5px] font-semibold transition", on ? "border-ink-900 bg-ink-900 text-white" : "border-navy/15 text-navy hover:border-navy/40")}
            >
              {busy === e ? <Loader2 size={14} className="animate-spin" /> : on && <Check size={14} />} {EXAM_LABEL[e]}
            </button>
          );
        })}
      </div>

      <p className="mt-5 text-[14px] font-medium text-navy">{t({ en: "Exam month", fr: "Mois de l’examen" })}</p>
      <p className="text-[13px] text-slate-ink">{t({ en: "Your plan is paced to it.", fr: "Votre plan s’y adapte." })}</p>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t({ en: "Exam month", fr: "Mois de l’examen" })} data-testid="exam-month">
        {months.map((m) => {
          const on = current === m.slice(0, 7);
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => save({ exam_date: on ? null : m, exam_booked: !on }, m)}
              className={cn("h-11 rounded-xl border text-[14px] font-semibold capitalize transition", on ? "border-ink-900 bg-ink-900 text-white" : "border-navy/10 bg-light/60 text-navy hover:border-navy/30")}
            >
              {busy === m ? <Loader2 size={14} className="mx-auto animate-spin" /> : formatMonth(m, locale, true)}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-slate-ink">
        {current ? t({ en: "Tap the selected month again if you’re not sure yet.", fr: "Touchez à nouveau le mois choisi si vous n’êtes pas encore sûr." }) : t({ en: "Not sure yet? Leave it empty.", fr: "Pas encore sûr ? Laissez vide." })}
      </p>

      <Link href="/app/tools/crs" className="mt-5 flex items-center gap-3 rounded-2xl bg-light/70 p-4 transition hover:bg-mist">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-900 text-white">
          <BarChart3 size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-navy">{t({ en: "CRS calculator", fr: "Calculateur SCG" })}</span>
          <span className="block text-[13px] text-slate-ink">{t({ en: "What NCLC 7 adds to your Express Entry score.", fr: "Ce que le NCLC 7 ajoute à votre score Entrée express." })}</span>
        </span>
        <ChevronRight size={18} className="text-slate-ink" />
      </Link>
    </section>
  );
}
