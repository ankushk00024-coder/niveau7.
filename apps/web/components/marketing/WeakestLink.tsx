"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Info } from "lucide-react";
import { Reveal, WordsReveal } from "@/components/fx/Reveal";
import { useI18n } from "@/lib/i18n";
import { pAtTarget, readiness } from "@/lib/core/readiness";
import type { Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

const SKILLS: { key: Skill; en: string; fr: string; code: string }[] = [
  { key: "listening", en: "Listening", fr: "Compréhension orale", code: "CO" },
  { key: "reading", en: "Reading", fr: "Compréhension écrite", code: "CE" },
  { key: "writing", en: "Writing", fr: "Expression écrite", code: "EE" },
  { key: "speaking", en: "Speaking", fr: "Expression orale", code: "EO" },
];
const SD = 0.5;

export function WeakestLink() {
  const { t } = useI18n();
  const [lv, setLv] = useState<Record<Skill, number>>({ listening: 7.8, reading: 8.2, writing: 7.1, speaking: 6.1 });
  const levels = Object.fromEntries(SKILLS.map((s) => [s.key, { mean: lv[s.key], sd: SD }])) as Record<Skill, { mean: number; sd: number }>;
  const r = readiness(levels);
  const weakest = SKILLS.reduce((a, b) => (lv[a.key] <= lv[b.key] ? a : b));
  const all7 = SKILLS.every((s) => lv[s.key] >= 7);
  const avg = SKILLS.reduce((a, s) => a + lv[s.key], 0) / 4;
  const color = r >= 0.8 ? "#34d399" : r >= 0.6 ? "#f6c453" : "#ff4458";

  return (
    <section id="weakest-link" className="relative overflow-hidden bg-paper py-28 sm:py-36">
      <div className="grid-lines-light absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <Reveal>
            <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-maple">{t({ en: "The weakest-link rule", fr: "La règle du maillon faible" })}</span>
          </Reveal>
          <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-navy">
            <WordsReveal text={t({ en: "Your average doesn’t matter.", fr: "Votre moyenne ne compte pas." })} />{" "}
            <span className="font-display font-normal italic text-maple">
              <WordsReveal text={t({ en: "Your lowest skill does.", fr: "Votre compétence la plus faible, oui." })} delay={0.3} />
            </span>
          </h2>
          <Reveal delay={0.2}>
            <p className="mt-5 max-w-2xl text-[17px] leading-relaxed text-slate-ink">
              {t({
                en: "Express Entry’s French bonus needs NCLC 7 in all four skills. So we never show you an average — readiness is the probability that every skill clears seven. Drag the sliders and watch.",
                fr: "Le bonus francophone d’Entrée express exige le NCLC 7 dans les quatre compétences. Nous ne montrons donc jamais de moyenne : la préparation est la probabilité que chaque compétence atteigne sept. Faites glisser les curseurs.",
              })}
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="mt-14 grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-[28px] border border-navy/[0.07] bg-white p-5 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.35)] sm:p-8">
            <div className="space-y-7">
              {SKILLS.map((s) => {
                const v = lv[s.key];
                const p = pAtTarget(v, SD, 7);
                const isWeak = s.key === weakest.key;
                return (
                  <div key={s.key}>
                    <div className="mb-2.5 flex items-baseline justify-between gap-3">
                      <label htmlFor={`sl-${s.key}`} className="flex items-baseline gap-2">
                        <span className="font-mono text-[11px] text-slate-ink">{s.code}</span>
                        <span className="font-medium text-navy">{t(s)}</span>
                        <AnimatePresence>
                          {isWeak && (
                            <motion.span
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              className="rounded-full bg-maple/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-maple"
                            >
                              {t({ en: "weakest", fr: "plus faible" })}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </label>
                      <div className="flex items-baseline gap-3 font-mono text-sm tabular-nums">
                        <span className="text-slate-ink">P≥7 {Math.round(p * 100)}%</span>
                        <span className={cn("w-9 text-right text-lg font-semibold", isWeak ? "text-maple" : "text-navy")}>{v.toFixed(1)}</span>
                      </div>
                    </div>
                    <Slider id={`sl-${s.key}`} value={v} weak={isWeak} onChange={(x) => setLv((o) => ({ ...o, [s.key]: x }))} />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-5">
            <div className="relative overflow-hidden rounded-[28px] bg-ink-900 p-7 text-white">
              <div className="absolute -right-20 -top-20 h-60 w-60 rounded-full blur-3xl transition-colors duration-700" style={{ background: `${color}55` }} />
              <div className="relative">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{t({ en: "Readiness", fr: "Préparation" })}</div>
                <div className="mt-2 flex items-end gap-2">
                  <motion.span key={Math.round(r * 100)} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display text-[5.5rem] leading-none tabular-nums" style={{ color }}>
                    {Math.round(r * 100)}
                  </motion.span>
                  <span className="mb-3 text-2xl text-white/60">%</span>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div className="h-full rounded-full" animate={{ width: `${r * 100}%`, backgroundColor: color }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                </div>
                <p className="mt-4 text-[14px] leading-relaxed text-white/70">
                  {r >= 0.8
                    ? t({ en: "Ready to book. Every skill is clearing seven with room to spare.", fr: "Prêt à réserver. Chaque compétence dépasse sept avec de la marge." })
                    : r >= 0.6
                      ? t({ en: `Close. ${weakest.en} is the one to push.`, fr: `Presque. ${weakest.fr} est celle à pousser.` })
                      : t({ en: `Not yet. ${weakest.en} is holding the whole result back.`, fr: `Pas encore. ${weakest.fr} retient tout le résultat.` })}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-5">
              <div className="rounded-[22px] border border-navy/[0.07] bg-white p-5">
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "Average", fr: "Moyenne" })}</div>
                <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-navy/40 line-through decoration-maple/60">{avg.toFixed(1)}</div>
                <div className="mt-1 text-[12px] text-slate-ink">{t({ en: "misleading", fr: "trompeuse" })}</div>
              </div>
              <div className={cn("rounded-[22px] border p-5 transition-colors duration-500", all7 ? "border-mint/40 bg-mint/10" : "border-navy/[0.07] bg-white")}>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">CRS</div>
                <div className={cn("mt-1 font-mono text-3xl font-semibold tabular-nums", all7 ? "text-emerald-600" : "text-navy/30")}>{all7 ? "+50" : "+0"}</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] text-slate-ink">
                  {t({ en: "French bonus*", fr: "Bonus francophone*" })}
                </div>
              </div>
            </div>
            <a href="/crs-calculator" className="group flex items-center justify-between rounded-[22px] bg-maple px-5 py-4 text-[14px] font-semibold text-white shadow-[0_14px_34px_-14px_rgba(200,16,46,0.8)] transition hover:bg-maple-400">
              {t({ en: "Calculate my exact CRS impact", fr: "Calculer mon impact SCG exact" })}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </a>
            <p className="flex gap-2 px-1 text-[12px] leading-relaxed text-slate-ink">
              <Info size={14} className="mt-0.5 shrink-0" />
              {t({
                en: "*Informational: +50 assumes English CLB 5+ in all four skills (+25 otherwise). Not immigration advice — talk to a licensed consultant (RCIC).",
                fr: "*À titre indicatif : +50 suppose un NCLC anglais de 5+ dans les quatre compétences (+25 sinon). Ce n’est pas un conseil en immigration — consultez un consultant agréé (CRIC).",
              })}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function Slider({ id, value, onChange, weak }: { id: string; value: number; onChange: (v: number) => void; weak: boolean }) {
  const min = 4;
  const max = 10;
  const p = ((value - min) / (max - min)) * 100;
  const sevenP = ((7 - min) / (max - min)) * 100;
  return (
    <div className="relative h-8">
      <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-navy/[0.07]" />
      <motion.div
        className={cn("absolute left-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full", weak ? "bg-gradient-to-r from-maple to-maple-400" : value >= 7 ? "bg-gradient-to-r from-teal to-mint" : "bg-gradient-to-r from-teal to-aqua")}
        animate={{ width: `${p}%` }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
      />
      <div className="absolute top-0 h-8 w-px border-l-2 border-dashed border-gold" style={{ left: `${sevenP}%` }} />
      <motion.div
        className={cn("pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_4px_14px_rgba(20,33,61,0.35)]", weak ? "bg-maple" : "bg-teal")}
        animate={{ left: `${p}%` }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
      />
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={0.1}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="absolute inset-0 h-8 w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
