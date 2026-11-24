"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { AudioLines, Brain, Check, Gavel, Inbox, MessageCircleHeart, SlidersHorizontal } from "lucide-react";
import { useI18n, type Bi } from "@/lib/i18n";
import { QUEUED_MS, SCORED_MS } from "@/lib/data/mock-writing";
import { cn } from "@/lib/cn";

type Step = { at: number; icon: typeof Inbox; label: Bi; sub: Bi };
const SPEAKING_STEPS: Step[] = [
  { at: 0, icon: Inbox, label: { en: "Queued", fr: "En file" }, sub: { en: "Your session is saved", fr: "Votre séance est enregistrée" } },
  { at: QUEUED_MS, icon: AudioLines, label: { en: "Signals", fr: "Signaux" }, sub: { en: "Pace, pauses, fillers, vocabulary", fr: "Débit, pauses, hésitations, vocabulaire" } },
  { at: 3600, icon: Brain, label: { en: "3 graders", fr: "3 correcteurs" }, sub: { en: "Scoring the transcript against the rubric", fr: "Évaluation de la transcription selon la grille" } },
  { at: 5800, icon: Gavel, label: { en: "Judge + calibrator", fr: "Juge + calibrage" }, sub: { en: "Consensus and an honest margin", fr: "Consensus et marge honnête" } },
  { at: 7100, icon: MessageCircleHeart, label: { en: "Coach", fr: "Coach" }, sub: { en: "Finding the moments to replay", fr: "Repérage des moments à réécouter" } },
];
const STEPS: Step[] = [
  { at: 0, icon: Inbox, label: { en: "Queued", fr: "En file" }, sub: { en: "Your text is saved", fr: "Votre texte est enregistré" } },
  { at: QUEUED_MS, icon: Brain, label: { en: "3 graders", fr: "3 correcteurs" }, sub: { en: "Scoring against the rubric in parallel", fr: "Évaluation en parallèle selon la grille" } },
  { at: 5200, icon: Gavel, label: { en: "Judge", fr: "Juge" }, sub: { en: "Reaching consensus", fr: "Recherche du consensus" } },
  { at: 6400, icon: SlidersHorizontal, label: { en: "Calibrator", fr: "Calibrage" }, sub: { en: "Adding an honest margin", fr: "Ajout d’une marge honnête" } },
  { at: 7300, icon: MessageCircleHeart, label: { en: "Coach", fr: "Coach" }, sub: { en: "Writing your feedback", fr: "Rédaction de vos conseils" } },
];

export function ScoringPipeline({ createdAt, text, kind = "writing" }: { createdAt: string; text: string; kind?: "writing" | "speaking" }) {
  const steps = kind === "speaking" ? SPEAKING_STEPS : STEPS;
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, []);
  const elapsed = now - new Date(createdAt).getTime();
  const active = steps.reduce((acc, s, i) => (elapsed >= s.at ? i : acc), 0);
  const pct = Math.min(0.97, elapsed / SCORED_MS);
  const snippet = text.slice(0, 260);

  return (
    <div className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-9">
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal/35 blur-3xl" />
      <div className="absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-maple/30 blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{t({ en: "Scoring", fr: "Évaluation" })}</div>
            <h2 className="mt-1 text-[1.7rem] font-semibold tracking-[-0.02em]">{kind === "speaking" ? t({ en: "Listening back to your session…", fr: "Réécoute de votre séance…" }) : t({ en: "X-raying your text…", fr: "Radiographie de votre texte…" })}</h2>
          </div>
          <div className="font-mono text-[13px] tabular-nums text-white/60">{Math.round(pct * 100)}%</div>
        </div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-aqua via-gold to-maple-400" animate={{ width: `${pct * 100}%` }} transition={{ ease: "linear", duration: 0.12 }} />
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <ol className="space-y-2.5">
            {steps.map((s, i) => {
              const done = i < active;
              const on = i === active;
              return (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className={cn("flex items-center gap-3.5 rounded-2xl px-3.5 py-3 transition-colors duration-500", on ? "bg-white/10 ring-1 ring-white/15" : "bg-transparent")}
                >
                  <span className={cn("relative grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors duration-500", done ? "bg-mint text-ink-900" : on ? "bg-white text-ink-900" : "bg-white/[0.06] text-white/40")}>
                    {done ? <Check size={18} /> : <s.icon size={18} />}
                    {on && <span className="absolute inset-0 rounded-xl border-2 border-white animate-pulse-ring" />}
                  </span>
                  <div>
                    <div className={cn("text-[14.5px] font-medium", done || on ? "text-white" : "text-white/45")}>{t(s.label)}</div>
                    <div className={cn("text-[12.5px]", on ? "text-white/65" : "text-white/35")}>{t(s.sub)}</div>
                  </div>
                </motion.li>
              );
            })}
          </ol>

          {/* scanning visual */}
          <div className="relative overflow-hidden rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/10">
            <p className="font-display text-[1.05rem] leading-relaxed text-white/55">{snippet}{text.length > 260 ? "…" : ""}</p>
            <motion.div
              className="pointer-events-none absolute inset-x-0 h-16 bg-gradient-to-b from-transparent via-aqua/25 to-transparent"
              animate={{ top: ["-15%", "100%"] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            />
            <AnimatePresence>
              {active >= 1 && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 grid grid-cols-3 gap-2">
                  {["G1", "G2", "G3"].map((g, i) => (
                    <div key={g} className="rounded-xl bg-white/[0.06] p-2.5">
                      <div className="flex items-center justify-between text-[11px] text-white/50">
                        <span className="font-mono">{g}</span>
                        {active > 1 ? <Check size={12} className="text-mint" /> : <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-aqua" />}
                      </div>
                      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
                        <motion.div className="h-full rounded-full bg-aqua" initial={{ width: "0%" }} animate={{ width: active > 1 ? "100%" : "70%" }} transition={{ duration: 2.4 + i * 0.6, ease: "easeOut" }} />
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <p className="mt-6 text-[12.5px] text-white/40">{kind === "speaking" ? t({ en: "Usually under 30 seconds. You can leave — the result will be waiting in Examiner Twin.", fr: "En général moins de 30 secondes. Vous pouvez partir — le résultat vous attendra dans l’Examinateur jumeau." }) : t({ en: "Usually under 30 seconds. You can leave — the result will be waiting in Writing X-Ray.", fr: "En général moins de 30 secondes. Vous pouvez partir — le résultat vous attendra dans la Radiographie." })}</p>
      </div>
    </div>
  );
}
