"use client";

import Link from "next/link";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Check, Loader2, Mic, Play, RotateCcw, Square, Volume2, X } from "lucide-react";
import { Waveform } from "@/components/speaking/Waveform";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { data } from "@/lib/data";
import { feedbackFrom, type Feedback } from "@/lib/guided/feedback";
import { flow, onParagraph, startFlow } from "@/lib/guided/flow";
import { nextLesson, type GuidedLesson } from "@/lib/guided/lessons";
import { loadStep, saveStep } from "@/lib/guided/place";
import { useI18n } from "@/lib/i18n";
import { PHONEME_TIP } from "@/lib/shadow/phonemes";
import { useRecorder } from "@/lib/speaking/useRecorder";
import { NO_FEEDBACK } from "./messages";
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
  const rec = useRecorder({ lang: "fr-CA", browserStt: false });
  const { play, stop: silence, playing, failed } = usePlayer();
  const now = useRef(f);
  now.current = f;
  const check = useRef<AbortController | null>(null);
  const mineRef = useRef<string | null>(null);
  const opening = useRef<Promise<unknown> | null>(null); // the mic is still being opened (permission prompt)
  const opened = useRef(Date.now());
  const saved = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);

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
    heading.current?.focus();
  }, [f.step, f.done, lesson.id]);
  useEffect(() => {
    if (f.phase === "result") panel.current?.focus();
  }, [f.phase, f.attempt]);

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
  }
  function retry() {
    silence();
    forget();
    send({ type: "retry" });
    heading.current?.focus();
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

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-16px)] max-w-2xl flex-col" data-testid="guided-player" data-step={f.step} data-phase={f.phase}>
      <header className="flex items-center gap-3 py-2">
        <Link href="/app/speak/guided" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-ink hover:bg-light hover:text-navy" aria-label={t({ en: "Leave the lesson", fr: "Quitter la leçon" })}>
          <X size={22} aria-hidden />
        </Link>
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={n + 1} aria-valuenow={f.step} aria-label={t(lesson.title)}>
          <div className="h-full rounded-full bg-mint transition-[width] duration-300" style={{ width: `${(f.step / (n + 1)) * 100}%` }} />
        </div>
      </header>

      <div className="flex-1 pb-6 pt-4">
        {resumed && (
          <p className="mb-4 text-[14px] text-slate-ink" data-testid="guided-resumed">
            {t({ en: "You’re back where you left off.", fr: "Vous reprenez là où vous étiez." })}{" "}
            <button type="button" onClick={() => (silence(), setResumed(false), send({ type: "restart" }))} className="min-h-10 font-bold text-navy underline underline-offset-4">
              {t({ en: "Start again", fr: "Recommencer" })}
            </button>
          </p>
        )}
        <p className="text-[14.5px] font-semibold text-slate-ink" data-testid="guided-progress">
          {paragraph ? t({ en: "Put it together", fr: "Tout ensemble" }) : t({ en: `Sentence ${f.step + 1} of ${n}`, fr: `Phrase ${f.step + 1} sur ${n}` })}
        </p>
        {paragraph && <p className="mt-2 text-[17px] font-bold leading-snug text-navy">{t(lesson.paragraph.prompt)}</p>}
        <h1 ref={heading} tabIndex={-1} lang="fr" className={cn("break-words font-bold text-navy outline-none", paragraph ? "mt-4 rounded-2xl bg-light p-4 text-[18px] leading-relaxed" : "mt-2 text-[clamp(1.7rem,7vw,2.4rem)] leading-tight")} data-testid="guided-french">
          {step.fr}
        </h1>
        <p lang="en" className={cn("text-slate-ink", paragraph ? "mt-3 px-1 text-[14.5px] leading-relaxed" : "mt-2 text-[17px]")}>
          {step.en}
        </p>

        <button
          type="button"
          onClick={() => (playing === step.clip ? silence() : play(step.clip))}
          disabled={busy}
          className="mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-light px-5 text-[15px] font-bold text-navy transition hover:bg-mist disabled:opacity-50"
          data-testid="guided-model"
        >
          {playing === step.clip ? <Square size={16} className="fill-current" aria-hidden /> : <Volume2 size={18} aria-hidden />}
          {playing === step.clip ? t({ en: "Stop", fr: "Arrêter" }) : paragraph ? t({ en: "Listen to the example", fr: "Écouter l’exemple" }) : t({ en: "Listen", fr: "Écouter" })}
        </button>
        {failed === step.clip && (
          <p role="alert" className="mt-3 text-[14px] text-navy" data-testid="guided-audio-missing">
            {t({ en: "This recording can’t be played right now. You can still read the sentence and say it.", fr: "Cet enregistrement ne peut pas être lu pour le moment. Vous pouvez quand même lire la phrase et la dire." })}
          </p>
        )}

        {!canRecord ? (
          <div className="mt-6 rounded-2xl border border-navy/10 p-4" data-testid="voice-consent">
            <p className="text-[14.5px] leading-relaxed text-navy">
              {t({
                en: "To practise out loud we need your permission to record. Each sentence is checked once and not kept. Your final paragraph stays on this device until you leave the lesson.",
                fr: "Pour pratiquer à voix haute, il nous faut votre accord pour enregistrer. Chaque phrase est vérifiée une fois et n’est pas conservée. Votre paragraphe final reste sur cet appareil jusqu’à ce que vous quittiez la leçon.",
              })}
            </p>
            <button type="button" onClick={allowVoice} disabled={consentBusy} className="mt-3 inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-5 text-[15px] font-bold text-white disabled:opacity-60">
              {consentBusy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Mic size={16} aria-hidden />} {t({ en: "Allow the microphone", fr: "Autoriser le micro" })}
            </button>
            {consentFailed && (
              <p role="alert" className="mt-2 text-[14px] text-navy">
                {t({ en: "That couldn’t be saved. Check your connection and try again.", fr: "Impossible d’enregistrer ce choix. Vérifiez votre connexion et réessayez." })}
              </p>
            )}
          </div>
        ) : (
          f.phase !== "result" && (
            <div className="mt-8 flex items-center gap-4">
              <button
                type="button"
                onClick={f.phase === "recording" ? () => void stopRecording() : () => void record()}
                aria-disabled={f.phase === "starting" || f.phase === "checking"} // not `disabled`: that would drop keyboard focus
                className={cn("grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full text-white transition active:scale-95 aria-disabled:opacity-60", f.phase === "recording" ? "bg-maple" : "bg-navy")}
                aria-label={f.phase === "recording" ? t({ en: "Stop recording", fr: "Arrêter l’enregistrement" }) : t({ en: "Record", fr: "Enregistrer" })}
                data-testid="guided-mic"
              >
                {f.phase === "recording" ? <Square size={24} className="fill-current" aria-hidden /> : f.phase === "ready" ? <Mic size={28} aria-hidden /> : <Loader2 size={26} className="animate-spin" aria-hidden />}
              </button>
              <div className="min-w-0 flex-1">
                {f.phase === "recording" && <Waveform level={rec.level} color="bg-maple" />}
                <p className="text-[15px] font-semibold text-navy" role="status" data-testid="guided-status">
                  {f.phase === "ready" && (paragraph ? t({ en: "Tap the mic and say your own version.", fr: "Touchez le micro et dites votre version." }) : t({ en: "Tap the mic and say it.", fr: "Touchez le micro et dites-la." }))}
                  {f.phase === "starting" && t({ en: "Opening the mic. Your browser may ask for permission.", fr: "Ouverture du micro. Votre navigateur peut demander l’autorisation." })}
                  {f.phase === "recording" && t({ en: "Recording. Tap to stop.", fr: "Enregistrement. Touchez pour arrêter." })}
                  {f.phase === "checking" && (paragraph ? t({ en: "Getting your recording ready…", fr: "Préparation de votre enregistrement…" }) : t({ en: "Checking your pronunciation…", fr: "Vérification de votre prononciation…" }))}
                </p>
              </div>
            </div>
          )
        )}

        {f.phase === "result" && o && (
          <div ref={panel} tabIndex={-1} role="status" className={cn("mt-8 rounded-2xl p-4 outline-none sm:p-5", o.kind === "clear" || o.kind === "saved" ? "bg-[#eef8f2]" : o.kind === "tip" ? "bg-gold/15" : "bg-light")} data-testid="guided-result" data-kind={o.kind} data-reason={o.kind === "none" ? o.reason : undefined}>
            <Result o={o} />
            {mine && (
              <button type="button" onClick={() => (playing === mine ? silence() : play(mine))} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl border border-navy/15 bg-white px-4 text-[14.5px] font-bold text-navy" data-testid="guided-mine">
                {playing === mine ? <Square size={14} className="fill-current" aria-hidden /> : <Play size={15} aria-hidden />}
                {playing === mine ? t({ en: "Stop", fr: "Arrêter" }) : t({ en: "Play my recording", fr: "Écouter mon enregistrement" })}
              </button>
            )}
          </div>
        )}
      </div>

      {(f.phase === "result" || f.phase === "checking" || f.phase === "starting" || !canRecord) && (
        <footer className="sticky bottom-0 -mx-4 flex gap-3 border-t border-mist bg-white px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 sm:mx-0 sm:px-0">
          {f.phase === "result" ? (
            <>
              <button type="button" onClick={retry} className="inline-flex h-14 shrink-0 items-center gap-2 rounded-2xl border-2 border-mist px-5 text-[16px] font-bold text-navy hover:bg-light" data-testid="guided-retry">
                <RotateCcw size={17} aria-hidden /> {t({ en: "Retry", fr: "Réessayer" })}
              </button>
              <button type="button" onClick={advance} className="h-14 flex-1 rounded-2xl bg-navy px-3 text-[16px] font-bold text-white" data-testid="guided-continue">
                {goOn}
              </button>
            </>
          ) : (
            <button type="button" onClick={advance} className="h-14 flex-1 rounded-2xl border-2 border-mist px-3 text-[16px] font-bold text-navy hover:bg-light" data-testid="guided-continue">
              {paragraph ? t({ en: "Finish anyway", fr: "Terminer quand même" }) : t({ en: "Continue anyway", fr: "Continuer quand même" })}
            </button>
          )}
        </footer>
      )}
    </div>
  );
}

function Result({ o }: { o: Feedback | { kind: "saved" } }) {
  const { t } = useI18n();
  if (o.kind === "clear") return <p className="flex items-center gap-2 text-[17px] font-bold text-[#1d6b47]"><Check size={20} aria-hidden /> {t({ en: "Clear! We understood every word.", fr: "Très clair ! Nous avons compris chaque mot." })}</p>;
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
  return (
    <>
      <p className="text-[17px] font-bold text-navy">
        {t({ en: "One thing to work on:", fr: "Un point à travailler :" })} <span lang="fr">«&nbsp;{o.word}&nbsp;»</span>
      </p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-navy">
        {o.status === "missed"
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
  useEffect(() => title.current?.focus(), []);
  const cta = "inline-flex h-14 w-full items-center justify-center rounded-2xl px-6 text-[16px] font-bold";
  return (
    <div className="mx-auto max-w-sm pt-[18vh] text-center" data-testid="guided-complete">
      <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-mint text-white">
        <Check size={40} aria-hidden />
      </span>
      <h1 ref={title} tabIndex={-1} className="mt-6 text-[1.8rem] font-bold leading-tight text-navy outline-none">
        {t({ en: "Lesson complete", fr: "Leçon terminée" })}
      </h1>
      <p className="mt-2 text-[16px] text-slate-ink">{t({ en: `You’ve been through all of “${lesson.title.en}”. Repeat it whenever you like.`, fr: `Vous avez parcouru toute la leçon « ${lesson.title.fr} ». Refaites-la quand vous voulez.` })}</p>
      <div className="mt-8 space-y-3">
        {next && (
          <Link href={`/app/speak/guided/${next.id}`} className={cn(cta, "bg-navy text-white")} data-testid="guided-next">
            {t({ en: `Next lesson: ${next.title.en}`, fr: `Leçon suivante : ${next.title.fr}` })}
          </Link>
        )}
        <Link href="/app/speak/guided" className={cn(cta, next ? "border-2 border-mist text-navy" : "bg-navy text-white")} data-testid="guided-back">
          {t({ en: "Back to lessons", fr: "Retour aux leçons" })}
        </Link>
      </div>
    </div>
  );
}
