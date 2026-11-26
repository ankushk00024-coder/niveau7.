"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Eye, Keyboard, Layers, Loader2, Mic, MessageSquareWarning, PenLine, RotateCcw, Square, Swords, Timer } from "lucide-react";
import { Waveform } from "@/components/speaking/Waveform";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { ARMOUR_DRILLS } from "@/lib/engage/drills";
import { useRecorder } from "@/lib/speaking/useRecorder";
import type { ArmourDrill, ArmourResult } from "@/lib/types";
import { cn } from "@/lib/cn";

const KINDS = [
  { kind: "frame", icon: Layers, en: "Argument frames", fr: "Cadres d’argumentation", sub_en: "Claim → reason → example → concession → rebuttal", sub_fr: "Idée → raison → exemple → concession → réfutation" },
  { kind: "ladder", icon: PenLine, en: "Connector ladders", fr: "Échelles de connecteurs", sub_en: "Climb from NCLC 5 to 8+ one connector at a time", sub_fr: "Montez du NCLC 5 au 8+ connecteur par connecteur" },
  { kind: "objection", icon: MessageSquareWarning, en: "Objection handling", fr: "Répondre aux objections", sub_en: "Timed spoken answers, 30–60 seconds", sub_fr: "Réponses orales chronométrées, 30–60 secondes" },
] as const;
const STEP_LABEL: Record<string, { en: string; fr: string }> = {
  claim: { en: "Claim", fr: "Idée" },
  reason: { en: "Reason", fr: "Raison" },
  example: { en: "Example", fr: "Exemple" },
  concession: { en: "Concession", fr: "Concession" },
  rebuttal: { en: "Rebuttal", fr: "Réfutation" },
};

export default function ArmourPage() {
  return (
    <Suspense>
      <Armour />
    </Suspense>
  );
}

function Armour() {
  const { t } = useI18n();
  const missionId = useSearchParams().get("mission");
  const [drill, setDrill] = useState<ArmourDrill | null>(null);

  // a mission opens straight into a drill
  useEffect(() => {
    if (missionId && !drill) setDrill(ARMOUR_DRILLS[Math.floor(Math.random() * ARMOUR_DRILLS.length)]);
  }, [missionId, drill]);

  return (
    <div className="space-y-5">
      <Link href="/app/train" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Practice", fr: "Pratique" })}
      </Link>
      <AnimatePresence mode="wait">
        {drill ? (
          <motion.div key={drill.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <DrillRunner drill={drill} missionId={missionId} onBack={() => setDrill(null)} />
          </motion.div>
        ) : (
          <motion.div key="lib" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
            <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
              <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-mint/25 blur-3xl" />
              <div className="absolute -bottom-24 left-0 h-64 w-64 rounded-full bg-maple/25 blur-3xl" />
              <div className="relative max-w-xl">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                  <Swords size={13} className="text-mint" /> Opinion practice
                </span>
                <h1 className="mt-4 text-[2.1rem] font-semibold leading-[1.05] tracking-[-0.03em]">
                  {t({ en: "Build arguments that", fr: "Construisez des arguments qui" })} <span className="font-display font-normal italic text-mint">{t({ en: "don’t crack.", fr: "tiennent." })}</span>
                </h1>
                <p className="mt-3 text-[15px] leading-relaxed text-white/65">
                  {t({
                    en: "Short drills for TEF Section B and TCF Tâche 3: frame your point, climb the connector ladder, and stay calm when someone pushes back.",
                    fr: "De courts exercices pour la section B du TEF et la tâche 3 du TCF : structurez votre idée, montez l’échelle des connecteurs, restez calme face aux objections.",
                  })}
                </p>
              </div>
            </section>
            {KINDS.map((k, gi) => (
              <section key={k.kind}>
                <div className="mb-3 flex items-center gap-2.5">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy text-white">
                    <k.icon size={15} />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold text-navy">{t(k)}</h2>
                    <p className="text-[12.5px] text-slate-ink">{t({ en: k.sub_en, fr: k.sub_fr })}</p>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {ARMOUR_DRILLS.filter((d) => d.kind === k.kind || (k.kind === "objection" && d.kind === "frame" && d.format === "spoken")).filter((d) => !(k.kind === "frame" && d.format === "spoken")).map((d, i) => (
                    <motion.button
                      key={d.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: gi * 0.08 + i * 0.05 }}
                      whileHover={{ y: -3 }}
                      onClick={() => setDrill(d)}
                      className="flex h-full flex-col rounded-2xl border border-navy/[0.07] bg-white p-4 text-left transition hover:border-navy/25 hover:shadow-[0_12px_30px_-20px_rgba(20,33,61,0.6)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider", d.format === "spoken" ? "bg-maple/10 text-maple" : "bg-teal/10 text-teal")}>
                          {d.format === "spoken" ? <Mic size={10} /> : <PenLine size={10} />} {d.format === "spoken" ? `${d.seconds}s` : t({ en: "written", fr: "écrit" })}
                        </span>
                        <span className="font-mono text-[11px] text-slate-ink">NCLC {d.level}</span>
                      </div>
                      <div className="mt-2.5 font-semibold text-navy">{t({ en: d.title_en, fr: d.title_fr })}</div>
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-slate-ink">{d.prompt_fr}</p>
                      {d.steps && (
                        <div className="mt-auto flex flex-wrap gap-1 pt-3">
                          {d.steps.map((s) => (
                            <span key={s} className="rounded-md bg-light px-1.5 py-0.5 text-[10.5px] text-slate-ink">
                              {t(STEP_LABEL[s])}
                            </span>
                          ))}
                        </div>
                      )}
                    </motion.button>
                  ))}
                </div>
              </section>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DrillRunner({ drill, missionId, onBack }: { drill: ArmourDrill; missionId: string | null; onBack: () => void }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const spoken = drill.format === "spoken";
  const canRecord = spoken && !!profile?.consent_voice;
  const [mode, setMode] = useState<"voice" | "typed">(canRecord ? "voice" : "typed");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ArmourResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [showModel, setShowModel] = useState(false);
  const [left, setLeft] = useState(drill.seconds ?? 0);
  const [recState, setRecState] = useState<"idle" | "rec" | "review">("idle");
  const started = useRef(Date.now());
  const stopRef = useRef<() => void>(() => {});
  const rec = useRecorder({ lang: "fr-CA", onAutoStop: () => stopRef.current() });

  useEffect(() => {
    if (recState !== "rec") return;
    if (left <= 0) {
      stopRef.current();
      return;
    }
    const id = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(id);
  }, [recState, left]);

  async function startRec() {
    setLeft(drill.seconds ?? 45);
    const ok = await rec.start();
    if (ok) setRecState("rec");
    else setMode("typed");
  }
  async function stopRec() {
    if (recState !== "rec") return;
    const r = await rec.stop();
    setText(r.transcript);
    setRecState("review");
  }
  stopRef.current = stopRec;

  async function submit() {
    if (!text.trim()) return;
    setBusy(true);
    const r = await data.submitArmour(drill.id, { text, input: spoken && mode === "voice" ? "voice" : "typed", durationMs: Date.now() - started.current, missionId });
    setResult(r);
    setBusy(false);
  }
  function retry() {
    setResult(null);
    setText("");
    setRecState("idle");
    setShowModel(false);
    started.current = Date.now();
  }

  const R = 34;
  const C = 2 * Math.PI * R;
  return (
    <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-mint/25 blur-3xl" />
        <div className="relative">
          <button onClick={onBack} className="inline-flex items-center gap-1.5 text-[12.5px] text-white/60 hover:text-white">
            <ArrowLeft size={13} /> {t({ en: "All drills", fr: "Tous les exercices" })}
          </button>
          <div className="mt-4 flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px]">NCLC {drill.level}</span>
            {spoken && (
              <span className="inline-flex items-center gap-1 rounded-full bg-maple/25 px-2.5 py-0.5 text-[11px] text-maple-300">
                <Timer size={11} /> {drill.seconds}s
              </span>
            )}
          </div>
          <h1 className="mt-3 text-[1.7rem] font-semibold leading-tight tracking-[-0.02em]">{t({ en: drill.title_en, fr: drill.title_fr })}</h1>
          <p className="mt-4 font-display text-[1.25rem] leading-snug text-white/90">{drill.prompt_fr}</p>
          <p className="mt-4 rounded-xl bg-white/[0.06] px-4 py-3 text-[13px] text-white/65">{t({ en: drill.hint_en, fr: drill.hint_fr })}</p>
          {drill.steps && (
            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              {drill.steps.map((s, i) => {
                const hit = result?.steps_found.includes(s);
                const miss = result?.steps_missing.includes(s);
                return (
                  <span key={s} className="flex items-center gap-1.5">
                    <motion.span animate={hit ? { scale: [1, 1.15, 1] } : {}} className={cn("rounded-full px-3 py-1 text-[12px] font-medium", hit ? "bg-mint text-ink-900" : miss ? "bg-maple/30 text-maple-300" : "bg-white/10 text-white/70")}>
                      {hit && <Check size={11} className="mr-1 inline" strokeWidth={3} />}
                      {t(STEP_LABEL[s])}
                    </motion.span>
                    {i < drill.steps!.length - 1 && <span className="text-white/30">→</span>}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <AnimatePresence mode="wait">
          {!result ? (
            <motion.div key="in" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4 rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
              {spoken && (
                <div className="flex gap-2">
                  <button onClick={() => setMode("voice")} disabled={!canRecord} aria-pressed={mode === "voice"} className={cn("flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-[13.5px] font-medium disabled:opacity-40", mode === "voice" ? "border-navy bg-navy text-white" : "border-navy/10 text-navy")}>
                    <Mic size={15} /> {t({ en: "Speak", fr: "Parler" })}
                  </button>
                  <button onClick={() => setMode("typed")} aria-pressed={mode === "typed"} className={cn("flex flex-1 items-center justify-center gap-2 rounded-xl border py-2.5 text-[13.5px] font-medium", mode === "typed" ? "border-navy bg-navy text-white" : "border-navy/10 text-navy")}>
                    <Keyboard size={15} /> {t({ en: "Type", fr: "Écrire" })}
                  </button>
                </div>
              )}
              {spoken && !canRecord && <p className="text-[12px] text-slate-ink">{t({ en: "Allow voice recording in your profile to answer out loud.", fr: "Autorisez l’enregistrement vocal dans votre profil pour répondre à l’oral." })}</p>}
              {spoken && mode === "voice" && recState !== "review" ? (
                <div className="flex flex-col items-center gap-4 py-4">
                  <div className="relative h-24 w-24">
                    <svg viewBox="0 0 80 80" className="absolute inset-0 -rotate-90">
                      <circle cx="40" cy="40" r={R} fill="none" stroke="rgba(20,33,61,0.08)" strokeWidth="5" />
                      <motion.circle cx="40" cy="40" r={R} fill="none" stroke="#ff4458" strokeWidth="5" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - left / (drill.seconds ?? 45)) }} transition={{ ease: "linear", duration: 1 }} />
                    </svg>
                    <button onClick={recState === "rec" ? stopRec : startRec} className={cn("absolute inset-3 grid place-items-center rounded-full text-white shadow-lg", recState === "rec" ? "bg-maple-400" : "bg-maple")} aria-label={recState === "rec" ? "Stop" : "Start speaking"}>
                      {recState === "rec" ? <Square size={20} className="fill-white" /> : <Mic size={26} />}
                    </button>
                  </div>
                  <div className="font-mono text-2xl font-semibold tabular-nums text-navy">{recState === "rec" ? `0:${String(left).padStart(2, "0")}` : `0:${String(drill.seconds).padStart(2, "0")}`}</div>
                  <Waveform level={rec.level} bars={36} color="bg-maple-300" className="h-10" />
                  <p className="text-[12.5px] text-slate-ink">{recState === "rec" ? rec.interim || t({ en: "Listening…", fr: "Écoute…" }) : t({ en: "Tap and answer out loud. It stops when time is up.", fr: "Touchez et répondez à voix haute. Arrêt automatique à la fin du temps." })}</p>
                </div>
              ) : (
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium text-navy">{recState === "review" ? (text ? t({ en: "Check the transcript", fr: "Vérifiez la transcription" }) : t({ en: "Type what you said", fr: "Tapez ce que vous avez dit" })) : t({ en: "Your answer", fr: "Votre réponse" })}</span>
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} lang="fr" spellCheck={false} placeholder={t({ en: "Écrivez ici…", fr: "Écrivez ici…" })} className="w-full resize-none rounded-xl border border-navy/10 bg-light/50 px-4 py-3 font-display text-[1.15rem] leading-relaxed text-navy outline-none focus:border-mint focus:bg-white" />
                </label>
              )}
              {(mode === "typed" || recState === "review") && (
                <button onClick={submit} disabled={busy || text.trim().split(/\s+/).length < 3} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy text-[14.5px] font-semibold text-white transition hover:bg-navy-700 disabled:opacity-40">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Swords size={16} />} {t({ en: "Check my armour", fr: "Vérifier mon armure" })}
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div key="res" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
              <div className="flex items-center gap-5 rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
                <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full bg-gradient-to-br from-mint/20 to-teal/10">
                  <span className={cn("font-display text-[2.2rem] leading-none", result.nclc >= 7 ? "text-emerald-700" : "text-navy")}>{result.nclc.toFixed(1)}</span>
                </div>
                <div>
                  <div className="text-[11.5px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "Drill level · quick check", fr: "Niveau de l’exercice · vérification rapide" })}</div>
                  <p className="mt-1 text-[15px] font-medium leading-snug text-navy">{t({ en: result.feedback_en, fr: result.feedback_fr })}</p>
                </div>
              </div>
              {result.connectors_used.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-white px-5 py-4 ring-1 ring-navy/[0.07]">
                  <span className="mr-1 text-[12.5px] text-slate-ink">{t({ en: "Connectors used:", fr: "Connecteurs utilisés :" })}</span>
                  {result.connectors_used.map((c) => (
                    <span key={c} className="rounded-full bg-mint/15 px-2.5 py-0.5 text-[12.5px] font-medium text-emerald-700">
                      {c}
                    </span>
                  ))}
                </div>
              )}
              {result.errors.length > 0 && (
                <div className="rounded-2xl bg-white p-5 ring-1 ring-navy/[0.07]">
                  <div className="text-[12.5px] font-semibold text-maple">{t({ en: "Fix", fr: "À corriger" })}</div>
                  <ul className="mt-2 space-y-1.5">
                    {result.errors.map((e, i) => (
                      <li key={i} className="font-display text-[1.08rem] text-navy">
                        <span className="text-maple line-through decoration-maple/50">{e.excerpt}</span> → <span className="text-emerald-700">{e.correction}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="rounded-2xl bg-white p-5 ring-1 ring-navy/[0.07]">
                <button onClick={() => setShowModel(!showModel)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-teal">
                  <Eye size={14} /> {showModel ? t({ en: "Hide model answer", fr: "Masquer le modèle" }) : t({ en: "Show a model answer", fr: "Voir une réponse modèle" })}
                </button>
                <AnimatePresence>
                  {showModel && (
                    <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pt-3 font-display text-[1.12rem] leading-relaxed text-navy">
                      {drill.model_fr}
                    </motion.p>
                  )}
                </AnimatePresence>
              </div>
              <div className="flex gap-2">
                <button onClick={retry} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-navy/10 bg-white py-3 text-[14px] font-medium text-navy">
                  <RotateCcw size={15} /> {t({ en: "Try again", fr: "Recommencer" })}
                </button>
                {missionId ? (
                  <Link href="/app" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy py-3 text-[14px] font-semibold text-white">
                    {t({ en: "Back to today", fr: "Retour au jour" })}
                  </Link>
                ) : (
                  <button onClick={onBack} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy py-3 text-[14px] font-semibold text-white">
                    {t({ en: "Next drill", fr: "Exercice suivant" })}
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
}
