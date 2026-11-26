"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Check, ChevronDown, Clock, Gauge, Lightbulb, Sparkles, X, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ACCENT_LABEL, QTYPE_LABEL } from "@/lib/mcq/bank";
import type { McqQType, McqSet } from "@/lib/types";
import { Transcript } from "./Transcript";
import { useMcqBank } from "./SetRunner";
import { cn } from "@/lib/cn";

const LETTERS = ["A", "B", "C", "D"];

export function SetResult({ set, actions, title }: { set: McqSet; actions?: React.ReactNode; title?: string }) {
  const { t } = useI18n();
  const maps = useMcqBank();
  const [open, setOpen] = useState<string | null>(null);
  const r = set.result;
  if (!r) return null;
  const pct = r.total ? r.correct / r.total : 0;
  const R = 54;
  const C = 2 * Math.PI * R;

  return (
    <div className="space-y-5">
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
        <div className={cn("absolute -right-20 -top-24 h-72 w-72 rounded-full blur-3xl", set.skill === "listening" ? "bg-teal/45" : "bg-navy-600/70")} aria-hidden />
        <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-gold/20 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-7 sm:grid-cols-[auto_1fr]">
          <div className="relative mx-auto h-36 w-36">
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
              <circle cx="64" cy="64" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
              <motion.circle cx="64" cy="64" r={R} fill="none" stroke="url(#rg)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - pct) }} transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }} />
              <defs>
                <linearGradient id="rg" x1="0" x2="1">
                  <stop offset="0" stopColor="#5fd4f4" />
                  <stop offset="1" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <div className="font-display text-4xl leading-none">
                  {r.correct}
                  <span className="text-xl text-white/50">/{r.total}</span>
                </div>
                <div className="mt-1 text-[11px] text-white/55">{t({ en: "correct", fr: "correctes" })}</div>
              </div>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">{title ?? (set.skill === "listening" ? "Listening practice" : "Reading practice")}</div>
            <div className="mt-2 flex flex-wrap items-end gap-3">
              <motion.span initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3, type: "spring" }} className="font-display text-6xl leading-none text-gold">
                {r.nclc.toFixed(1)}
              </motion.span>
              <span className="mb-1.5 text-[14px] text-white/65">
                NCLC ± {r.nclc_sd.toFixed(1)} · {t({ en: "this set", fr: "cette série" })}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
              <Chip icon={<Clock size={12} />}>{t({ en: `${Math.round(r.avg_ms / 1000)} s per question`, fr: `${Math.round(r.avg_ms / 1000)} s par question` })}</Chip>
              {r.wpm != null && <Chip icon={<Zap size={12} />}>{t({ en: `${r.wpm} words/min`, fr: `${r.wpm} mots/min` })}</Chip>}
              {set.accent && <Chip icon={<Sparkles size={12} />}>{t(ACCENT_LABEL[set.accent])}</Chip>}
              {set.skill === "listening" && <Chip icon={<Gauge size={12} />}>{set.speed.toFixed(1)}×</Chip>}
              <Chip>{set.mode === "exam" ? t({ en: "exam mode", fr: "mode examen" }) : t({ en: "practice", fr: "pratique" })}</Chip>
            </div>
            <p className="mt-3 text-[12px] text-white/45">{t({ en: "Scored with Rasch IRT on our calibrated item bank. Your level estimate blends this with everything before.", fr: "Noté par IRT (Rasch) sur notre banque calibrée. Votre estimation combine ce résultat avec tout le reste." })}</p>
          </div>
        </div>
      </motion.section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h3 className="font-semibold text-navy">{t({ en: "By question type", fr: "Par type de question" })}</h3>
          <div className="mt-4 space-y-3">
            {(Object.entries(r.by_qtype) as [McqQType, { correct: number; total: number }][]).map(([k, v], i) => (
              <div key={k}>
                <div className="mb-1 flex justify-between text-[13px]">
                  <span className="text-navy">{t(QTYPE_LABEL[k])}</span>
                  <span className="font-mono text-slate-ink">
                    {v.correct}/{v.total}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-navy/[0.06]">
                  <motion.div className={cn("h-full rounded-full", v.correct === v.total ? "bg-mint" : v.correct / v.total >= 0.5 ? "bg-gradient-to-r from-teal to-aqua" : "bg-gradient-to-r from-maple to-maple-400")} initial={{ width: 0 }} animate={{ width: `${(v.correct / v.total) * 100}%` }} transition={{ delay: 0.15 + i * 0.06, duration: 0.8 }} />
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-[24px] border border-gold/30 bg-gradient-to-br from-gold/10 to-white p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-semibold text-navy">
            <Lightbulb size={17} className="text-[#d69e0b]" /> {t({ en: "Coach strategy tips", fr: "Conseils de stratégie" })}
          </h3>
          <ul className="mt-3 space-y-2.5">
            {r.tips.map((tip, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + i * 0.1 }} className="rounded-2xl bg-white/80 px-4 py-3 text-[13.5px] leading-relaxed text-navy ring-1 ring-gold/20">
                {t(tip)}
              </motion.li>
            ))}
          </ul>
          <p className="mt-3 text-[11.5px] text-slate-ink">{t({ en: "Preview tips (templated) until the Coach agent is connected.", fr: "Conseils d’aperçu (modèles) en attendant l’agent Coach." })}</p>
        </section>
      </div>

      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
        <h3 className="font-semibold text-navy">{t({ en: "Review your answers", fr: "Revoir vos réponses" })}</h3>
        <div className="mt-3 divide-y divide-navy/[0.06]">
          {set.responses.map((resp, i) => {
            const it = maps?.items.get(resp.item_id);
            const st = it ? maps?.stim.get(it.stimulus_id) : undefined;
            if (!it || !st) return null;
            const isOpen = open === it.id;
            return (
              <div key={it.id} className="py-3">
                <button onClick={() => setOpen(isOpen ? null : it.id)} className="flex w-full items-center gap-3 text-left" aria-expanded={isOpen}>
                  <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white", resp.correct ? "bg-mint" : "bg-maple-400")}>{resp.correct ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}</span>
                  <span className="min-w-0 flex-1 text-[14px] text-navy">
                    <span className="mr-2 font-mono text-[12px] text-slate-ink">{i + 1}.</span>
                    {it.stem}
                  </span>
                  <span className="hidden font-mono text-[12px] text-slate-ink sm:inline">{Math.round(resp.ms / 1000)}s</span>
                  <ChevronDown size={16} className={cn("shrink-0 text-slate-ink transition", isOpen && "rotate-180")} />
                </button>
                {isOpen && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-3 space-y-3 overflow-hidden pl-10">
                    <div className="text-[13.5px] text-navy">
                      <div>
                        <span className="text-slate-ink">{t({ en: "Your answer: ", fr: "Votre réponse : " })}</span>
                        {resp.selected == null ? t({ en: "— (no answer)", fr: "— (pas de réponse)" }) : `${LETTERS[resp.selected]}. ${it.options[resp.selected]}`}
                      </div>
                      {!resp.correct && (
                        <div>
                          <span className="text-slate-ink">{t({ en: "Correct: ", fr: "Bonne réponse : " })}</span>
                          {LETTERS[it.answer]}. {it.options[it.answer]}
                        </div>
                      )}
                    </div>
                    <div className="rounded-2xl bg-light/70 p-4">
                      <Transcript stimulus={st} evidence={[it.evidence]} showSpeakers={st.skill === "listening"} />
                    </div>
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Chip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-white/80">
      {icon}
      {children}
    </span>
  );
}
