"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Dna, Lightbulb, Play, Sparkles, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { ERROR_LABEL, ERROR_MICRO, microSkill } from "@/lib/core/microskills";
import { GENOME_DRILLS, checkAnswer } from "@/lib/engage/drills";
import { ERROR_META } from "@/lib/writing/scorer";
import { previewIntervals, type ReviewGrade } from "@/lib/ml/fsrs";
import type { GenomeEntry, SkillState } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function GenomePage() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<GenomeEntry[] | null>(null);
  const [skills, setSkills] = useState<SkillState[]>([]);
  const [reviewing, setReviewing] = useState(false);

  const load = () => Promise.all([data.getGenome(), data.getSkillStates()]).then(([g, s]) => (setEntries(g), setSkills(s)));
  useEffect(() => {
    data.getLevelEstimates().then(load);
  }, []);

  const due = entries?.filter((e) => e.due) ?? [];
  const total = entries?.reduce((a, e) => a + e.count, 0) ?? 0;
  const weakestMicro = [...skills].sort((a, b) => a.p_mastery - b.p_mastery).slice(0, 6);

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Train", fr: "Pratique" })}
      </Link>

      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-[#9b8cff]/35 blur-3xl" />
        <div className="absolute -bottom-24 left-0 h-60 w-60 rounded-full bg-aqua/20 blur-3xl" />
        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
              <Dna size={13} className="text-[#c4b5fd]" /> Error Genome
            </span>
            <h1 className="mt-4 text-[2.1rem] font-semibold leading-[1.05] tracking-[-0.03em]">
              {t({ en: "Your mistakes have a pattern.", fr: "Vos erreurs suivent un motif." })} <span className="font-display font-normal italic text-[#c4b5fd]">{t({ en: "Break it.", fr: "Cassez-le." })}</span>
            </h1>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65">
              {t({
                en: "Every error from your scored texts and sessions lands here. Reviews come back just before you’d forget them — 2 minutes each.",
                fr: "Chaque erreur de vos textes et séances arrive ici. Les révisions reviennent juste avant l’oubli — 2 minutes chacune.",
              })}
            </p>
          </div>
          <div className="flex flex-col items-center gap-3">
            <DnaHelix />
            <button
              onClick={() => setReviewing(true)}
              disabled={!due.length}
              className="ring-conic inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[14px] font-semibold text-ink-900 transition hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play size={15} className="fill-ink-900" /> {due.length ? t({ en: `Review ${due.length} due`, fr: `Réviser ${due.length}` }) : t({ en: "Nothing due", fr: "Rien à revoir" })}
            </button>
          </div>
        </div>
      </section>

      {!entries && <div className="h-60 animate-pulse rounded-[24px] bg-white" />}
      {entries?.length === 0 && (
        <div className="rounded-[24px] border border-dashed border-navy/15 bg-white/70 px-6 py-12 text-center">
          <Dna className="mx-auto text-[#9b8cff]" size={30} />
          <p className="mt-3 font-medium text-navy">{t({ en: "No errors tracked yet.", fr: "Aucune erreur suivie pour l’instant." })}</p>
          <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "Write or speak once and your genome starts building itself.", fr: "Écrivez ou parlez une fois et votre génome se construit." })}</p>
          <Link href="/app/write" className="mt-5 inline-block rounded-xl bg-navy px-4 py-2.5 text-[13.5px] font-semibold text-white">
            Writing X-Ray
          </Link>
        </div>
      )}

      {entries && entries.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-semibold text-navy">{t({ en: "Your error types", fr: "Vos types d’erreurs" })}</h2>
              <span className="text-[12px] text-slate-ink">{t({ en: `${total} errors · 6-week trend`, fr: `${total} erreurs · tendance 6 semaines` })}</span>
            </div>
            <div className="mt-4 space-y-2">
              {entries.map((e, i) => {
                const max = Math.max(1, ...e.weekly);
                const trend = e.weekly[5] - e.weekly[4];
                return (
                  <motion.div key={e.error_type} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className={cn("flex items-center gap-4 rounded-2xl border p-3.5", e.due ? "border-[#9b8cff]/40 bg-[#9b8cff]/[0.06]" : "border-navy/[0.06]")}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy font-mono text-[14px] font-semibold text-white">{e.count}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14.5px] font-medium text-navy">{t(ERROR_LABEL[e.error_type] ?? { en: e.error_type, fr: e.error_type })}</span>
                        {e.due && <span className="rounded-full bg-[#9b8cff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">{t({ en: "due", fr: "à revoir" })}</span>}
                      </div>
                      <div className="text-[12px] text-slate-ink">
                        {t({ en: "next review", fr: "prochaine révision" })}: {e.due ? t({ en: "now", fr: "maintenant" }) : new Date(e.card.due).toLocaleDateString()}
                        {trend < 0 && <span className="ml-2 text-emerald-700">↓ {t({ en: "fewer this week", fr: "moins cette semaine" })}</span>}
                      </div>
                    </div>
                    <div className="flex h-8 items-end gap-0.5" aria-label="weekly trend">
                      {e.weekly.map((w, k) => (
                        <motion.span key={k} className={cn("w-1.5 rounded-sm", k === 5 ? "bg-[#9b8cff]" : "bg-navy/15")} initial={{ height: 0 }} animate={{ height: `${Math.max(8, (w / max) * 100)}%` }} transition={{ delay: 0.2 + k * 0.04 }} />
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </section>

          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
            <h2 className="font-semibold text-navy">{t({ en: "Skills to strengthen", fr: "Compétences à renforcer" })}</h2>
            <p className="text-[12.5px] text-slate-ink">{t({ en: "Mastery from your learner model (BKT), updated after every scored attempt.", fr: "Maîtrise selon votre modèle d’apprenant (BKT), mise à jour après chaque essai noté." })}</p>
            <div className="mt-4 space-y-3">
              {weakestMicro.map((s, i) => {
                const m = microSkill(s.micro_skill_id);
                return (
                  <div key={s.micro_skill_id}>
                    <div className="mb-1 flex justify-between text-[12.5px]">
                      <span className="text-navy">{m ? t({ en: m.name_en, fr: m.name_fr }) : s.micro_skill_id}</span>
                      <span className="font-mono text-slate-ink">{Math.round(s.p_mastery * 100)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-navy/[0.06]">
                      <motion.div className={cn("h-full rounded-full", s.p_mastery >= 0.8 ? "bg-mint" : s.p_mastery >= 0.5 ? "bg-gold" : "bg-maple-400")} initial={{ width: 0 }} animate={{ width: `${s.p_mastery * 100}%` }} transition={{ delay: i * 0.06, duration: 0.9 }} />
                    </div>
                  </div>
                );
              })}
              {!weakestMicro.length && <p className="text-[13px] text-slate-ink">{t({ en: "Appears after your first scored attempt.", fr: "Apparaît après votre premier essai noté." })}</p>}
            </div>
          </section>
        </div>
      )}

      <AnimatePresence>{reviewing && <ReviewSession entries={due} onClose={() => (setReviewing(false), load())} />}</AnimatePresence>
    </div>
  );
}

function ReviewSession({ entries, onClose }: { entries: GenomeEntry[]; onClose: () => void }) {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState<null | boolean>(null);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const started = useRef(Date.now());
  const e = entries[i];
  const items = e ? GENOME_DRILLS[e.error_type] : undefined;
  const item = items ? items[(e.card.reps ?? 0) % items.length] : null;
  const meta = e ? ERROR_META[e.error_type] : null;
  const intervals = useMemo(() => (e ? previewIntervals(e.card) : null), [e]);

  useEffect(() => {
    started.current = Date.now();
    setAnswer(item?.wrong ?? "");
    setChecked(null);
    setRevealed(false);
  }, [i, item]);

  async function grade(g: ReviewGrade) {
    if (!e) return;
    setBusy(true);
    await data.reviewGenome(e.error_type, g, Math.max(20, (Date.now() - started.current) / 1000));
    setBusy(false);
    setDone((d) => d + 1);
    setI(i + 1);
  }

  const finished = i >= entries.length;
  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-[80] bg-ink-950/60 backdrop-blur-sm" />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Genome review"
        initial={{ opacity: 0, y: 40, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.97 }}
        className="fixed inset-x-3 bottom-3 z-[81] mx-auto max-h-[92dvh] max-w-xl overflow-y-auto rounded-[28px] bg-paper shadow-2xl sm:top-[8vh] sm:bottom-auto"
      >
        <div className="flex items-center justify-between border-b border-navy/[0.06] px-5 py-4">
          <div className="flex items-center gap-3">
            <Dna size={18} className="text-[#9b8cff]" />
            <span className="text-[14px] font-semibold text-navy">{finished ? t({ en: "Done", fr: "Terminé" }) : `${i + 1} / ${entries.length}`}</span>
          </div>
          <div className="flex flex-1 justify-center gap-1 px-4">
            {entries.map((_, k) => (
              <span key={k} className={cn("h-1.5 flex-1 rounded-full", k < i ? "bg-[#9b8cff]" : k === i ? "bg-navy" : "bg-navy/10")} />
            ))}
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-light" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <AnimatePresence mode="wait">
          {finished ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center px-6 py-12 text-center">
              <motion.span initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 12 }} className="grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-[#9b8cff] to-[#c4b5fd] text-white">
                <Sparkles size={34} />
              </motion.span>
              <h3 className="mt-5 text-xl font-semibold text-navy">{t({ en: `${done} review${done === 1 ? "" : "s"} done`, fr: `${done} révision${done === 1 ? "" : "s"} faite${done === 1 ? "" : "s"}` })}</h3>
              <p className="mt-1 text-[14px] text-slate-ink">{t({ en: "They’ll come back right before you’d forget them.", fr: "Elles reviendront juste avant l’oubli." })}</p>
              <button onClick={onClose} className="mt-6 rounded-xl bg-navy px-5 py-2.5 text-[14px] font-semibold text-white">
                {t({ en: "Close", fr: "Fermer" })}
              </button>
            </motion.div>
          ) : (
            e && (
              <motion.div key={e.error_type + i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} className="space-y-4 p-5 sm:p-6">
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#7c6ce0]">{t(ERROR_LABEL[e.error_type] ?? { en: e.error_type, fr: e.error_type })}</div>
                  {meta && <p className="mt-1 text-[13.5px] leading-relaxed text-slate-ink">{t({ en: meta.why_en, fr: meta.why_fr })}</p>}
                </div>
                {item ? (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-[13px] font-medium text-navy">{t({ en: "Fix the sentence", fr: "Corrigez la phrase" })}</span>
                      <textarea
                        value={answer}
                        onChange={(ev) => (setAnswer(ev.target.value), setChecked(null))}
                        rows={2}
                        lang="fr"
                        spellCheck={false}
                        className={cn("w-full resize-none rounded-xl border bg-white px-4 py-3 font-display text-[1.2rem] text-navy outline-none transition", checked === true ? "border-mint ring-4 ring-mint/15" : checked === false ? "border-maple/50 ring-4 ring-maple/10" : "border-navy/10 focus:border-[#9b8cff]")}
                      />
                    </label>
                    {checked === null && !revealed && (
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => setChecked(checkAnswer(item, answer))} className="rounded-xl bg-navy px-4 py-2.5 text-[13.5px] font-semibold text-white">
                          {t({ en: "Check", fr: "Vérifier" })}
                        </button>
                        <button onClick={() => setRevealed(true)} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[13px] text-slate-ink hover:bg-light">
                          <Lightbulb size={14} /> {t({ en: `Hint: ${item.hint_en}`, fr: `Indice : ${item.hint_fr}` })}
                        </button>
                      </div>
                    )}
                    {(checked !== null || revealed) && (
                      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-xl px-4 py-3", checked ? "bg-mint/[0.12]" : "bg-light")}>
                        <div className={cn("flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider", checked ? "text-emerald-700" : "text-slate-ink")}>
                          {checked ? <Check size={13} /> : <Lightbulb size={13} />} {checked ? t({ en: "Correct", fr: "Correct" }) : t({ en: "Answer", fr: "Réponse" })}
                        </div>
                        <p className="mt-1 font-display text-[1.15rem] text-navy">{item.answers[0]}</p>
                      </motion.div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl bg-light px-4 py-3 text-[14px] text-navy">
                    {meta ? t({ en: meta.drill_en, fr: meta.drill_fr }) : t({ en: "Practise this once out loud, then rate how it went.", fr: "Pratiquez une fois à voix haute, puis évaluez." })}
                  </div>
                )}
                {(checked !== null || revealed || !item) && intervals && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <div className="mb-2 text-[12.5px] text-slate-ink">{t({ en: "How well did you know it?", fr: "Vous le maîtrisiez comment ?" })}</div>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          ["again", t({ en: "Again", fr: "À revoir" }), "bg-maple/10 text-maple"],
                          ["hard", t({ en: "Hard", fr: "Difficile" }), "bg-gold/20 text-amber-700"],
                          ["good", t({ en: "Good", fr: "Bien" }), "bg-teal/10 text-teal"],
                          ["easy", t({ en: "Easy", fr: "Facile" }), "bg-mint/15 text-emerald-700"],
                        ] as [ReviewGrade, string, string][]
                      ).map(([g, l, c]) => (
                        <button key={g} disabled={busy} onClick={() => grade(g)} className={cn("rounded-xl px-2 py-2.5 text-center transition hover:scale-[1.03] disabled:opacity-50", c)}>
                          <div className="text-[13px] font-semibold">{l}</div>
                          <div className="font-mono text-[11px] opacity-70">{intervals[g]}</div>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
                <div className="text-[11.5px] text-slate-ink">{t({ en: `Practises: ${ERROR_MICRO[e.error_type] ?? "—"}`, fr: `Travaille : ${ERROR_MICRO[e.error_type] ?? "—"}` })}</div>
              </motion.div>
            )
          )}
        </AnimatePresence>
      </motion.div>
    </>
  );
}

function DnaHelix() {
  return (
    <svg viewBox="0 0 120 80" className="h-20 w-32" aria-hidden>
      {Array.from({ length: 12 }).map((_, i) => {
        const x = 8 + i * 9.5;
        return (
          <motion.g key={i} animate={{ scaleY: [1, -1, 1] }} transition={{ duration: 3, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }} style={{ transformOrigin: `${x}px 40px` }}>
            <line x1={x} y1={18} x2={x} y2={62} stroke="rgba(255,255,255,0.18)" strokeWidth="2" />
            <circle cx={x} cy={18} r="4" fill="#c4b5fd" />
            <circle cx={x} cy={62} r="4" fill="#5fd4f4" />
          </motion.g>
        );
      })}
    </svg>
  );
}
