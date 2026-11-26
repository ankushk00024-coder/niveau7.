"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ArrowRight, RotateCcw, Sprout, Timer } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { CEFR_LABEL, STAGES, nextQuestion, questionsToAsk, scorePlacement, type Answers, type PlacementResult } from "@/lib/placement/check";
import { cn } from "@/lib/cn";

export type LevelCheckState = { answers: Answers; result: PlacementResult | null; skipped: boolean };
export const EMPTY_CHECK: LevelCheckState = { answers: {}, result: null, skipped: false };

/** Quick level check: easy → hard, stops at the first stage that's too hard. No right/wrong shown — no pressure. */
export function LevelCheck({ value, onChange }: { value: LevelCheckState; onChange: (v: LevelCheckState) => void }) {
  const { t } = useI18n();
  const [started, setStarted] = useState(Object.keys(value.answers).length > 0);
  const [picked, setPicked] = useState<number | null>(null);
  const q = nextQuestion(value.answers);
  const asked = questionsToAsk(value.answers);
  const n = Object.keys(value.answers).length;

  function answer(i: number) {
    if (!q || picked != null) return;
    setPicked(i);
    setTimeout(() => {
      const answers = { ...value.answers, [q.id]: i };
      const done = nextQuestion(answers) == null;
      onChange({ answers, result: done ? scorePlacement(answers) : null, skipped: false });
      setPicked(null);
    }, 220);
  }

  if (value.result) {
    const r = value.result;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white" data-testid="level-result">
        <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-mint/25 blur-3xl" />
        <div className="relative">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{t({ en: "Your level today", fr: "Votre niveau aujourd’hui" })}</div>
          <div className="mt-2 flex items-end gap-3">
            <span className="font-display text-[4.5rem] leading-[0.85]">{r.cefr}</span>
            <span className="mb-1.5 text-white/70">
              {t(CEFR_LABEL[r.cefr])} · ≈ NCLC {String(r.nclc).replace(".", t({ en: ".", fr: "," }))}
            </span>
          </div>
          <div className="mt-5 flex gap-1.5" aria-hidden>
            {STAGES.map((s, k) => (
              <div key={s} className="flex-1">
                <div className={cn("h-1.5 rounded-full", k < r.passed ? "bg-mint" : k === r.passed ? "bg-gold" : "bg-white/10")} />
                <div className="mt-1 text-center font-mono text-[10px] text-white/45">{s}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[14px] leading-relaxed text-white/65">
            {r.answered === 0
              ? t({ en: "We’ll start with the basics. Your plan starts here.", fr: "On commence par les bases. Votre plan commence ici." })
              : t({ en: `${r.correct} of ${r.answered} right. Your plan starts here.`, fr: `${r.correct} sur ${r.answered}. Votre plan commence ici.` })}
          </p>
          <button type="button" onClick={() => (onChange({ answers: {}, result: null, skipped: false }), setStarted(true))} className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-white/60 hover:text-white">
            <RotateCcw size={13} /> {t({ en: "Retake", fr: "Recommencer" })}
          </button>
        </div>
      </motion.div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-3" data-testid="level-intro">
        <button type="button" onClick={() => setStarted(true)} className="group flex w-full items-center gap-4 rounded-[22px] bg-navy p-5 text-left text-white transition hover:bg-navy-700">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10">
            <Timer size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">{t({ en: "Start the check", fr: "Commencer" })}</span>
            <span className="block text-[13px] text-white/60">{t({ en: "Up to 12 questions · about 3 min", fr: "Jusqu’à 12 questions · environ 3 min" })}</span>
          </span>
          <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
        </button>
        <button
          type="button"
          onClick={() => onChange({ answers: {}, result: scorePlacement({}), skipped: false })}
          className="flex w-full items-center gap-4 rounded-[22px] border border-navy/[0.08] bg-white p-5 text-left transition hover:border-navy/25"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-mint/15 text-emerald-700">
            <Sprout size={20} />
          </span>
          <span>
            <span className="block text-[15px] font-semibold text-navy">{t({ en: "I’m starting from zero", fr: "Je pars de zéro" })}</span>
            <span className="block text-[13px] text-slate-ink">{t({ en: "Skip the questions — we’ll start with the basics.", fr: "Pas de questions — on commence par les bases." })}</span>
          </span>
        </button>
      </div>
    );
  }

  if (!q) return null;
  const stageIdx = STAGES.indexOf(q.stage);
  return (
    <div data-testid="level-quiz">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {STAGES.map((s, k) => (
            <div key={s} className={cn("h-1.5 flex-1 rounded-full transition-colors", k < stageIdx ? "bg-mint" : k === stageIdx ? "bg-maple" : "bg-navy/[0.08]")} />
          ))}
        </div>
        <span className="font-mono text-[12px] text-slate-ink" aria-live="polite">
          {q.stage} · {n + 1}/{Math.max(asked.length, n + 1)}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
          {q.text && (
            <p lang="fr" className="mb-4 rounded-2xl border border-navy/[0.07] bg-white px-5 py-4 font-display text-[1.25rem] leading-snug text-navy">
              {q.text}
            </p>
          )}
          <h2 lang="fr" className="text-[1.2rem] font-semibold text-navy">
            {q.q}
          </h2>
          <div className="mt-4 grid gap-2.5" role="group" aria-label={q.q}>
            {q.options.map((o, i) => (
              <motion.button
                key={o}
                type="button"
                lang="fr"
                whileTap={{ scale: 0.98 }}
                onClick={() => answer(i)}
                className={cn("rounded-2xl border px-5 py-3.5 text-left text-[15px] font-medium transition-colors", picked === i ? "border-navy bg-navy text-white" : "border-navy/[0.1] bg-white text-navy hover:border-navy/30")}
              >
                {o}
              </motion.button>
            ))}
            <button type="button" onClick={() => answer(-1)} className={cn("mt-1 rounded-2xl px-5 py-2.5 text-left text-[14px] transition-colors", picked === -1 ? "bg-navy/10 text-navy" : "text-slate-ink hover:text-navy")}>
              {t({ en: "I don’t know", fr: "Je ne sais pas" })}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
