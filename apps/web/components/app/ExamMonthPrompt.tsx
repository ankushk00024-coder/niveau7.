"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { CalendarDays, Loader2, X } from "lucide-react";
import { data } from "@/lib/data";
import { formatDate, monthOptions } from "@/lib/goals";
import { useI18n } from "@/lib/i18n";
import type { Goal } from "@/lib/types";
import { cn } from "@/lib/cn";

const SNOOZE_KEY = "n7.examPromptSnooze";
const SNOOZE_DAYS = 7;

/** Top-of-dashboard question (not in onboarding): which month is your exam? "Not sure yet" asks again in a week. */
export function ExamMonthPrompt({ goal, onSaved }: { goal: Goal; onSaved: (g: Goal) => void }) {
  const { t, locale } = useI18n();
  const [hidden, setHidden] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  useEffect(() => {
    let until = 0;
    try {
      until = Number(localStorage.getItem(SNOOZE_KEY) ?? 0);
    } catch {}
    setHidden(Date.now() < until);
  }, []);
  if (goal.exam_date || hidden) return null;
  const months = monthOptions().slice(1, 13);

  async function pick(m: string) {
    setSaving(m);
    try {
      onSaved(await data.updateGoal(goal.id, { exam_date: m, exam_booked: true }));
    } finally {
      setSaving(null);
    }
  }
  function snooze() {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 864e5));
    } catch {}
    setHidden(true);
  }

  return (
    <AnimatePresence>
      <motion.section initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-[22px] border border-gold/40 bg-gold/10 p-4" data-testid="exam-month-prompt">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold text-navy">
            <CalendarDays size={17} className="text-[#a16207]" /> {t({ en: "When is your exam?", fr: "Quand est votre examen ?" })}
          </div>
          <button type="button" onClick={snooze} className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] text-slate-ink hover:bg-white/60 hover:text-navy">
            {t({ en: "Not sure yet", fr: "Pas encore sûr" })} <X size={13} aria-hidden />
          </button>
        </div>
        <p className="mt-0.5 text-[13px] text-slate-ink">{t({ en: "Pick a month — we’ll pace your plan to it.", fr: "Choisissez un mois — on adapte votre plan." })}</p>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label={t({ en: "Exam month", fr: "Mois de l’examen" })}>
          {months.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={false}
              disabled={!!saving}
              onClick={() => void pick(m)}
              className={cn("inline-flex h-10 shrink-0 items-center gap-1 rounded-xl bg-white px-3 text-[13px] font-medium capitalize text-navy ring-1 ring-navy/10 transition hover:ring-navy/30 disabled:opacity-60")}
            >
              {saving === m && <Loader2 size={13} className="animate-spin" />}
              {formatDate(m, locale, { month: "short", year: "2-digit" }).replace(".", "")}
            </button>
          ))}
        </div>
      </motion.section>
    </AnimatePresence>
  );
}
