"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { TranslateToEnglish } from "@/components/practice/TranslateToEnglish";
import { ClipPlayer } from "@/components/mcq/ClipPlayer";
import { Transcript } from "@/components/mcq/Transcript";
import type { StoryListening as SL } from "@/lib/types";
import { cn } from "@/lib/cn";

/** A Listening practice clip inside an episode: listen (replay allowed), answer, then see the transcript. */
export function StoryListening({ task, onDone }: { task: SL; onDone: (score: number) => void }) {
  const { t } = useI18n();
  const [plays, setPlays] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(task.questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const correct = answers.filter((a, i) => a === task.questions[i].answer).length;
  const ready = plays > 0 && !playing;

  return (
    <div className="space-y-4">
      <ClipPlayer stimulus={task.stimulus} mode="practice" speed={1} noise={false} plays={plays} onPlayed={() => setPlays((p) => p + 1)} onPlayingChange={setPlaying} />
      <div className="space-y-4 rounded-[22px] border border-navy/[0.06] bg-white p-5">
        {task.questions.map((q, qi) => (
          <div key={qi}>
            <div className="font-semibold text-navy">{q.stem}</div>
            <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={q.stem} data-testid="story-options">
              {q.options.map((o, oi) => {
                const pick = answers[qi] === oi;
                const key = checked && oi === q.answer;
                const wrong = checked && pick && oi !== q.answer;
                return (
                  <button
                    key={oi}
                    type="button"
                    role="radio"
                    aria-checked={pick}
                    disabled={!ready || checked}
                    onClick={() => setAnswers(answers.map((a, i) => (i === qi ? oi : a)))}
                    className={cn("flex items-center gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-left text-[14px] transition disabled:cursor-default", key ? "border-mint bg-mint/10" : wrong ? "border-maple-400 bg-maple/[0.06]" : pick ? "border-navy bg-navy/[0.04]" : "border-navy/[0.08] hover:border-navy/25", !ready && "opacity-50")}
                  >
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md font-mono text-[11.5px] font-semibold", key ? "bg-mint text-white" : wrong ? "bg-maple text-white" : pick ? "bg-navy text-white" : "bg-light text-navy")}>{key ? <Check size={12} strokeWidth={3} /> : wrong ? <X size={12} strokeWidth={3} /> : "ABCD"[oi]}</span>
                    {o}
                  </button>
                );
              })}
            <TranslateToEnglish compact className="mt-2" blocks={[{ text: q.stem, label: { en: "Question", fr: "Question" } }]} options={q.options} />
            </div>
          </div>
        ))}
        {!checked ? (
          <button onClick={() => setChecked(true)} disabled={!ready || answers.some((a) => a == null)} className="inline-flex h-11 items-center rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white disabled:opacity-35">
            {t({ en: "Check my answers", fr: "Vérifier mes réponses" })}
          </button>
        ) : (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <div className={cn("rounded-2xl px-4 py-3 text-[14px] font-medium", correct === task.questions.length ? "bg-mint/10 text-emerald-800" : "bg-gold/15 text-[#7a5300]")}>
              {t({ en: `${correct} of ${task.questions.length} right.`, fr: `${correct} sur ${task.questions.length}.` })}
            </div>
            <div className="rounded-2xl bg-light/60 p-4">
              <Transcript stimulus={task.stimulus} evidence={task.questions.map((q) => q.evidence)} />
            </div>
            <button onClick={() => onDone(Math.round((correct / task.questions.length) * 100))} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
              {t({ en: "Continue the story", fr: "Continuer l’histoire" })} <ArrowRight size={15} />
            </button>
          </motion.div>
        )}
        {!ready && <p className="text-[12px] text-slate-ink">{t({ en: "Listen to the clip to answer.", fr: "Écoutez l’extrait pour répondre." })}</p>}
      </div>
    </div>
  );
}
