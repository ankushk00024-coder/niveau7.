"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Loader2, Mic, Play, RotateCcw, Send, Square, Timer, Volume2, VolumeX, X } from "lucide-react";
import { ExaminerAvatar } from "./Avatar";
import { Waveform } from "./Waveform";
import { data } from "@/lib/data";
import { useI18n, type Bi } from "@/lib/i18n";
import { compareHeard } from "@/lib/speech/heard";
import { MarkedWords } from "./MarkedWords";
import { TranslateToEnglish } from "@/components/practice/TranslateToEnglish";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { primeSpeech, speak } from "@/lib/speaking/tts";
import { audioKey, getClip, saveClip } from "@/lib/speaking/audio-store";
import { prewarmExaminer, sayExaminer } from "@/lib/speaking/natural-voice";
import { ownSentences, stockFor } from "@/lib/speaking/examiner";
import { chime } from "@/lib/speaking/chime";
import { typedDurationMs } from "@/lib/ml/speech";
import { ACCENTS, voiceFor, type SpeakingBlueprint } from "@/lib/speaking/content";
import type { LostKind, Persona, SpeakingScenario, SpeakingSession, SpeakingTurn } from "@/lib/types";
import { cn } from "@/lib/cn";

type Phase = "examiner" | "your_turn" | "opening" | "recording" | "transcribing" | "review" | "sending" | "ending";

export function Conversation({
  initial,
  blueprint,
  scenario,
  persona,
  inputMode: initialInput,
  capture,
  canRecord,
  onFinish,
}: {
  initial: SpeakingSession;
  blueprint: SpeakingBlueprint;
  scenario: SpeakingScenario;
  persona: Persona;
  inputMode: "voice" | "typed";
  capture: "hold" | "vad";
  /** voice consent given — without it the mic is never offered */
  canRecord: boolean;
  onFinish: (r: { sessionId: string; attemptId: string | null }) => void;
}) {
  const { t } = useI18n();
  const [session, setSession] = useState(initial);
  const [phase, showPhase] = useState<Phase>("examiner");
  // the ref changes at once, before React draws: a quick second tap, or the examiner finishing a line, sees the real state
  const phaseNow = useRef<Phase>("examiner");
  const setPhase = useCallback((p: Phase) => {
    phaseNow.current = p;
    showPhase(p);
  }, []);
  const lastLine = useRef(false); // the examiner is saying goodbye: the mic stays closed
  const recordingSince = useRef(0);
  // like the real TEF/TCF: in an exam (and practice exams) you answer by speaking only; typing stays for calm practice
  const examMode = initial.mode === "exam" || initial.mode === "duel";
  const [inputMode, setInputMode] = useState(examMode && canRecord ? "voice" : initialInput);
  const [typed, setTyped] = useState("");
  const [review, setReview] = useState<{ text: string; blob: Blob | null; durationMs: number; confidence: number | null } | null>(null);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const startedAt = useRef(Date.now());
  const turnStart = useRef(0);
  const cancelTts = useRef<() => void>(() => {});
  const finished = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);
  const timed = session.mode !== "confidence";
  const lang = ACCENTS.find((a) => a.id === session.accent)?.lang ?? "fr-CA";
  const voice = voiceFor(persona.id, session.accent);

  const stopRef = useRef<() => void>(() => {});
  const rec = useRecorder({ lang, vad: capture === "vad", onAutoStop: () => stopRef.current(), transcribe: (wav) => data.transcribeSpeech(wav), serverFirst: true });

  const remaining = timed ? Math.max(0, blueprint.time_limit_sec - Math.floor((now - startedAt.current) / 1000)) : null;
  const learnerCount = session.turns.filter((x) => x.speaker === "learner").length;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [session.turns.length, phase]);

  const say = useCallback(
    async (turn: SpeakingTurn) => {
      setPhase("examiner");
      // natural recorded voice (the device voice only if it's late or blocked)
      const s = sayExaminer(turn.text, { accent: session.accent, style: turn.voice_style ?? "neutral", speed: voice.speed, gender: voice.gender, persona: persona.id, muted, onMissing: () => setError(t({ en: "The voice didn’t load for part of this line. Read it above, then answer.", fr: "La voix n’a pas chargé pour une partie de cette réplique. Lisez-la ci-dessus, puis répondez." })) });
      cancelTts.current = s.cancel;
      await s.done;
      // unless the learner has already started to answer (they may cut in)
      if (phaseNow.current !== "examiner" || lastLine.current) return;
      setPhase("your_turn");
      turnStart.current = Date.now() - startedAt.current;
    },
    [setPhase, session.accent, voice.speed, voice.gender, muted, persona.id, t],
  );

  // record the fixed lines (interview questions, objections) while the learner speaks, so they play instantly
  useEffect(() => {
    void prewarmExaminer(ownSentences(scenario), stockFor(scenario), { accent: session.accent, gender: voice.gender, persona: persona.id });
  }, [scenario.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = useCallback(
    async (score: boolean) => {
      if (finished.current) return;
      finished.current = true;
      cancelTts.current();
      setPhase("ending");
      try {
        const r = await data.completeSpeaking(session.id, { score });
        onFinish({ sessionId: session.id, attemptId: r.attempt?.id ?? null });
      } catch {
        setError(t({ en: "We couldn’t save the session. Try again.", fr: "Impossible d’enregistrer la séance. Réessayez." }));
        finished.current = false;
        setPhase("your_turn");
      }
    },
    [session.id, onFinish, t],
  );

  // opening line
  useEffect(() => {
    void say(initial.turns[0]);
    if (initialInput === "voice" && canRecord) void rec.warm(); // already allowed: open it now, so the first tap records at once
    return () => cancelTts.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // abandon if the learner leaves mid-session
  useEffect(
    () => () => {
      if (!finished.current) data.abandonSpeaking(initial.id);
    },
    [initial.id],
  );

  // time's up: close after the current exchange
  useEffect(() => {
    if (timed && remaining === 0 && phase === "your_turn") finish(!session.private_no_score);
  }, [timed, remaining, phase, finish, session.private_no_score]);

  async function send(text: string, blob: Blob | null, durationMs: number, confidence: number | null, mode: "voice" | "typed") {
    primeSpeech(); // the examiner replies after an async step; phones need speech unlocked from this tap
    const clean = text.trim();
    if (!clean) return;
    setPhase("sending");
    setError(null);
    const idx = session.turns.length;
    const key = blob ? audioKey(session.id, idx) : null;
    if (blob && key) await saveClip(key, blob);
    try {
      const r = await data.speakingTurn(session.id, {
        text: clean,
        input: mode,
        durationMs: mode === "typed" ? typedDurationMs(clean) : durationMs,
        audioKey: key,
        sttConfidence: confidence,
        startedMs: turnStart.current,
        timeRemainingSec: remaining,
      });
      setSession(r.session);
      setTyped("");
      setReview(null);
      lastLine.current = r.shouldEnd || (timed && remaining !== null && remaining <= 0);
      await say(r.reply);
      if (lastLine.current) return finish(!session.private_no_score);
    } catch {
      setError(t({ en: "That didn’t go through. Your answer is kept — send it again.", fr: "L’envoi a échoué. Votre réponse est conservée — renvoyez-la." }));
      setPhase(mode === "voice" ? "review" : "your_turn");
    }
  }

  async function startRec() {
    // the learner may answer before the examiner has finished: the tap always counts
    const cutIn = phaseNow.current === "examiner" && !lastLine.current;
    if ((phaseNow.current !== "your_turn" && !cutIn) || !canRecord) return;
    setPhase("opening");
    if (cutIn) turnStart.current = Date.now() - startedAt.current;
    cancelTts.current();
    setError(null);
    chime("start");
    const ok = await rec.start().catch(() => false);
    if (phaseNow.current !== "opening") return void (ok && rec.stop()); // finished or left meanwhile
    if (ok) {
      recordingSince.current = Date.now();
      setPhase("recording");
      if (released.current) void stopRec(); // hold-to-talk let go while the mic was opening
      return;
    }
    setPhase("your_turn");
    if (examMode) setError(t({ en: "The microphone didn’t open. Allow it for parle7.com (icon next to the address bar), then tap the mic again.", fr: "Le micro ne s’est pas ouvert. Autorisez-le pour parle7.com (icône à côté de la barre d’adresse), puis touchez à nouveau le micro." }));
    else setInputMode("typed");
  }
  /** The mic button in tap mode. A double tap must not close the mic it has just opened. */
  function tapMic() {
    if (phaseNow.current !== "recording") void startRec();
    else if (Date.now() - recordingSince.current > 500) void stopRec();
  }
  const released = useRef(false);
  function press() {
    released.current = false;
    void startRec();
  }
  function release() {
    released.current = true;
    if (phaseNow.current === "recording") void stopRec();
  }
  async function stopRec() {
    if (phaseNow.current !== "recording") return;
    chime("stop");
    setPhase("transcribing");
    // the recorder uses the browser's recogniser where it's reliable (Chrome/Edge) and otherwise — Safari, Firefox,
    // iPhone, or when it heard nothing — our server transcribes the recording
    const r = await rec.stop();
    const text = r.transcript;
    const conf = r.confidence;
    if (text) return send(text, r.blob, r.durationMs, conf, "voice");
    if (!examMode) {
      // calm practice: the learner may type what they said (the recording is kept)
      setReview({ text: "", blob: r.blob, durationMs: r.durationMs, confidence: null });
      setPhase("review");
      return;
    }
    setError(
      r.durationMs < 1200
        ? t({ en: "That was very short. Tap the mic, speak, then tap again when you’ve finished.", fr: "C’était très court. Touchez le micro, parlez, puis touchez à nouveau quand vous avez fini." })
        : t({ en: "We couldn’t hear that clearly. Speak a little closer to the mic and try again.", fr: "Nous n’avons pas bien entendu. Rapprochez-vous un peu du micro et réessayez." }),
    );
    setPhase("your_turn");
  }
  stopRef.current = stopRec;

  // Space = push-to-talk
  useEffect(() => {
    if (inputMode !== "voice") return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || (e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "INPUT") return;
      e.preventDefault();
      if (capture === "hold") press();
      else tapMic();
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space" && capture === "hold") {
        e.preventDefault();
        release();
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  });

  async function redo() {
    cancelTts.current();
    lastLine.current = false;
    const s = await data.redoLastAnswer(session.id);
    setSession(s);
    setPhase("your_turn");
  }

  const avatarState = phase === "examiner" ? "speaking" : phase === "sending" || phase === "transcribing" ? "thinking" : phase === "recording" ? "listening" : "idle";
  const mm = remaining != null ? String(Math.floor(remaining / 60)).padStart(2, "0") : "";
  const ss = remaining != null ? String(remaining % 60).padStart(2, "0") : "";

  return (
    // phones: full-screen immersive stage above the app chrome; desktop: card inside the shell
    <div className="isolate flex flex-col overflow-hidden bg-ink-900 text-white max-lg:fixed max-lg:inset-0 max-lg:z-[70] lg:relative lg:min-h-[calc(100dvh-5rem)] lg:rounded-[30px]">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full blur-[100px]" style={{ background: `hsl(${persona.hue} 70% 45% / 0.35)` }} />
        <div className="absolute -bottom-40 right-0 h-[26rem] w-[26rem] rounded-full bg-maple/20 blur-[110px]" />
      </div>

      {/* top bar */}
      <header className="relative flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-3 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] sm:px-6 sm:py-3">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/75">{blueprint.name}</span>
          {session.mode === "confidence" ? (
            <span className="rounded-full bg-mint/20 px-3 py-1 text-[11px] font-semibold text-mint">{t({ en: "Calm practice", fr: "Pratique sans stress" })}</span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1" title={`Pressure ${session.pressure_level}/5`}>
              {[1, 2, 3, 4, 5].map((p) => (
                <span key={p} className={cn("h-1.5 w-1.5 rounded-full", p <= session.pressure_level ? (session.pressure_level >= 4 ? "bg-maple" : "bg-gold") : "bg-white/20")} />
              ))}
            </span>
          )}
          {session.private_no_score && <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-white/60">{t({ en: "private · no score", fr: "privé · sans note" })}</span>}
        </div>
        <div className="flex items-center gap-2">
          {timed && (
            <span className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[13px] font-semibold tabular-nums", remaining! < 30 ? "bg-maple/25 text-maple-300" : "bg-white/[0.07] text-white")} aria-live="polite">
              <Timer size={13} /> {mm}:{ss}
            </span>
          )}
          <button onClick={() => (setMuted(!muted), cancelTts.current())} className="rounded-full bg-white/[0.07] p-2 text-white/75 hover:text-white" aria-label={muted ? "Unmute examiner" : "Mute examiner"} aria-pressed={muted}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            onClick={() => (learnerCount ? finish(!session.private_no_score) : (data.abandonSpeaking(session.id), (finished.current = true), onFinish({ sessionId: session.id, attemptId: null })))}
            disabled={phase === "ending"}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-semibold text-ink-900 transition hover:scale-[1.03] disabled:opacity-50"
          >
            <Square size={12} className="fill-ink-900" /> {learnerCount ? t({ en: "Finish", fr: "Terminer" }) : t({ en: "Leave", fr: "Quitter" })}
          </button>
        </div>
      </header>

      <div className="relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] gap-3 overflow-hidden p-3 sm:p-6 lg:grid-cols-[0.8fr_1.2fr] lg:grid-rows-1 lg:gap-4">
        {/* examiner */}
        <section className="flex items-center justify-center gap-4 lg:flex-col lg:gap-6">
          <ExaminerAvatar persona={persona} state={avatarState} responsive />
          <div className="lg:text-center">
            <div className="text-lg font-semibold">{persona.name}</div>
            <div className="text-[12.5px] text-white/60">
              {t({ en: blueprint.examiner_role_en, fr: blueprint.examiner_role_fr })} · {ACCENTS.find((a) => a.id === session.accent)?.[t({ en: "en", fr: "fr" }) as "en" | "fr"]} · AI
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={phase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="hidden h-8 items-center gap-2 rounded-full bg-white/[0.07] px-4 text-[12.5px] text-white/75 sm:flex">
              {phase === "examiner" && (
                <>
                  <Waveform active bars={8} color="bg-aqua" className="h-5" /> {t({ en: "Speaking…", fr: "Parle…" })}
                </>
              )}
              {phase === "sending" && (
                <>
                  <Loader2 size={13} className="animate-spin" /> {t({ en: "Hmm… thinking", fr: "Hmm… réfléchit" })}
                </>
              )}
              {(phase === "your_turn" || phase === "opening") && <>{t({ en: "Your turn", fr: "À vous" })}</>}
              {phase === "recording" && (
                <>
                  <span className="h-2 w-2 animate-pulse rounded-full bg-maple" /> {t({ en: "Listening", fr: "Écoute" })}
                </>
              )}
              {phase === "review" && <>{t({ en: "Check your answer", fr: "Vérifiez votre réponse" })}</>}
              {phase === "transcribing" && (
                <>
                  <Loader2 size={13} className="animate-spin" /> {t({ en: "Writing down what you said", fr: "Transcription de votre réponse" })}
                </>
              )}
              {phase === "ending" && (
                <>
                  <Loader2 size={13} className="animate-spin" /> {t({ en: "Wrapping up", fr: "Conclusion" })}
                </>
              )}
            </motion.div>
          </AnimatePresence>
          <details className="hidden max-w-sm rounded-2xl bg-white/[0.04] p-4 text-[12.5px] text-white/60 ring-1 ring-white/10 lg:block">
            <summary className="cursor-pointer font-medium text-white/80">{scenario.title_fr}</summary>
            <p className="mt-2 leading-relaxed">{scenario.task_fr}</p>
            <TranslateToEnglish compact dark className="mt-3" blocks={[{ text: scenario.title_fr, label: { en: "Topic", fr: "Sujet" } }, { text: scenario.task_fr, label: { en: "Task", fr: "Consigne" } }]} />
          </details>
        </section>

        {/* transcript */}
        <section className="flex min-h-0 flex-col rounded-[22px] bg-white/[0.04] ring-1 ring-white/[0.08]">
          <div ref={listRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-5 lg:max-h-[calc(100dvh-16rem)]">
            <AnimatePresence initial={false}>
              {session.turns.map((turn) => (
                <Bubble key={`${turn.idx}-${turn.text.slice(0, 8)}`} turn={turn} />
              ))}
            </AnimatePresence>
            {phase === "recording" && rec.interim && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.6 }} className="max-w-[85%] self-end rounded-2xl rounded-br-md border border-dashed border-white/25 px-4 py-2.5 text-[14px] italic">
                {rec.interim}
              </motion.div>
            )}
            {phase === "transcribing" && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2 self-end rounded-2xl rounded-br-md bg-maple/60 px-4 py-2.5 text-[13.5px]">
                <Loader2 size={14} className="animate-spin" /> {t({ en: "Writing down what you said…", fr: "Transcription de votre réponse…" })}
              </motion.div>
            )}
            {phase === "sending" && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex gap-1.5 self-start rounded-2xl rounded-bl-md bg-white/[0.08] px-4 py-3.5">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="h-2 w-2 rounded-full bg-white/60" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
                ))}
              </motion.div>
            )}
          </div>

          {/* dock */}
          <div className="border-t border-white/[0.07] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4">
            {error && <p className="mb-2 text-[12.5px] text-maple-300">{error}</p>}
            {phase === "review" && review ? (
              <div className="space-y-2">
                <p className="text-[12.5px] text-white/60">
                  {t({ en: "We couldn’t transcribe that automatically. Type what you said (your recording is saved):", fr: "Transcription automatique impossible. Tapez ce que vous avez dit (l’enregistrement est conservé) :" })}
                </p>
                <div className="flex gap-2">
                  <input
                    autoFocus
                    value={review.text}
                    onChange={(e) => setReview({ ...review, text: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && review.text.trim() && send(review.text, review.blob, review.durationMs, null, "voice")}
                    className="h-12 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-[15px] outline-none focus:border-white/40"
                    lang="fr"
                    aria-label="Transcript"
                  />
                  <button onClick={() => send(review.text, review.blob, review.durationMs, null, "voice")} disabled={!review.text.trim()} className="grid h-12 w-12 place-items-center rounded-xl bg-maple disabled:opacity-40" aria-label="Send">
                    <Send size={17} />
                  </button>
                  <button onClick={() => (setReview(null), setPhase("your_turn"))} className="grid h-12 w-12 place-items-center rounded-xl bg-white/10" aria-label="Discard and record again">
                    <X size={17} />
                  </button>
                </div>
              </div>
            ) : inputMode === "voice" ? (
              <div className="flex items-center gap-4">
                <div className="relative">
                  <motion.span className="absolute inset-0 rounded-full bg-maple" animate={{ scale: phase === "recording" ? 1 + rec.level * 0.7 : 1, opacity: phase === "recording" ? 0.35 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 20 }} />
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    disabled={phase === "sending" || phase === "transcribing" || phase === "ending" || phase === "review" || (phase === "examiner" && lastLine.current)}
                    data-testid="mic-button"
                    data-phase={phase}
                    onPointerDown={capture === "hold" ? press : undefined}
                    onPointerUp={capture === "hold" ? release : undefined}
                    onPointerLeave={capture === "hold" ? release : undefined}
                    onClick={capture === "vad" ? tapMic : undefined}
                    className={cn("relative grid h-16 w-16 place-items-center rounded-full shadow-[0_12px_30px_-8px_rgba(200,16,46,0.8)] transition-colors disabled:opacity-40", phase === "recording" ? "bg-maple" : "bg-maple")}
                    aria-label={capture === "hold" ? "Hold to speak" : phase === "recording" ? "Stop" : "Start speaking"}
                  >
                    {phase === "opening" ? <Loader2 size={24} className="animate-spin" /> : phase === "recording" && capture === "vad" ? <Square size={20} className="fill-white" /> : <Mic size={24} />}
                  </motion.button>
                </div>
                <div className="min-w-0 flex-1">
                  {phase === "recording" ? <Waveform level={rec.level} color="bg-white" /> : phase === "transcribing" ? <Waveform active bars={44} color="bg-white/40" /> : <Waveform level={0} />}
                  <p className="mt-1 truncate text-[12px] text-white/60">
                    {phase === "opening"
                      ? t({ en: "Opening the mic…", fr: "Ouverture du micro…" })
                      : phase === "recording"
                      ? capture === "hold"
                        ? t({ en: "Release to send", fr: "Relâchez pour envoyer" })
                        : t({ en: "We’re listening. Take your time, tap when you’ve finished", fr: "Nous vous écoutons. Prenez votre temps, touchez à la fin" })
                      : capture === "hold"
                        ? t({ en: "Hold the mic (or Space) while you speak", fr: "Maintenez le micro (ou Espace) pendant que vous parlez" })
                        : t({ en: "Tap the mic and speak", fr: "Touchez le micro et parlez" })}
                  </p>
                </div>
                {!examMode && (
                  <button onClick={() => setInputMode("typed")} className="rounded-xl p-2.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Type instead">
                    <Keyboard size={18} />
                  </button>
                )}
              </div>
            ) : (
              <div className="flex gap-2">
                <textarea
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (phase === "your_turn" && typed.trim()) send(typed, null, 0, null, "typed");
                    }
                  }}
                  disabled={phase !== "your_turn"}
                  rows={2}
                  lang="fr"
                  placeholder={t({ en: "Type your answer in French… (Enter to send)", fr: "Tapez votre réponse… (Entrée pour envoyer)" })}
                  aria-label={t({ en: "Your answer", fr: "Votre réponse" })}
                  className="min-h-[52px] flex-1 resize-none rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-[15px] outline-none placeholder:text-white/60 focus:border-white/40 disabled:opacity-50"
                />
                <div className="flex flex-col gap-2">
                  <button onClick={() => send(typed, null, 0, null, "typed")} disabled={phase !== "your_turn" || !typed.trim()} className="grid h-12 w-12 place-items-center rounded-xl bg-maple transition hover:bg-maple disabled:opacity-40" aria-label="Send">
                    <Send size={17} />
                  </button>
                  {canRecord && rec.status !== "unsupported" && rec.status !== "denied" && (
                    <button onClick={() => setInputMode("voice")} className="grid h-9 w-12 place-items-center rounded-xl bg-white/10 text-white/70 hover:text-white" aria-label="Speak instead">
                      <Mic size={15} />
                    </button>
                  )}
                </div>
              </div>
            )}
            {session.mode === "confidence" && learnerCount > 0 && phase === "your_turn" && (
              <button onClick={redo} className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-mint hover:underline">
                <RotateCcw size={13} /> {t({ en: "Redo my last answer", fr: "Refaire ma dernière réponse" })}
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Bubble({ turn }: { turn: SpeakingTurn }) {
  const ex = turn.speaker === "examiner";
  const [playing, setPlaying] = useState(false);
  async function play() {
    if (!turn.audio_key) return;
    const blob = await getClip(turn.audio_key);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = new Audio(url);
    setPlaying(true);
    a.onended = () => (setPlaying(false), URL.revokeObjectURL(url));
    a.play().catch(() => setPlaying(false));
  }
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: ex ? -20 : 20 }}
      transition={{ type: "spring", stiffness: 280, damping: 26 }}
      className={cn("flex max-w-[86%] flex-col gap-1.5", ex ? "self-start" : "items-end self-end")}
    >
    <div className={cn("rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed", ex ? "rounded-bl-md bg-white/[0.09] text-white/90" : "rounded-br-md bg-maple text-white")}
    >
      {turn.text}
      {ex && <TranslateToEnglish compact dark className="mt-2" blocks={[{ text: turn.text }]} />}
      {!ex && (
        <div className="mt-1 flex items-center justify-end gap-2 text-[10.5px] text-white/70">
          {turn.audio_key && (
            <button onClick={play} className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 hover:bg-white/25" aria-label="Replay my recording">
              <Play size={10} className={cn("fill-white", playing && "animate-pulse")} /> {playing ? "…" : "replay"}
            </button>
          )}
          <span>{turn.input === "typed" ? "typed" : "voice"}</span>
        </div>
      )}
    </div>
      {turn.correction && <Correction said={turn.text} c={turn.correction} />}
    </motion.div>
  );
}

const LOST: Record<LostKind, Bi> = {
  unclear: { en: "This sentence can’t be understood.", fr: "Cette phrase ne se comprend pas." },
  off_topic: { en: "This doesn’t answer the question.", fr: "Cela ne répond pas à la question." },
  not_french: { en: "The whole sentence isn’t in French.", fr: "La phrase entière n’est pas en français." },
};
/** Calm practice: what was wrong in the learner's sentence (red and crossed out), then the right way to say it. */
function Correction({ said, c }: { said: string; c: NonNullable<SpeakingTurn["correction"]> }) {
  const { t } = useI18n();
  const whole = c.lost === "unclear" || c.lost === "not_french";
  const words = whole ? [{ text: said, ok: false }] : c.fix_fr ? compareHeard(c.fix_fr, said).words : [];
  return (
    <div className="rounded-2xl bg-white px-4 py-3 text-[14px] leading-relaxed text-navy" data-testid="speak-correction" data-lost={c.lost ?? ""}>
      {c.lost && <p className="font-bold text-maple">{t(LOST[c.lost])}</p>}
      {words.some((w) => !w.ok) && <MarkedWords words={words} className="font-semibold" />}
      {c.fix_fr && (
        <p className="mt-1">
          {t({ en: "Say:", fr: "Dites :" })} <strong lang="fr">{c.fix_fr}</strong>
        </p>
      )}
    </div>
  );
}
