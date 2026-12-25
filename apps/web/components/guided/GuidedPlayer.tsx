"use client";

import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Check, Loader2, Mic, Play, RotateCcw, Snail, Square, Volume2, X } from "lucide-react";
import { Waveform } from "@/components/speaking/Waveform";
import { DECK_BG } from "@/components/vocab/deck-style";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { data } from "@/lib/data";
import { feedbackFrom, type Feedback } from "@/lib/guided/feedback";
import { flow, onParagraph, startFlow } from "@/lib/guided/flow";
import { GUIDED_LESSONS, nextLesson, type GuidedLesson } from "@/lib/guided/lessons";
import { loadStep, saveStep } from "@/lib/guided/place";
import { useI18n } from "@/lib/i18n";
import { cheer } from "@/lib/season/cheer";
import { PHONEME_TIP } from "@/lib/shadow/phonemes";
import { MarkedWords } from "@/components/speaking/MarkedWords";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { ONE_SENTENCE } from "@/lib/speaking/vad";
import { sameWords } from "@/lib/speech/heard";
import { NO_FEEDBACK } from "./messages";
import { useModelVoice } from "./useModelVoice";
import { usePlayer } from "./usePlayer";

/** A recording left running stops by itself: a sentence takes a few seconds; 120 s is the recorder's own limit. */
const SENTENCE_MAX_MS = 20_000;
const PARAGRAPH_MAX_MS = 120_000;
/** same minimum as the Pronunciation page */
const MIN_MS = 600;

/** Plays any guided lesson from its data: sentences one by one, then the paragraph, then "complete". */
export function GuidedPlayer({ lesson }: { lesson: GuidedLesson }) {
  const { t } = useI18n();
  const { profile, setProfile } = useAuth();
  const n = lesson.steps.length;
  const [f, send] = useReducer(flow, null, () => startFlow(n, loadStep(lesson.id)));
  const [resumed, setResumed] = useState(f.step > 0);
  const [mine, setMine] = useState<string | null>(null); // the learner's last usable recording (this tab only)
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentFailed, setConsentFailed] = useState(false);
  const rec = useRecorder({ lang: "fr-CA", browserStt: false, vad: f.step < n, pause: ONE_SENTENCE, onAutoStop: () => void autoStop.current() });
  const autoStop = useRef<() => void>(() => {});
  const { play, stop: stopMine, playing } = usePlayer();
  const { say, hush, saying } = useModelVoice(lesson, f.step);
  const silence = useCallback(() => {
    stopMine();
    hush();
  }, [stopMine, hush]);
  const now = useRef(f);
  now.current = f;
  const check = useRef<AbortController | null>(null);
  const mineRef = useRef<string | null>(null);
  const opening = useRef<Promise<unknown> | null>(null); // the mic is still being opened (permission prompt)
  const opened = useRef(Date.now());
  const saved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLElement>(null);
  const you = useRef<HTMLDivElement>(null);

  const paragraph = onParagraph(f);
  const step = paragraph ? lesson.paragraph : lesson.steps[f.step];
  const canRecord = !!profile?.consent_voice;
  const busy = f.phase === "starting" || f.phase === "recording";
  const recRef = useRef(rec);
  recRef.current = rec;

  const forget = useCallback(() => {
    check.current?.abort();
    check.current = null;
    if (mineRef.current) URL.revokeObjectURL(mineRef.current);
    mineRef.current = null;
    setMine(null);
  }, []);
  const keep = useCallback((b: Blob) => {
    if (mineRef.current) URL.revokeObjectURL(mineRef.current);
    mineRef.current = URL.createObjectURL(b);
    setMine(mineRef.current);
  }, []);

  // leaving the lesson: cancel the check and drop the recording (the recorder and player release themselves)
  useEffect(
    () => () => {
      check.current?.abort();
      if (mineRef.current) URL.revokeObjectURL(mineRef.current);
    },
    [],
  );

  // opening the lesson and each new sentence: keyboard and screen-reader focus goes there, not to the menu behind
  useEffect(() => {
    if (!f.done) saveStep(lesson.id, f.step);
    heading.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView();
  }, [f.step, f.done, lesson.id]);
  useEffect(() => {
    if (f.phase !== "result") return;
    panel.current?.focus({ preventScroll: true });
    you.current?.scrollIntoView({ block: "nearest" }); // its scroll margin keeps it above the panel
  }, [f.phase, f.attempt]);
  useEffect(() => {
    if (f.outcome?.kind === "clear") cheer();
  }, [f.outcome]);

  useEffect(() => {
    if (!f.done || saved.current) return;
    saved.current = true;
    saveStep(lesson.id, 0);
    void data.completeGuided(lesson.id, (Date.now() - opened.current) / 1000).catch(() => {});
  }, [f.done, lesson.id]);

  const stopRecording = useCallback(async () => {
    const at = now.current;
    if (at.phase !== "recording") return;
    now.current = { ...at, phase: "checking" }; // a second tap, or the timer, finds nothing to stop
    send({ type: "stop" });
    const { attempt } = at;
    const isParagraph = onParagraph(at);
    const none = (reason: Extract<Feedback, { kind: "none" }>["reason"]) => send({ type: "outcome", attempt, outcome: { kind: "none", reason } });
    const out = await recRef.current.stop().catch(() => null);
    if (now.current.attempt !== attempt) return;
    if (!out || out.durationMs < MIN_MS || (!out.wav && !out.blob)) return none("too_short");
    if (isParagraph) {
      // the learner's own details can't be compared with the model text, so nothing is sent and nothing is graded
      if (!out.voice) return none("silent");
      keep((out.wav ?? out.blob)!);
      return send({ type: "outcome", attempt, outcome: { kind: "saved" } });
    }
    const ctl = new AbortController();
    check.current = ctl;
    const result = await data.checkPronunciation({ sentence: lesson.steps[at.step].fr, audio: out.blob, wav: out.wav, signal: ctl.signal }).catch(() => ({ ok: false, reason: "failed" }) as const);
    if (now.current.attempt !== attempt) return; // a newer attempt, or the next sentence
    check.current = null;
    if (out.voice) keep((out.wav ?? out.blob)!);
    send({ type: "outcome", attempt, outcome: feedbackFrom(result) });
  }, [lesson, keep]);

  autoStop.current = () => void stopRecording();
  // the mic is already allowed: open it now, so the first tap records at once
  useEffect(() => {
    if (canRecord) void recRef.current.warm();
  }, [canRecord]);

  // a recording that is never stopped
  useEffect(() => {
    if (f.phase !== "recording") return;
    const id = setTimeout(() => void stopRecording(), paragraph ? PARAGRAPH_MAX_MS : SENTENCE_MAX_MS);
    return () => clearTimeout(id);
  }, [f.phase, f.attempt, paragraph, stopRecording]);

  async function record() {
    const at = now.current;
    if (at.phase !== "ready" && at.phase !== "result") return;
    const attempt = at.attempt + 1;
    now.current = { ...at, phase: "starting", attempt }; // before React renders: a double tap opens the mic once
    silence(); // the model never plays into the recording
    forget();
    setResumed(false);
    send({ type: "record" });
    // "Continue anyway" while the prompt was still open: let that request end before asking again
    while (opening.current) await opening.current;
    if (now.current.attempt !== attempt) return;
    const job = recRef.current.start().catch(() => false).then(async (ok) => {
      if (ok && now.current.attempt !== attempt) await recRef.current.stop().catch(() => {});
      return ok;
    });
    opening.current = job;
    const ok = await job;
    if (opening.current === job) opening.current = null;
    if (now.current.attempt !== attempt) return;
    if (ok) send({ type: "recording", attempt });
    else send({ type: "outcome", attempt, outcome: { kind: "none", reason: rec.micError.current ?? "denied" } });
  }

  function advance() {
    silence();
    forget();
    setResumed(false);
    send({ type: "advance", from: f.step });
    // listen, then repeat: the next sentence plays by itself (the tap on Continue allows the sound)
    if (f.step + 1 < n) say(lesson.steps[f.step + 1].fr);
  }
  function retry() {
    silence();
    forget();
    send({ type: "retry" });
    heading.current?.focus({ preventScroll: true });
  }

  async function allowVoice() {
    setConsentBusy(true);
    setConsentFailed(false);
    try {
      setProfile(await data.updateMe({ consent_voice: true }));
    } catch {
      setConsentFailed(true);
    }
    setConsentBusy(false);
  }

  if (f.done) return <Complete lesson={lesson} />;

  const o = f.outcome;
  const noFeedback = o?.kind === "none";
  const goOn = paragraph ? (noFeedback ? t({ en: "Finish anyway", fr: "Terminer quand même" }) : t({ en: "Finish", fr: "Terminer" })) : noFeedback ? t({ en: "Continue anyway", fr: "Continuer quand même" }) : t({ en: "Continue", fr: "Continuer" });
  const waiting = f.phase === "starting" || f.phase === "checking";
  const secondary = "inline-flex h-12 items-center gap-2 rounded-2xl px-3.5 text-[15px] sm:px-4 font-bold transition disabled:opacity-60";
  const listen = (slow: boolean) => {
    const on = saying?.slow === slow;
    return (
      <button
        type="button"
        onClick={() => {
          stopMine();
          if (on) hush();
          else say(step.fr, slow);
        }}
        disabled={busy}
        className={cn(secondary, slow ? "border-2 border-white/40 text-white hover:bg-white/10" : "bg-white text-navy hover:bg-light")}
        data-testid={slow ? "guided-slow" : "guided-model"}
        data-state={on ? (saying?.started ? "playing" : "loading") : "idle"}
      >
        {on ? saying?.started ? <Square size={15} className="fill-current" aria-hidden /> : <Loader2 size={17} className="animate-spin" aria-hidden /> : slow ? <Snail size={19} aria-hidden /> : <Volume2 size={19} aria-hidden />}
        {on ? t({ en: "Stop", fr: "Arrêter" }) : slow ? t({ en: "Slowly", fr: "Lentement" }) : t({ en: "Listen", fr: "Écouter" })}
      </button>
    );
  };

  return (
    <div className="flex min-h-[calc(100dvh-8px)] flex-col" data-testid="guided-player" data-step={f.step} data-phase={f.phase}>
      <header ref={top} className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-2 sm:px-6">
        <Link href="/app/speak/guided" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-ink hover:bg-white hover:text-navy" aria-label={t({ en: "Leave the lesson", fr: "Quitter la leçon" })}>
          <X size={22} aria-hidden />
        </Link>
        {/* one mark per sentence, a longer one for the paragraph */}
        <div className="flex flex-1 gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={n + 1} aria-valuenow={f.step} aria-label={t(lesson.title)}>
          {Array.from({ length: n + 1 }, (_, i) => (
            <span key={i} className={cn("h-2.5 rounded-full transition-colors duration-300", i === n ? "flex-[2.5]" : "flex-1", i < f.step ? "bg-mint" : i === f.step ? "bg-navy" : "bg-[#d3dcea]")} />
          ))}
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-5 px-4 py-5 sm:gap-7 sm:px-6">
        {resumed && (
          <p className="text-center text-[14px] text-slate-ink" data-testid="guided-resumed">
            {t({ en: "You’re back where you left off.", fr: "Vous reprenez là où vous étiez." })}{" "}
            <button type="button" onClick={() => (silence(), setResumed(false), send({ type: "restart" }))} className="min-h-10 font-bold text-navy underline underline-offset-4">
              {t({ en: "Start again", fr: "Recommencer" })}
            </button>
          </p>
        )}
        {paragraph && <p className="text-[clamp(1.35rem,5vw,1.8rem)] font-bold leading-snug text-navy">{t(lesson.paragraph.prompt)}</p>}

        {/* the model speaks */}
        <section className="flex items-end gap-2.5 sm:gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white text-[24px] max-[359px]:hidden sm:h-16 sm:w-16 sm:text-[32px]" aria-hidden>
            {lesson.emoji}
          </span>
          <div className={cn("min-w-0 flex-1 rounded-[28px] rounded-bl-[6px] p-5 text-white sm:p-7", DECK_BG[lesson.color])}>
            <p className="text-[14.5px] font-semibold text-white/90" data-testid="guided-progress">
              {paragraph ? t({ en: "The example, all together", fr: "L’exemple en entier" }) : t({ en: `Sentence ${f.step + 1} of ${n}`, fr: `Phrase ${f.step + 1} sur ${n}` })}
            </p>
            <h1 ref={heading} tabIndex={-1} lang="fr" className={cn("break-words font-bold outline-none", paragraph ? "mt-2 text-[17px] leading-relaxed sm:text-[19px]" : "mt-1.5 text-[clamp(1.6rem,6.5vw,2.6rem)] leading-[1.15] tracking-[-0.01em] [text-wrap:balance]")} data-testid="guided-french">
              {step.fr}
            </h1>
            {paragraph ? (
              <details className="mt-3 text-[14.5px] leading-relaxed text-white/90">
                <summary className="min-h-8 cursor-pointer font-bold">{t({ en: "Show English", fr: "Afficher l’anglais" })}</summary>
                <p lang="en" className="mt-1">{step.en}</p>
              </details>
            ) : (
              <p lang="en" className="mt-2 text-[16.5px] text-white/90 sm:text-[18px]">{step.en}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2.5">
              {listen(false)}
              {listen(true)}
            </div>
          </div>
        </section>

        {/* the learner answers */}
        {canRecord && (
          <section className="flex justify-end pl-12 sm:pl-24">
            <div
              ref={you}
              className={cn(
                "min-h-[76px] w-full scroll-mb-[270px] md:scroll-mb-[150px] max-w-lg rounded-[28px] rounded-br-[6px] px-5 py-4 transition-colors",
                f.phase === "ready" || f.phase === "starting" ? "border-2 border-dashed border-[#b9c6dc]" : "bg-white",
              )}
              data-testid="guided-you"
            >
              {f.phase === "recording" ? (
                <Waveform level={rec.level} color="bg-maple" bars={56} />
              ) : f.phase === "checking" ? (
                <Waveform active color="bg-[#9fb3d9]" bars={56} />
              ) : f.phase === "result" && o ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {o.kind === "clear" ? (
                    <p lang="fr" className="text-[18px] font-bold leading-snug text-navy">{step.fr}</p>
                  ) : o.kind === "tip" || o.kind === "wrong" ? (
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-slate-ink">{t({ en: "You said:", fr: "Vous avez dit :" })}</p>
                      <MarkedWords words={o.heard} className="text-[18px] font-bold leading-snug text-navy" />
                      {o.kind === "wrong" && o.en && !sameWords(o.en, o.heard.map((w) => w.text).join(" ")) && <p lang="en" className="mt-0.5 text-[14.5px] text-slate-ink">{t({ en: "In English:", fr: "En anglais :" })} {o.en}</p>}
                    </div>
                  ) : <span className="text-[16px] font-semibold text-slate-ink">{o.kind === "saved" ? t({ en: "Your version", fr: "Votre version" }) : t({ en: "Your turn", fr: "À vous" })}</span>}
                  {mine && (
                    <button type="button" onClick={() => (playing === mine ? stopMine() : (hush(), play(mine)))} className="inline-flex h-11 items-center gap-2 rounded-xl bg-light px-4 text-[14.5px] font-bold text-navy hover:bg-mist" data-testid="guided-mine">
                      {playing === mine ? <Square size={14} className="fill-current" aria-hidden /> : <Play size={15} className="fill-current" aria-hidden />}
                      {playing === mine ? t({ en: "Stop", fr: "Arrêter" }) : t({ en: "Hear yourself", fr: "Vous réécouter" })}
                    </button>
                  )}
                </div>
              ) : (
                <p className="flex min-h-10 items-center text-[16px] font-semibold text-slate-ink">{paragraph ? t({ en: "Your turn: say it with your own details", fr: "À vous : dites-le avec vos informations" }) : t({ en: "Your turn: say it out loud", fr: "À vous : dites-la à voix haute" })}</p>
              )}
            </div>
          </section>
        )}
      </main>

      {/* everything to tap sits at the bottom, under the thumb */}
      <footer className={cn("sticky bottom-0 border-t-2 pb-[max(env(safe-area-inset-bottom),14px)] pt-4 transition-colors", f.phase !== "result" || !o || o.kind === "none" ? "border-mist bg-white" : o.kind === "tip" ? "border-[#f3d98a] bg-[#fff6dc]" : o.kind === "wrong" ? "border-[#f3b8bc] bg-[#fdeced]" : "border-[#bfe5d0] bg-[#e6f6ed]")}>
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
          {!canRecord ? (
            <div data-testid="voice-consent">
              <p className="text-[14.5px] leading-relaxed text-navy">
                {t({
                  en: "To practise out loud we need your permission to record. Each sentence is checked once and not kept. Your final version stays on this device until you leave the lesson.",
                  fr: "Pour pratiquer à voix haute, il nous faut votre accord pour enregistrer. Chaque phrase est vérifiée une fois et n’est pas conservée. Votre version finale reste sur cet appareil jusqu’à ce que vous quittiez la leçon.",
                })}
              </p>
              {consentFailed && (
                <p role="alert" className="mt-2 text-[14px] font-semibold text-navy">
                  {t({ en: "That couldn’t be saved. Check your connection and try again.", fr: "Impossible d’enregistrer ce choix. Vérifiez votre connexion et réessayez." })}
                </p>
              )}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={allowVoice} disabled={consentBusy} className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-navy px-5 text-[16px] font-bold text-white disabled:opacity-60">
                  {consentBusy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Mic size={18} aria-hidden />} {t({ en: "Allow the microphone", fr: "Autoriser le micro" })}
                </button>
                <button type="button" onClick={advance} className="h-14 rounded-2xl px-5 text-[16px] font-bold text-navy hover:bg-light" data-testid="guided-continue">
                  {paragraph ? t({ en: "Finish anyway", fr: "Terminer quand même" }) : t({ en: "Continue anyway", fr: "Continuer quand même" })}
                </button>
              </div>
            </div>
          ) : f.phase === "result" && o ? (
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div ref={panel} tabIndex={-1} role="status" className="min-w-0 flex-1 outline-none" data-testid="guided-result" data-kind={o.kind} data-reason={o.kind === "none" ? o.reason : undefined}>
                <Result o={o} />
              </div>
              <div className="flex gap-3 md:shrink-0">
                <button type="button" onClick={retry} className="inline-flex h-14 shrink-0 items-center gap-2 rounded-2xl border-2 border-navy/15 bg-white px-3.5 text-[15.5px] sm:px-5 sm:text-[16px] font-bold text-navy hover:bg-light" data-testid="guided-retry">
                  <RotateCcw size={17} aria-hidden /> {t({ en: "Retry", fr: "Réessayer" })}
                </button>
                <button type="button" onClick={advance} className={cn("h-14 min-w-0 flex-1 rounded-2xl px-3 text-[15.5px] font-bold leading-tight text-white sm:text-[16px] md:flex-none md:px-8", o.kind === "clear" || o.kind === "saved" ? "bg-[#1d6b47] hover:bg-[#185a3c]" : "bg-navy hover:bg-ink-800")} data-testid="guided-continue">
                  {goOn}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={f.phase === "recording" ? () => void stopRecording() : () => void record()}
                aria-disabled={waiting} // not `disabled`: that would drop keyboard focus
                className={cn("grid h-[84px] w-[84px] place-items-center rounded-full text-white transition active:scale-95 aria-disabled:opacity-60", f.phase === "recording" ? "bg-navy" : "bg-maple hover:bg-[#b00f17]")}
                style={f.phase === "recording" ? { boxShadow: `0 0 0 ${6 + Math.round(rec.level * 18)}px rgb(10 26 80 / 0.14)` } : undefined}
                aria-label={f.phase === "recording" ? t({ en: "Stop recording", fr: "Arrêter l’enregistrement" }) : t({ en: "Record", fr: "Enregistrer" })}
                data-testid="guided-mic"
              >
                {f.phase === "recording" ? <Square size={28} className="fill-current" aria-hidden /> : f.phase === "ready" ? <Mic size={34} aria-hidden /> : <Loader2 size={30} className="animate-spin" aria-hidden />}
              </button>
              <p className="text-center text-[15px] font-semibold text-navy" role="status" data-testid="guided-status">
                {f.phase === "ready" && t({ en: "Tap to speak", fr: "Touchez pour parler" })}
                {f.phase === "starting" && t({ en: "Opening the mic. Your browser may ask for permission.", fr: "Ouverture du micro. Votre navigateur peut demander l’autorisation." })}
                {f.phase === "recording" && t(paragraph ? { en: "We’re listening. Tap when you’ve finished.", fr: "Nous vous écoutons. Touchez quand vous avez fini." } : { en: "We’re listening. It stops when you’ve finished.", fr: "Nous vous écoutons. L’enregistrement s’arrête quand vous avez fini." })}
                {f.phase === "checking" && (paragraph ? t({ en: "Getting your recording ready…", fr: "Préparation de votre enregistrement…" }) : t({ en: "Checking what you said…", fr: "Vérification de votre phrase…" }))}
              </p>
              {waiting && (
                <button type="button" onClick={advance} className="min-h-11 px-4 text-[15px] font-bold text-slate-ink underline underline-offset-4 hover:text-navy" data-testid="guided-continue">
                  {paragraph ? t({ en: "Finish anyway", fr: "Terminer quand même" }) : t({ en: "Continue anyway", fr: "Continuer quand même" })}
                </button>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}

function Result({ o }: { o: Feedback | { kind: "saved" } }) {
  const { t } = useI18n();
  if (o.kind === "clear") return <p className="flex items-center gap-2.5 text-[19px] font-bold text-[#185a3c]"><Check size={24} strokeWidth={3} aria-hidden /> {t({ en: "Clear! We understood every word.", fr: "Très clair ! Nous avons compris chaque mot." })}</p>;
  if (o.kind === "saved")
    return (
      <>
        <p className="text-[17px] font-bold text-[#1d6b47]">{t({ en: "Your paragraph is recorded.", fr: "Votre paragraphe est enregistré." })}</p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-navy">{t({ en: "We don’t grade this one, because your details are your own. Play it back: is every sentence there, and easy to follow?", fr: "Ce paragraphe n’est pas noté, car vos informations sont personnelles. Réécoutez-le : toutes les phrases y sont-elles, et sont-elles faciles à suivre ?" })}</p>
      </>
    );
  if (o.kind === "none")
    return (
      <>
        <p className="text-[17px] font-bold text-navy">{t({ en: "No feedback this time", fr: "Pas de commentaire cette fois" })}</p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-navy">{t(NO_FEEDBACK[o.reason])}</p>
      </>
    );
  if (o.kind === "wrong")
    return (
      <>
        <p className="flex items-center gap-2 text-[18px] font-bold text-maple">
          <X size={22} strokeWidth={3} aria-hidden /> {o.heard.some((w) => w.ok) ? t({ en: "Most of the sentence was wrong.", fr: "La plus grande partie de la phrase est fausse." }) : t({ en: "The whole sentence was wrong.", fr: "Toute la phrase est fausse." })}
        </p>
        <p className="mt-1 text-[14.5px] leading-relaxed text-navy">{t({ en: "Tap Listen to hear it again, then say the sentence above.", fr: "Touchez Écouter pour la réentendre, puis dites la phrase ci-dessus." })}</p>
      </>
    );
  return (
    <>
      <p className="text-[17px] font-bold text-navy">
        {t({ en: "One thing to work on:", fr: "Un point à travailler :" })} <span lang="fr">«&nbsp;{o.word}&nbsp;»</span>
      </p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-navy">
        {o.status === "extra"
          ? t({ en: "This word isn’t in the sentence. Say it again without it.", fr: "Ce mot n’est pas dans la phrase. Redites-la sans lui." })
          : o.status === "missed" && o.heard.some((w) => !w.ok)
            ? t({ en: "You said another word instead, marked in red above. Listen again, then say this one.", fr: "Vous avez dit un autre mot, en rouge ci-dessus. Réécoutez, puis dites celui-ci." })
          : o.status === "missed"
            ? t({ en: "We didn’t catch this word. Listen again, then say it a little more slowly.", fr: "Nous n’avons pas saisi ce mot. Réécoutez, puis dites-le un peu plus lentement." })
            : t({ en: "This word was close. Listen again and copy how it sounds.", fr: "Ce mot était presque juste. Réécoutez et imitez le son." })}
        {/* the check says which word, not which sound: this is general help for the word */}
        {o.sound && <> {t({ en: "A tip for this word:", fr: "Un conseil pour ce mot :" })} {t(PHONEME_TIP[o.sound])}</>}
      </p>
    </>
  );
}

function Complete({ lesson }: { lesson: GuidedLesson }) {
  const { t } = useI18n();
  const next = nextLesson(lesson.id);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
    cheer();
  }, []);
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-8px)] max-w-md flex-col justify-center px-4 py-8 text-center sm:px-6" data-testid="guided-complete">
      <span className={cn("relative mx-auto grid h-28 w-28 place-items-center rounded-full text-[56px]", DECK_BG[lesson.color])} aria-hidden>
        {lesson.emoji}
        <span className="absolute -bottom-1 -right-1 grid h-11 w-11 place-items-center rounded-full border-4 border-light bg-mint text-white">
          <Check size={22} strokeWidth={3} />
        </span>
      </span>
      <h1 ref={title} tabIndex={-1} className="mt-6 text-[2rem] font-bold leading-tight tracking-[-0.02em] text-navy outline-none">
        {t({ en: "Lesson complete", fr: "Leçon terminée" })}
      </h1>
      <p className="mt-2 text-[16.5px] leading-relaxed text-slate-ink">
        {t({ en: `You said all of “${lesson.title.en}” out loud. That’s lesson ${lesson.order} of ${GUIDED_LESSONS.length}.`, fr: `Vous avez dit toute la leçon « ${lesson.title.fr} » à voix haute. C’est la leçon ${lesson.order} sur ${GUIDED_LESSONS.length}.` })}
      </p>
      {next && (
        <Link href={`/app/speak/guided/${next.id}`} className="mt-8 flex items-center gap-4 rounded-[24px] bg-navy p-4 text-left text-white transition hover:bg-ink-800" data-testid="guided-next">
          <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-[28px]", DECK_BG[next.color])} aria-hidden>
            {next.emoji}
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold text-white/85">
              {t({ en: "Now open", fr: "Maintenant ouverte" })}
            </span>
            <span className="block text-[18px] font-bold leading-snug">{t({ en: `Next lesson: ${next.title.en}`, fr: `Leçon suivante : ${next.title.fr}` })}</span>
          </span>
        </Link>
      )}
      <Link href="/app/speak/guided" className={cn("inline-flex h-14 w-full items-center justify-center rounded-2xl px-6 text-[16px] font-bold", next ? "mt-3 text-navy hover:bg-white" : "mt-8 bg-navy text-white")} data-testid="guided-back">
        {t({ en: "Back to lessons", fr: "Retour aux leçons" })}
      </Link>
    </div>
  );
}
