"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, AudioLines, BookOpenCheck, ChevronDown, FlaskConical, Info, Mic, Pause, Play, Share2, Sparkles, Target, Volume2, Wand2, X } from "lucide-react";
import { AnimatedNumber } from "@/components/fx/AnimatedNumber";
import { CRIT_LABEL, ScaleBar } from "@/components/writing/ResultView";
import { ExaminerAvatar } from "./Avatar";
import { ShareCardButton } from "@/components/share/ShareCard";
import { pickBestSentence } from "@/lib/share/sentence";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { getClip } from "@/lib/speaking/audio-store";
import { speak } from "@/lib/speaking/tts";
import { personaById, SPEAKING_BLUEPRINTS, voiceFor } from "@/lib/speaking/content";
import type { Attempt, SpeakingMoment, SpeakingSession } from "@/lib/types";
import { L1Terms } from "@/components/coach/L1Hint";
import { cn } from "@/lib/cn";

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } };
const rise = { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } } };

/** One shared player: plays a learner clip from an offset, or speaks text with the examiner voice. */
function usePlayer(session: SpeakingSession | null) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const cancel = useRef<() => void>(() => {});
  const stop = () => {
    audio.current?.pause();
    cancel.current();
    setPlaying(null);
  };
  useEffect(() => () => stop(), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function clip(id: string, audioKey: string | null, fromMs = 0, forMs?: number) {
    stop();
    if (!audioKey) return false;
    const blob = await getClip(audioKey);
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    audio.current = a;
    setPlaying(id);
    a.onloadedmetadata = () => {
      // PRD AC: tapping a highlight plays audio from start_ms − 500
      a.currentTime = Math.max(0, (fromMs - 500) / 1000);
    };
    a.onended = () => (setPlaying(null), URL.revokeObjectURL(url));
    if (forMs) setTimeout(() => audio.current === a && (a.pause(), setPlaying(null)), forMs + 500);
    await a.play().catch(() => setPlaying(null));
    return true;
  }
  function say(id: string, text: string) {
    stop();
    const persona = personaById(session?.persona_id);
    const v = voiceFor(persona.id, session?.accent ?? "qc");
    setPlaying(id);
    const s = speak(text, { accent: session?.accent ?? "qc", style: "neutral", speed: v.speed * 0.95, gender: v.gender });
    cancel.current = s.cancel;
    s.done.then(() => setPlaying((p) => (p === id ? null : p)));
  }
  return { playing, clip, say, stop };
}

export function SpeakingResultView({ attempt, target = 7 }: { attempt: Attempt; target?: number }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const r = attempt.speaking_result!;
  const [session, setSession] = useState<SpeakingSession | null>(null);
  const [showPanel, setShowPanel] = useState(false);
  const [shared, setShared] = useState(false);
  const bp = SPEAKING_BLUEPRINTS.find((b) => b.id === attempt.blueprint_id);
  const player = usePlayer(session);

  useEffect(() => {
    if (attempt.session_id) data.getSpeakingSession(attempt.session_id).then(setSession);
  }, [attempt.session_id]);

  const persona = personaById(session?.persona_id);
  const turn = (idx: number) => session?.turns.find((x) => x.idx === idx) ?? null;
  const sig = r.signals;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      {/* hero */}
      <motion.section variants={rise} className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className={cn("absolute -right-20 -top-20 h-72 w-72 rounded-full blur-3xl", r.overall >= target ? "bg-mint/30" : "bg-maple/35")} />
        <div className="absolute -bottom-24 left-0 h-60 w-60 rounded-full blur-3xl" style={{ background: `hsl(${persona.hue} 70% 45% / 0.35)` }} />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">{bp?.name}</span>
            <span className="rounded-full bg-gold/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">{t({ en: "Beta estimate", fr: "Estimation bêta" })}</span>
            {r.model_version.startsWith("gemini") ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-aqua/15 px-3 py-1 text-[11px] font-medium text-aqua" title={`${r.model_version} from the transcript + speech signals · pronunciation not scored yet`} data-testid="ai-scored">
                <Sparkles size={11} /> {t({ en: "AI scoring · not yet examiner-checked", fr: "Notation IA · pas encore vérifiée par examinateur" })}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white/55">
                <FlaskConical size={11} /> {t({ en: "Preview scoring (simulated)", fr: "Notation d’aperçu (simulée)" })}
              </span>
            )}
          </div>
          <div className="mt-6 grid gap-8 md:grid-cols-[auto_1fr] md:items-end">
            <div className="flex items-end gap-5">
              <ExaminerAvatar persona={persona} state="idle" size={78} className="mb-2 hidden sm:block" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{r.uncertain ? t({ en: "Likely range", fr: "Fourchette probable" }) : t({ en: "Estimated speaking NCLC", fr: "NCLC oral estimé" })}</div>
                {r.uncertain ? (
                  <div className="mt-2 font-display text-[4.4rem] leading-[0.9]">
                    {r.ci_low.toFixed(1)}
                    <span className="mx-2 text-white/40">–</span>
                    {r.ci_high.toFixed(1)}
                  </div>
                ) : (
                  <div className="mt-2 flex items-end gap-3">
                    <span className={cn("font-display text-[6.2rem] leading-[0.82]", r.overall >= target ? "text-mint" : "text-gradient-maple")}>
                      <AnimatedNumber value={r.overall} decimals={1} duration={1.4} from={3} />
                    </span>
                    <span className="mb-3 font-mono text-[15px] text-white/55">± {((r.ci_high - r.ci_low) / 2).toFixed(1)}</span>
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <ScaleBar r={r} target={target} />
              <p className="flex gap-2 text-[13.5px] text-white/70">
                {r.uncertain && <Info size={15} className="mt-0.5 shrink-0 text-gold" />}
                {r.uncertain
                  ? t({ en: `Our graders disagreed by ${r.disagreement.toFixed(1)} levels, so we show a range.`, fr: `Nos correcteurs divergent de ${r.disagreement.toFixed(1)} niveau : nous affichons une fourchette.` })
                  : r.overall >= target
                    ? t({ en: `At or above ${target}. Now hold it at higher pressure.`, fr: `Au niveau ${target} ou plus. Tenez-le maintenant avec plus de pression.` })
                    : t({ en: `${(target - r.overall).toFixed(1)} from ${target}. Replay the moments below.`, fr: `À ${(target - r.overall).toFixed(1)} du ${target}. Réécoutez les moments ci-dessous.` })}
              </p>
            </div>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {r.criteria.map((c, i) => (
              <motion.div key={c.key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.07 }} className="rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10">
                <div className="flex items-baseline justify-between">
                  <span className="text-[12px] text-white/60">{t(CRIT_LABEL[c.key] ?? { en: c.key, fr: c.key })}</span>
                  <span className={cn("font-mono text-[15px] font-semibold", c.nclc >= target ? "text-mint" : c.nclc >= target - 1 ? "text-gold" : "text-maple-300")}>{c.nclc.toFixed(1)}</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div className={cn("h-full rounded-full", c.nclc >= target ? "bg-mint" : c.nclc >= target - 1 ? "bg-gold" : "bg-maple-400")} initial={{ width: 0 }} animate={{ width: `${((c.nclc - 3) / 7) * 100}%` }} transition={{ delay: 0.7 + i * 0.07, duration: 1 }} />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      {/* moments */}
      {r.moments.length > 0 && (
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-navy">
              <AudioLines size={15} className="text-maple" /> {t({ en: "Replay the moments", fr: "Réécoutez les moments" })}
            </h3>
            <span className="text-[11.5px] text-slate-ink">{t({ en: "jumps to ½ s before", fr: "démarre ½ s avant" })}</span>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {r.moments.map((m, i) => (
              <Moment key={i} m={m} i={i} hasAudio={!!turn(m.turn_idx)?.audio_key} player={player} audioKey={turn(m.turn_idx)?.audio_key ?? null} />
            ))}
          </div>
        </motion.section>
      )}

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <motion.section variants={rise} className="rounded-[24px] border border-mint/30 bg-gradient-to-br from-mint/[0.12] to-white p-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            <Sparkles size={15} /> {t({ en: "Best moment", fr: "Meilleur moment" })}
          </div>
          <p className="mt-3 text-[1.2rem] font-semibold leading-snug text-navy first-letter:uppercase">{t(r.feedback.strength)}.</p>
        </motion.section>
        <motion.section variants={rise} className="ring-conic relative overflow-hidden rounded-[24px] bg-white p-6">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-maple">
            <Target size={15} /> {t({ en: "Your one Top Fix", fr: "Votre correction clé" })}
          </div>
          <h3 className="mt-3 text-[1.3rem] font-semibold leading-snug text-navy">{t({ en: r.feedback.top_fix.title_en, fr: r.feedback.top_fix.title_fr })}</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-ink">{t({ en: r.feedback.top_fix.why_en, fr: r.feedback.top_fix.why_fr })}</p>
          <div className="mt-4 space-y-2">
            <div className="flex gap-3 rounded-xl bg-maple/[0.06] px-4 py-3">
              <X size={16} className="mt-1 shrink-0 text-maple" />
              <p className="font-display text-[1.08rem] text-navy/80">{r.feedback.top_fix.example_before}</p>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-mint/[0.12] px-4 py-3">
              <Wand2 size={16} className="shrink-0 text-emerald-600" />
              <p className="flex-1 font-display text-[1.08rem] text-navy">{r.feedback.top_fix.example_after}</p>
              <PlayBtn on={player.playing === "fix"} onClick={() => (player.playing === "fix" ? player.stop() : player.say("fix", r.feedback.top_fix.example_after))} label={t({ en: "Hear it", fr: "Écouter" })} />
            </div>
          </div>
          <L1Terms errorTypes={r.errors.map((e) => e.type)} />
        </motion.section>
      </div>

      {/* say it better */}
      {r.say_it_better && (
        <motion.section variants={rise} className="grain relative isolate overflow-hidden rounded-[24px] bg-navy p-6 text-white sm:p-7">
          <div className="absolute -right-16 -top-16 h-52 w-52 rounded-full bg-gold/25 blur-3xl" />
          <div className="relative">
            <h3 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-gold">
              <Mic size={15} /> {t({ en: "Say it better", fr: "Dites-le mieux" })}
            </h3>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-[11.5px] uppercase tracking-wider text-white/50">
                  {t({ en: "You said", fr: "Vous avez dit" })}
                  {turn(r.say_it_better.turn_idx)?.audio_key && <PlayBtn dark on={player.playing === "mine"} onClick={() => (player.playing === "mine" ? player.stop() : player.clip("mine", turn(r.say_it_better!.turn_idx)!.audio_key))} label={t({ en: "Mine", fr: "Moi" })} />}
                </div>
                <p className="mt-2 font-display text-[1.15rem] leading-snug text-white/80">{r.say_it_better.original}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-gold/40">
                <div className="flex items-center justify-between text-[11.5px] uppercase tracking-wider text-gold">
                  {t({ en: "A stronger version", fr: "Une version plus forte" })}
                  <PlayBtn dark on={player.playing === "model"} onClick={() => (player.playing === "model" ? player.stop() : player.say("model", r.say_it_better!.better))} label={t({ en: "Model", fr: "Modèle" })} />
                </div>
                <p className="mt-2 font-display text-[1.15rem] leading-snug text-white">{r.say_it_better.better}</p>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* fluency */}
      <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-navy">{t({ en: "Fluency signals", fr: "Signaux d’aisance" })}</h3>
          {sig.estimated && <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] text-amber-700">{t({ en: "some timings estimated (typed or no word timestamps)", fr: "certains temps estimés (réponses tapées ou sans horodatage)" })}</span>}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat label={t({ en: "Speech rate", fr: "Débit" })} value={`${Math.round(sig.speech_rate_wpm)}`} unit="wpm" good={sig.speech_rate_wpm >= 100 && sig.speech_rate_wpm <= 175} />
          <Stat label={t({ en: "Articulation", fr: "Articulation" })} value={`${Math.round(sig.articulation_rate_wpm)}`} unit="wpm" />
          <Stat label={t({ en: "Pauses > 1 s", fr: "Pauses > 1 s" })} value={`${Math.round(sig.long_pause_ratio * 100)}`} unit="%" good={sig.long_pause_ratio <= 0.25} />
          <Stat label={t({ en: "Fillers (euh…)", fr: "Hésitations (euh…)" })} value={String(sig.filled_pauses)} good={sig.filled_pauses <= 2} />
          <Stat label={t({ en: "Words per run", fr: "Mots par élan" })} value={sig.mean_length_of_run.toFixed(1)} />
          <Stat label={t({ en: "Word variety", fr: "Variété" })} value={`${Math.round(sig.type_token_ratio * 100)}`} unit="%" />
          <Stat label={t({ en: "Richer words", fr: "Mots riches" })} value={`${Math.round(sig.advanced_vocab_share * 100)}`} unit="%" />
          <Stat label={t({ en: "You spoke", fr: "Temps de parole" })} value={`${Math.floor(sig.learner_seconds / 60)}:${String(sig.learner_seconds % 60).padStart(2, "0")}`} />
        </div>
        <p className="mt-3 text-[12px] text-slate-ink">{t({ en: "Pronunciation scoring joins these once the speech provider is connected — it’s never the only basis of a score.", fr: "La prononciation s’ajoutera une fois le fournisseur vocal connecté — elle n’est jamais le seul critère." })}</p>
      </motion.section>

      {/* transcript */}
      {session && (
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-navy">{t({ en: "Transcript", fr: "Transcription" })}</h3>
          <div className="mt-4 flex flex-col gap-2.5">
            {session.turns.map((x) => (
              <div key={x.idx} className={cn("flex max-w-[86%] items-start gap-2 rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed", x.speaker === "examiner" ? "self-start bg-light text-navy" : "self-end bg-navy text-white")}>
                <span className="flex-1">{x.text}</span>
                {x.audio_key && (
                  <button onClick={() => (player.playing === `t${x.idx}` ? player.stop() : player.clip(`t${x.idx}`, x.audio_key))} className="mt-0.5 shrink-0 rounded-full bg-white/15 p-1 hover:bg-white/25" aria-label="Play this answer">
                    {player.playing === `t${x.idx}` ? <Pause size={12} /> : <Play size={12} className="fill-white" />}
                  </button>
                )}
              </div>
            ))}
          </div>
        </motion.section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-6">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.16em] text-teal">{t({ en: "Coach summary", fr: "Résumé du coach" })}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-navy">{t({ en: r.feedback.summary_en, fr: r.feedback.summary_fr })}</p>
          {r.feedback.l1 && r.feedback.l1 !== "en" && <p className="mt-3 rounded-xl bg-light p-3 text-[12.5px] text-slate-ink">{t({ en: "Explanations in your first language appear once AI scoring is connected.", fr: "Les explications dans votre langue maternelle apparaîtront avec la notation IA." })}</p>}
        </motion.section>
        <motion.section variants={rise} className="rounded-[24px] border border-navy/[0.07] bg-white p-6">
          <h3 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-navy">
            <BookOpenCheck size={15} /> {t({ en: "Drills for you", fr: "Exercices pour vous" })}
          </h3>
          <ol className="mt-4 space-y-2.5">
            {r.feedback.drills.map((d, i) => (
              <li key={i} className="flex gap-3 rounded-2xl bg-light/80 p-3.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-navy font-mono text-[12px] font-semibold text-white">{i + 1}</span>
                <div>
                  <div className="text-[14px] text-navy">{t({ en: d.prompt_en, fr: d.prompt_fr })}</div>
                  <div className="mt-0.5 font-mono text-[10.5px] uppercase tracking-wider text-slate-ink">{d.micro_skill_id}</div>
                </div>
              </li>
            ))}
          </ol>
        </motion.section>
      </div>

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
                <div className="flex justify-between text-[12px] text-slate-ink">
                  <span className="font-mono uppercase">{v.grader}</span>
                  <span>{v.provider}</span>
                </div>
                <div className="mt-1 font-display text-3xl text-navy">{v.overall.toFixed(1)}</div>
              </div>
            ))}
            <p className="text-[12.5px] leading-relaxed text-slate-ink sm:col-span-3">
              {r.model_version.startsWith("gemini")
                ? t({
                    en: `An AI examiner read your transcript; rule checks give a second opinion and your timing sets fluency. Disagreement ${r.disagreement.toFixed(1)}. Model ${r.model_version}. Pronunciation isn’t scored yet.`,
                    fr: `Un examinateur IA a lu votre transcription ; des règles donnent un second avis et votre débit fixe l’aisance. Écart ${r.disagreement.toFixed(1)}. Modèle ${r.model_version}. La prononciation n’est pas encore notée.`,
                  })
                : t({
                    en: `Signals from your timing feed three graders; a judge takes the median per criterion. Disagreement ${r.disagreement.toFixed(1)} (over 1.0 shows a range). Calibrator ${r.model_version}.`,
                    fr: `Les signaux de votre débit alimentent trois correcteurs ; un juge retient la médiane par critère. Écart ${r.disagreement.toFixed(1)} (au-delà de 1,0, une fourchette). Calibrage ${r.model_version}.`,
                  })}
            </p>
          </div>
        </motion.div>
      </motion.section>

      <motion.div variants={rise} className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link href={`/app/speak/${attempt.blueprint_id}`} className="inline-flex items-center gap-2 rounded-xl border border-navy/10 bg-white px-5 py-3 text-[14px] font-medium text-navy transition hover:border-navy/30">
            <Mic size={16} /> {t({ en: "Go again", fr: "Recommencer" })}
          </Link>
          <ShareCardButton
            className="h-auto rounded-xl border border-navy/10 px-5 py-3 text-[14px] text-navy"
            card={{ score: r.overall, skillEn: "Speaking", skillFr: "Expression orale", task: (bp?.name ?? attempt.blueprint_id).replace(/_/g, " "), quote: pickBestSentence(attempt.response_text, r.errors), firstName: profile?.display_name?.split(" ")[0] ?? null }}
          />
          {profile?.consent_research && attempt.session_id && (
            <button
              disabled={shared}
              onClick={async () => {
                await data.createSpeakingGoldSample(attempt.session_id!);
                setShared(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-navy/10 bg-white px-4 py-3 text-[13.5px] text-navy transition hover:border-navy/30 disabled:opacity-60"
            >
              <Share2 size={15} /> {shared ? t({ en: "Shared with examiners ✓", fr: "Partagé avec les examinateurs ✓" }) : t({ en: "Help calibrate (share anonymously)", fr: "Aider le calibrage (partage anonyme)" })}
            </button>
          )}
        </div>
        <Link href="/app" className="group inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-[14px] font-semibold text-white transition hover:bg-navy-700">
          {t({ en: "See my Level meter", fr: "Voir ma jauge" })} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
        </Link>
      </motion.div>
    </motion.div>
  );
}

function Moment({ m, i, hasAudio, audioKey, player }: { m: SpeakingMoment; i: number; hasAudio: boolean; audioKey: string | null; player: ReturnType<typeof usePlayer> }) {
  const { t } = useI18n();
  const id = `m${i}`;
  const err = m.type === "error";
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.1 }} className={cn("flex flex-col rounded-2xl p-4", err ? "bg-maple/[0.06]" : "bg-mint/[0.1]")}>
      <div className={cn("text-[11.5px] font-semibold uppercase tracking-wider", err ? "text-maple" : "text-emerald-700")}>{t({ en: m.note_en, fr: m.note_fr })}</div>
      <p className="mt-2 font-display text-[1.15rem] leading-snug text-navy">
        <span className={err ? "text-maple line-through decoration-maple/50" : ""}>« {m.excerpt} »</span>
        {m.correction && (
          <>
            {" "}
            → <span className="text-emerald-700">{m.correction}</span>
          </>
        )}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        {hasAudio ? (
          <PlayBtn on={player.playing === id} onClick={() => (player.playing === id ? player.stop() : player.clip(id, audioKey, m.start_ms, m.end_ms - m.start_ms + 1500))} label={`${t({ en: "Replay", fr: "Réécouter" })} · ${(Math.max(0, m.start_ms - 500) / 1000).toFixed(1)} s`} />
        ) : (
          <span className="text-[11.5px] text-slate-ink">{t({ en: "Typed answer — no recording", fr: "Réponse tapée — pas d’enregistrement" })}</span>
        )}
        {m.correction && <PlayBtn on={player.playing === `${id}c`} onClick={() => (player.playing === `${id}c` ? player.stop() : player.say(`${id}c`, m.correction!))} label={t({ en: "Hear it right", fr: "Bonne version" })} icon="voice" />}
      </div>
    </motion.div>
  );
}

function PlayBtn({ on, onClick, label, dark, icon = "play" }: { on: boolean; onClick: () => void; label: string; dark?: boolean; icon?: "play" | "voice" }) {
  return (
    <button onClick={onClick} className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition", dark ? "bg-white/15 text-white hover:bg-white/25" : "bg-white text-navy ring-1 ring-navy/10 hover:ring-navy/30")}>
      {on ? <Pause size={12} /> : icon === "voice" ? <Volume2 size={12} /> : <Play size={12} className={dark ? "fill-white" : "fill-navy"} />} {label}
    </button>
  );
}

function Stat({ label, value, unit, good }: { label: string; value: string; unit?: string; good?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-3.5", good === undefined ? "bg-light/80" : good ? "bg-mint/[0.1]" : "bg-gold/[0.12]")}>
      <div className="text-[11.5px] text-slate-ink">{label}</div>
      <div className="mt-1 font-mono text-[1.3rem] font-semibold text-navy">
        {value}
        {unit && <span className="ml-0.5 text-[12px] font-normal text-slate-ink">{unit}</span>}
      </div>
    </div>
  );
}
