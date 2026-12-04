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
        <h2 className="text-[17px] font-semibold text-navy">{t({ en: "Exam", fr: "Examen" })}</h2>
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

      <p className="mt-5 text-[14px] font-medium text-navy">{t({ en: "Exam date", fr: "Date de l’examen" })}</p>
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

      <Link href="/app/tools/crs" className="mt-5 inline-flex items-center gap-2 text-[14px] font-semibold text-navy underline-offset-4 hover:underline">
        <BarChart3 size={16} aria-hidden /> {t({ en: "CRS calculator", fr: "Calculateur SCG" })} <ChevronRight size={15} className="text-slate-ink" aria-hidden />
      </Link>
    </section>
  );
}
