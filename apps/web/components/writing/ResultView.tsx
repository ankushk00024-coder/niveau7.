"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { ArrowRight, BookOpenCheck, ChevronDown, FlaskConical, Info, Languages, PenLine, Sparkles, Target, Wand2, X } from "lucide-react";
import { AnimatedNumber } from "@/components/fx/AnimatedNumber";
import { wordDiff } from "@/lib/writing/diff";
import { L1_OPTIONS } from "@/lib/goals";
import { useI18n } from "@/lib/i18n";
import type { Attempt, Highlight, TaskBlueprint, WritingResult } from "@/lib/types";
import { L1Terms } from "@/components/coach/L1Hint";
import { cn } from "@/lib/cn";

export const CRIT_LABEL: Record<string, { en: string; fr: string }> = {
  task: { en: "Task", fr: "Tâche" },
  fluency: { en: "Fluency", fr: "Aisance" },
  coherence: { en: "Coherence", fr: "Cohérence" },
  lexicon: { en: "Vocabulary", fr: "Lexique" },
  grammar: { en: "Grammar", fr: "Grammaire" },
};

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } };
const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } } };

export function ResultView({ attempt, blueprint, target = 7 }: { attempt: Attempt; blueprint: TaskBlueprint | null; target?: number }) {
  const { t } = useI18n();
  const r = attempt.result!;
  const [showRewrite, setShowRewrite] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const l1Name = r.feedback.l1 ? L1_OPTIONS.find(([c]) => c === r.feedback.l1)?.[1] : null;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* Score hero */}
      <motion.section variants={rise} className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className={cn("absolute -right-20 -top-20 h-72 w-72 rounded-full blur-3xl", r.overall >= target ? "bg-mint/30" : "bg-maple/35")} />
        <div className="absolute -bottom-24 left-0 h-60 w-60 rounded-full bg-teal/30 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">{blueprint?.name ?? attempt.blueprint_id}</span>
            <span className="rounded-full bg-gold/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">{t({ en: "Beta estimate", fr: "Estimation bêta" })}</span>
            {r.model_version.startsWith("preview") ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white/55" title="Rule-based preview scorer — used when AI scoring is unavailable">
                <FlaskConical size={11} /> {t({ en: "Preview scoring (simulated)", fr: "Notation d’aperçu (simulée)" })}
              </span>
            ) : r.model_version.startsWith("gemini") ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-aqua/15 px-3 py-1 text-[11px] font-medium text-aqua" title={`${r.model_version} + rule checks · not yet calibrated against certified examiners`} data-testid="ai-scored">
                <Sparkles size={11} /> {t({ en: "AI scoring · not yet examiner-checked", fr: "Notation IA · pas encore vérifiée par examinateur" })}
              </span>
            ) : null}
          </div>

          <div className="mt-6 grid gap-8 md:grid-cols-[auto_1fr] md:items-end">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{r.uncertain ? t({ en: "Likely range", fr: "Fourchette probable" }) : t({ en: "Estimated NCLC", fr: "NCLC estimé" })}</div>
              {r.uncertain ? (
                <div className="mt-2 font-display text-[4.6rem] leading-[0.9]">
                  {r.ci_low.toFixed(1)}
                  <span className="mx-2 text-white/40">–</span>
                  {r.ci_high.toFixed(1)}
                </div>
              ) : (
                <div className="mt-2 flex items-end gap-3">
                  <span className={cn("font-display text-[6.5rem] leading-[0.82]", r.overall >= target ? "text-mint" : "text-gradient-maple")}>
                    <AnimatedNumber value={r.overall} decimals={1} duration={1.4} from={3} />
                  </span>
                  <span className="mb-3 font-mono text-[15px] text-white/55">± {((r.ci_high - r.ci_low) / 2).toFixed(1)}</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <ScaleBar r={r} target={target} />
              {r.uncertain ? (
                <p className="flex gap-2 text-[13.5px] leading-relaxed text-white/70">
                  <Info size={15} className="mt-0.5 shrink-0 text-gold" />
                  {t({
                    en: `Our graders disagreed by ${r.disagreement.toFixed(1)} levels, so we show a range instead of a single number. A human examiner review would settle it.`,
                    fr: `Nos correcteurs divergent de ${r.disagreement.toFixed(1)} niveau, nous affichons donc une fourchette plutôt qu’un chiffre. Un examinateur humain trancherait.`,
                  })}
                </p>
              ) : (
                <p className="text-[14px] text-white/70">
                  {r.overall >= target
                    ? t({ en: `At or above your target of ${target}. Keep it there under exam timing.`, fr: `Au niveau de votre cible de ${target} ou plus. Gardez-le en conditions d’examen.` })
                    : t({ en: `${(target - r.overall).toFixed(1)} from ${target}. One fix below moves you most.`, fr: `À ${(target - r.overall).toFixed(1)} du ${target}. La correction ci-dessous vous fera le plus progresser.` })}
                </p>
              )}
            </div>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {r.criteria.map((c, i) => (
              <motion.div key={c.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.07 }} className="rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-white/60">{t(CRIT_LABEL[c.key] ?? { en: c.key, fr: c.key })}</span>
                  <span className={cn("font-mono text-[15px] font-semibold", c.nclc >= target ? "text-mint" : c.nclc >= target - 1 ? "text-gold" : "text-maple-300")}>{c.nclc.toFixed(1)}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className={cn("h-full rounded-full", c.nclc >= target ? "bg-mint" : c.nclc >= target - 1 ? "bg-gold" : "bg-maple-400")}
                    initial={{ width: 0 }}
                    animate={{ width: `${((c.nclc - 3) / 7) * 100}%` }}
                    transition={{ delay: 0.7 + i * 0.07, duration: 1, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* Peak-end: strength first, then the one fix */}
      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <motion.section variants={rise} className="relative overflow-hidden rounded-[24px] border border-mint/30 bg-gradient-to-br from-mint/[0.12] to-white p-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            <Sparkles size={15} /> {t({ en: "What worked", fr: "Ce qui marche" })}
          </div>
          <p className="mt-3 text-[1.2rem] font-semibold leading-snug text-navy first-letter:uppercase">{t(r.feedback.strength)}.</p>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <Signal label={t({ en: "words", fr: "mots" })} value={String(r.signals.word_count)} />
            <Signal label={t({ en: "connectors", fr: "connecteurs" })} value={String(r.signals.connectors.length)} />
            <Signal label={t({ en: "variety", fr: "variété" })} value={`${Math.round(r.signals.type_token_ratio * 100)}%`} />
          </div>
        </motion.section>

        <motion.section variants={rise} className="ring-conic relative overflow-hidden rounded-[24px] bg-white p-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-maple">
            <Target size={15} /> {t({ en: "Your one Top Fix", fr: "Votre correction clé" })}
          </div>
          <h3 className="mt-3 text-[1.35rem] font-semibold leading-snug tracking-tight text-navy">{t({ en: r.feedback.top_fix.title_en, fr: r.feedback.top_fix.title_fr })}</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-ink">{t({ en: r.feedback.top_fix.why_en, fr: r.feedback.top_fix.why_fr })}</p>
          <div className="mt-4 space-y-2">
            <div className="flex gap-3 rounded-xl bg-maple/[0.06] px-4 py-3">
              <X size={16} className="mt-1 shrink-0 text-maple" />
              <p className="font-display text-[1.08rem] leading-snug text-navy/80">{r.feedback.top_fix.example_before}</p>
            </div>
            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }} className="flex gap-3 rounded-xl bg-mint/[0.12] px-4 py-3">
              <Wand2 size={16} className="mt-1 shrink-0 text-emerald-600" />
              <p className="font-display text-[1.08rem] leading-snug text-navy">{r.feedback.top_fix.example_after}</p>
            </motion.div>
          </div>
          <L1Terms errorTypes={r.errors.map((e) => e.type)} />
        </motion.section>
      </div>

      {/* Text with highlights / rewrite */}
      <motion.section variants={rise} className="overflow-hidden rounded-[24px] border border-navy/[0.07] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy/[0.06] px-5 py-3.5">
          <div className="flex items-center gap-4 text-[12.5px] text-slate-ink">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-maple-400" /> {t({ en: "to fix", fr: "à corriger" })} ({r.feedback.highlights.filter((h) => h.type === "error").length})
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-mint" /> {t({ en: "strength", fr: "point fort" })} ({r.feedback.highlights.filter((h) => h.type === "strength").length})
            </span>
          </div>
          <div className="flex rounded-full bg-light p-1 text-[12.5px] font-medium">
            {[false, true].map((rw) => (
              <button key={String(rw)} onClick={() => setShowRewrite(rw)} className={cn("relative rounded-full px-3.5 py-1.5 transition-colors", showRewrite === rw ? "text-white" : "text-navy/60")}>
                {showRewrite === rw && <motion.span layoutId="rw-pill" className="absolute inset-0 rounded-full bg-navy" transition={{ type: "spring", stiffness: 450, damping: 34 }} />}
                <span className="relative">{rw ? t({ en: "See rewrite", fr: "Voir la réécriture" }) : t({ en: "Your text", fr: "Votre texte" })}</span>
              </button>
            ))}
          </div>
        </div>
        <AnimatePresence mode="wait">
          {showRewrite ? (
            <motion.div key="rw" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-5 sm:p-7">
              <RewriteDiff before={attempt.response_text} after={r.feedback.rewrite_text} />
              <p className="mt-4 text-[12.5px] text-slate-ink">{t({ en: "Minimal changes only — your ideas, fixed. Struck words are removed; green words are added.", fr: "Changements minimaux — vos idées, corrigées. Les mots barrés sont retirés ; les mots en vert sont ajoutés." })}</p>
            </motion.div>
          ) : (
            <motion.div key="hl" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <HighlightedText text={attempt.response_text} highlights={r.feedback.highlights} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>

      {/* Summary + drills */}
      <div className="grid gap-5 lg:grid-cols-2">
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-teal">
            <Languages size={15} /> {t({ en: "Coach summary", fr: "Résumé du coach" })}
          </div>
          <p className="mt-3 text-[15px] leading-relaxed text-navy">{t({ en: r.feedback.summary_en, fr: r.feedback.summary_fr })}</p>
          {r.feedback.l1 && r.feedback.l1 !== "en" && (
            <div className="mt-4 rounded-2xl bg-light p-4">
              <div className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-ink">{l1Name ?? r.feedback.l1}</div>
              {r.feedback.summary_l1 ? (
                <p className="mt-1.5 text-[15px] leading-relaxed text-navy">{r.feedback.summary_l1}</p>
              ) : (
                <p className="mt-1.5 text-[13px] text-slate-ink">{t({ en: "Explanations in your first language appear once AI scoring is connected.", fr: "Les explications dans votre langue maternelle apparaîtront une fois la notation IA connectée." })}</p>
              )}
            </div>
          )}
          {!r.feedback.l1 && (
            <Link href="/app/me" className="mt-4 inline-flex items-center gap-1 text-[13px] font-medium text-teal hover:underline">
              {t({ en: "Add your first language for explanations in it", fr: "Ajoutez votre langue maternelle pour des explications" })} <ArrowRight size={13} />
            </Link>
          )}
        </motion.section>
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-navy">
              <BookOpenCheck size={15} /> {t({ en: "Drills for you", fr: "Exercices pour vous" })}
            </div>
            <span className="text-[11px] text-slate-ink">{t({ en: "added to your plan", fr: "ajoutés à votre plan" })}</span>
          </div>
          <ol className="mt-4 space-y-2.5">
            {r.feedback.drills.map((d, i) => (
              <motion.li key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1 + i * 0.1 }} className="flex gap-3 rounded-2xl bg-light/80 p-3.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy font-mono text-[12px] font-semibold text-white">{i + 1}</span>
                <div>
                  <div className="text-[14px] text-navy">{t({ en: d.prompt_en, fr: d.prompt_fr })}</div>
                  <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-wider text-slate-ink">{d.micro_skill_id}</div>
                </div>
              </motion.li>
            ))}
          </ol>
        </motion.section>
      </div>

      {/* Transparency */}
      <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white">
        <button onClick={() => setShowPanel(!showPanel)} className="flex w-full items-center justify-between px-6 py-4 text-left" aria-expanded={showPanel}>
          <span className="text-[14px] font-semibold text-navy">{t({ en: "How we scored this", fr: "Comment nous avons noté" })}</span>
          <motion.span animate={{ rotate: showPanel ? 180 : 0 }}>
            <ChevronDown size={18} className="text-slate-ink" />
          </motion.span>
        </button>
        <motion.div initial={false} animate={{ height: showPanel ? "auto" : 0, opacity: showPanel ? 1 : 0 }} className="overflow-hidden">
          <div className="grid gap-3 px-6 pb-6 sm:grid-cols-3">
            {r.grader_votes.map((v) => (
              <div key={v.grader} className="rounded-2xl bg-light p-4">
                <div className="flex items-center justify-between text-[12px] text-slate-ink">
                  <span className="font-mono uppercase">{v.grader}</span>
                  <span>{v.provider}</span>
                </div>
                <div className="mt-1 font-display text-3xl text-navy">{v.overall.toFixed(1)}</div>
                <div className="mt-2 space-y-1 text-[12px]">
                  {Object.entries(v.criteria).map(([k, n]) => (
                    <div key={k} className="flex justify-between text-slate-ink">
                      <span>{t(CRIT_LABEL[k] ?? { en: k, fr: k })}</span>
                      <span className="font-mono text-navy">{n.toFixed(1)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-[12.5px] leading-relaxed text-slate-ink sm:col-span-3">
              {t({
                en: `A judge takes the median per criterion. Grader disagreement: ${r.disagreement.toFixed(1)} (over 1.0 shows a range). Calibrator: ${r.model_version}, margin ±(0.5 + disagreement ÷ 2). Scores stay labelled “Beta” until 150 examiner-marked samples confirm accuracy.`,
                fr: `Un juge retient la médiane par critère. Écart entre correcteurs : ${r.disagreement.toFixed(1)} (au-delà de 1,0, une fourchette s’affiche). Calibrage : ${r.model_version}, marge ±(0,5 + écart ÷ 2). Les notes restent « bêta » jusqu’à 150 échantillons notés par des examinateurs.`,
              })}
            </p>
          </div>
        </motion.div>
      </motion.section>

      <motion.div variants={rise} className="flex flex-wrap justify-between gap-3">
        <Link href="/app/write" className="inline-flex items-center gap-2 rounded-xl border border-navy/10 bg-white px-5 py-3 text-[14px] font-medium text-navy transition hover:border-navy/30">
          <PenLine size={16} /> {t({ en: "Write another", fr: "Écrire un autre texte" })}
        </Link>
        <Link href="/app" className="group inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-navy-700">
          {t({ en: "See my Level meter", fr: "Voir ma jauge" })} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </motion.div>
    </motion.div>
  );
}

export function ScaleBar({ r, target }: { r: Pick<WritingResult, "ci_low" | "ci_high" | "overall">; target: number }) {
  const p = (v: number) => `${((Math.min(10, Math.max(3, v)) - 3) / 7) * 100}%`;
  return (
    <div>
      <div className="relative h-3 rounded-full bg-white/10">
        <motion.div className="absolute inset-y-[-4px] rounded-full bg-white/15" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }} style={{ left: p(r.ci_low), width: `calc(${p(r.ci_high)} - ${p(r.ci_low)})` }} />
        <motion.div
          className={cn("absolute inset-y-0 left-0 rounded-full", r.overall >= target ? "bg-gradient-to-r from-teal to-mint" : "bg-gradient-to-r from-maple to-maple-400")}
          initial={{ width: 0 }}
          animate={{ width: p(r.overall) }}
          transition={{ duration: 1.4, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
        />
        <div className="absolute inset-y-[-8px] border-l-2 border-dashed border-gold" style={{ left: p(target) }}>
          <span className="absolute -top-5 -translate-x-1/2 rounded-full bg-gold px-1.5 text-[10px] font-bold text-ink-900">{target}</span>
        </div>
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-white/40">
        {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/80 py-2.5 ring-1 ring-navy/[0.05]">
      <div className="font-mono text-[1.2rem] font-semibold text-navy">{value}</div>
      <div className="text-[11px] text-slate-ink">{label}</div>
    </div>
  );
}

function HighlightedText({ text, highlights }: { text: string; highlights: Highlight[] }) {
  const { t } = useI18n();
  const [active, setActive] = useState<number | null>(null);
  const parts = useMemo(() => {
    const out: { text: string; h?: Highlight; idx?: number }[] = [];
    let pos = 0;
    highlights.forEach((h, i) => {
      if (h.start < pos) return;
      if (h.start > pos) out.push({ text: text.slice(pos, h.start) });
      out.push({ text: text.slice(h.start, h.end), h, idx: i });
      pos = h.end;
    });
    if (pos < text.length) out.push({ text: text.slice(pos) });
    return out;
  }, [text, highlights]);
  const sel = active != null ? highlights[active] : null;

  return (
    <div>
      <AnimatePresence>
        {sel && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className={cn("mx-5 mt-5 flex items-start justify-between gap-3 rounded-2xl p-4 sm:mx-7", sel.type === "error" ? "bg-maple/[0.07]" : "bg-mint/[0.12]")}>
              <div>
                <div className={cn("text-[12px] font-semibold uppercase tracking-wider", sel.type === "error" ? "text-maple" : "text-emerald-700")}>{t({ en: sel.note_en, fr: sel.note_fr })}</div>
                {sel.correction && (
                  <p className="mt-1.5 font-display text-[1.1rem] text-navy">
                    <span className="text-maple line-through decoration-maple/60">{text.slice(sel.start, sel.end)}</span> <span className="mx-1 text-slate-ink">→</span> <span className="text-emerald-700">{sel.correction}</span>
                  </p>
                )}
              </div>
              <button onClick={() => setActive(null)} className="rounded-lg p-1 text-slate-ink hover:bg-white" aria-label="Close">
                <X size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="whitespace-pre-wrap px-5 py-6 font-display text-[1.22rem] leading-[1.85] text-navy sm:px-7">
        {parts.map((p, i) =>
          p.h ? (
            <motion.button
              key={i}
              type="button"
              onClick={() => setActive(active === p.idx ? null : p.idx!)}
              initial={{ backgroundColor: "rgba(0,0,0,0)" }}
              animate={{ backgroundColor: p.h.type === "error" ? "rgba(255,68,88,0.16)" : "rgba(52,211,153,0.2)" }}
              transition={{ delay: 0.3 + i * 0.02 }}
              className={cn(
                "rounded-md px-0.5 underline decoration-2 underline-offset-4 transition-shadow",
                p.h.type === "error" ? "decoration-maple-400 decoration-wavy" : "decoration-mint",
                active === p.idx && "ring-2 ring-offset-1",
                active === p.idx && (p.h.type === "error" ? "ring-maple-400" : "ring-mint"),
              )}
              aria-label={`${p.h.type === "error" ? "Error" : "Strength"}: ${p.text}`}
            >
              {p.text}
            </motion.button>
          ) : (
            <span key={i}>{p.text}</span>
          ),
        )}
      </p>
      <p className="border-t border-navy/[0.05] px-5 py-3 text-[12px] text-slate-ink sm:px-7">{t({ en: "Tap a highlight to see why.", fr: "Touchez un passage surligné pour voir pourquoi." })}</p>
    </div>
  );
}

function RewriteDiff({ before, after }: { before: string; after: string }) {
  const parts = useMemo(() => wordDiff(before, after), [before, after]);
  return (
    <p className="whitespace-pre-wrap font-display text-[1.22rem] leading-[1.85] text-navy">
      {parts.map((p, i) =>
        p.type === "same" ? (
          <span key={i}>{p.text}</span>
        ) : p.type === "del" ? (
          <span key={i} className="rounded bg-maple/10 px-0.5 text-maple/80 line-through decoration-maple/60">
            {p.text}
          </span>
        ) : (
          <motion.span key={i} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.01 }} className="rounded bg-mint/20 px-0.5 font-medium text-emerald-700">
            {p.text}
          </motion.span>
        ),
      )}
    </p>
  );
}
