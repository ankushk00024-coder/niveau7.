"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { BookOpen, Check, Ear, Mic, PenLine } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { SKILL_LABEL } from "@/lib/goals";
import type { Mock, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

const ICON: Record<Skill, typeof Ear> = { listening: Ear, reading: BookOpen, writing: PenLine, speaking: Mic };

/** What the scorer really does, in order (honest: speaking is judged from what you said, its pace and fluency). */
const STEPS: { en: string; fr: string }[] = [
  { en: "Reading every answer, question by question", fr: "Lecture de chaque réponse, question par question" },
  { en: "Checking grammar, spelling and vocabulary in your writing", fr: "Vérification de la grammaire, de l’orthographe et du vocabulaire de votre écrit" },
  { en: "Going through your speaking: fluency, pace and how clearly you answered", fr: "Analyse de votre oral : aisance, débit et clarté des réponses" },
  { en: "Marking against the TEF and TCF examiner criteria", fr: "Notation selon les critères des examinateurs TEF et TCF" },
  { en: "Turning it into your NCLC for each skill", fr: "Conversion en NCLC pour chaque compétence" },
  { en: "Choosing the one thing that will raise your score fastest", fr: "Choix de la chose qui fera monter votre score le plus vite" },
];
const STEP_MS = 7_500;

/**
 * The wait after the last section: a calm, Claude-style "thinking" view. A breathing mark, the steps the scorer goes
 * through (each one types in, then ticks), the sections already scored and an honest timer. The scores themselves come
 * from the parent's polling; this only shows progress.
 */
export function Analyzing({ mock }: { mock: Mock }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const iv = setInterval(() => setElapsed(Date.now() - start), 250);
    return () => clearInterval(iv);
  }, []);

  const step = Math.min(STEPS.length - 1, Math.floor(elapsed / STEP_MS));
  const pct = Math.min(96, Math.round(100 * (1 - Math.exp(-elapsed / 22_000))));
  const secs = Math.floor(elapsed / 1000);
  const output = mock.sections.filter((s) => s.skill === "writing" || s.skill === "speaking");

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-[28px] border border-navy/[0.06] bg-white p-6 sm:p-10" data-testid="mock-analyzing" aria-live="polite">
      <div className="flex items-center gap-4">
        <Mark reduce={!!reduce} />
        <div className="min-w-0">
          <h2 className="text-[1.45rem] font-bold leading-tight text-navy sm:text-[1.7rem]">{t({ en: "Analysing your exam", fr: "Analyse de votre examen" })}</h2>
          <p className="mt-0.5 text-[14.5px] text-slate-ink">
            {t({ en: "Every answer is read in depth. This takes under a minute and it’s worth it.", fr: "Chaque réponse est lue en profondeur. Moins d’une minute, et ça en vaut la peine." })}
          </p>
        </div>
      </div>

      <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-light" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t({ en: "Analysis progress", fr: "Progression de l’analyse" })}>
        <motion.div className="h-full rounded-full bg-maple-400" animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: "easeOut" }} />
      </div>

      <ol className="mt-6 space-y-3">
        {STEPS.map((s, i) => {
          const done = i < step;
          const on = i === step;
          if (i > step) return null;
          return (
            <motion.li key={i} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3">
              <span className={cn("mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full", done ? "bg-[#2b7a0b] text-white" : "bg-navy/[0.06]")}>
                {done ? <Check size={14} strokeWidth={3} aria-hidden /> : <Dots reduce={!!reduce} />}
              </span>
              <span className={cn("text-[15px] leading-relaxed", done ? "text-slate-ink" : "font-semibold text-navy")}>
                {on && !reduce ? <Typed text={t(s)} /> : t(s)}
              </span>
            </motion.li>
          );
        })}
      </ol>

      {output.length > 0 && (
        <div className="mt-7 flex flex-wrap gap-2" aria-label={t({ en: "Sections", fr: "Sections" })}>
          {output.map((s, i) => {
            const Icon = ICON[s.skill];
            const ready = s.status === "done";
            return (
              <span key={i} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors", ready ? "bg-[#2b7a0b]/10 text-[#1f5c08]" : "bg-light text-navy")}>
                {ready ? <Check size={14} strokeWidth={3} aria-hidden /> : <Icon size={14} aria-hidden />}
                {t(SKILL_LABEL[s.skill])} {output.filter((x) => x.skill === s.skill).length > 1 ? output.filter((x, k) => x.skill === s.skill && k <= i).length : ""}
                <span className="font-normal text-slate-ink">· {ready ? t({ en: "scored", fr: "noté" }) : t({ en: "analysing", fr: "en analyse" })}</span>
              </span>
            );
          })}
        </div>
      )}

      <p className="mt-6 font-mono text-[12.5px] text-slate-ink">
        {t({ en: `${secs} s`, fr: `${secs} s` })}
        {secs > 50 ? ` · ${t({ en: "almost there, finishing the last task", fr: "presque fini, dernière tâche" })}` : ""}
      </p>
    </motion.section>
  );
}

/** A breathing, slowly turning mark (still when motion is reduced). */
function Mark({ reduce }: { reduce: boolean }) {
  return (
    <div className="relative grid h-14 w-14 shrink-0 place-items-center" aria-hidden>
      <motion.svg viewBox="0 0 48 48" className="h-14 w-14 text-maple-400" animate={reduce ? {} : { rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: "linear" }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <motion.rect
            key={i}
            x="22.5"
            y="4"
            width="3"
            height="12"
            rx="1.5"
            fill="currentColor"
            transform={`rotate(${i * 45} 24 24)`}
            animate={reduce ? {} : { opacity: [0.25, 1, 0.25] }}
            transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
          />
        ))}
      </motion.svg>
    </div>
  );
}

function Dots({ reduce }: { reduce: boolean }) {
  return (
    <span className="flex gap-[3px]" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="h-1 w-1 rounded-full bg-navy" animate={reduce ? {} : { opacity: [0.2, 1, 0.2] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }} />
      ))}
    </span>
  );
}

/** Text that types in, like a streamed answer. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const iv = setInterval(() => setN((x) => (x >= text.length ? x : x + 2)), 22);
    return () => clearInterval(iv);
  }, [text]);
  return (
    <>
      {text.slice(0, n)}
      <AnimatePresence>{n < text.length && <motion.span exit={{ opacity: 0 }} className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-navy" />}</AnimatePresence>
    </>
  );
}
