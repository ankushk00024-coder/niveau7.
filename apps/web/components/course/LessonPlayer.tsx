"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Loader2,
  SkipForward,
  Target,
  Timer,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  checkBuilt,
  checkTyped,
  CHECKPOINT_PASS,
  spokenScore,
  SPEAK_PASS,
  type Exercise,
} from "@/lib/course/engine";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { StreakInfo } from "@/lib/types";
import { milestoneToday } from "@/lib/engage/duo-streak";
import { Flame, WeekRow } from "@/components/streak/bits";
import { cn } from "@/lib/cn";
import {
  BuildEx,
  ChooseEx,
  IntroCard,
  ListenEx,
  MatchEx,
  PictureEx,
  SpeakEx,
  TypeEx,
  type Pick,
} from "./Exercises";
import { chime, stopSound } from "./sound";
import { JUST_DONE_KEY } from "@/lib/course/road";
import { clearPlace, loadPlace, savePlace, type Outcome } from "@/lib/course/resume";

type Feedback = {
  ok: boolean;
  skipped?: boolean;
  note?: string;
  answer?: string;
} | null;
type Finished = {
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
  seconds: number;
  xp: number;
  before: StreakInfo | null;
  after: StreakInfo | null;
  /** the result could not be saved: offer "Try again" */
  failed?: boolean;
  /** every question was skipped: nothing is saved and the lesson stays open */
  unsaved?: boolean;
};

const answerOf = (ex: Exercise) =>
  ex.kind === "picture"
    ? `${ex.options.find((o) => o.id === ex.answer)?.emoji ?? ""} ${ex.word}`.trim()
    : ex.kind === "choose" ||
  ex.kind === "listen" ||
  ex.kind === "build" ||
  ex.kind === "type"
    ? ex.answer
    : ex.kind === "speak"
      ? ex.fr
      : "";

/** What a non-course session (vocabulary) saves when it ends; returns the same shape as a lesson. */
export type SessionFinish = (r: { correct: number; total: number; seconds: number; outcomes: Record<string, Outcome> }) => Promise<{ xp: number; before: StreakInfo; streak: StreakInfo }>;

export function LessonPlayer({
  id,
  title,
  exercises,
  checkpoint = false,
  onExit,
  onFinish,
  doneTitle,
  resume = false,
}: {
  id: string;
  title: string;
  exercises: Exercise[];
  checkpoint?: boolean;
  onExit: () => void;
  /** save something other than a course lesson (vocabulary sessions) */
  onFinish?: SessionFinish;
  /** headline on the result screen instead of "Lesson complete!" */
  doneTitle?: string;
  /** keep the learner's place on this device and pick up there next time (course lessons) */
  resume?: boolean;
}) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [place] = useState(() => (resume ? loadPlace(id) : null));
  const [resumed, setResumed] = useState(!!place);
  const [queue, setQueue] = useState<Exercise[]>(place?.queue ?? exercises);
  const [i, setI] = useState(place?.i ?? 0);
  const [pick, setPick] = useState<Pick>(null);
  const [fb, setFb] = useState<Feedback>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<Finished | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const results = useRef(new Map<string, Outcome>(place?.results)); // first try per exercise
  const retried = useRef(new Set<string>(place?.retried)); // each exercise comes back at most once
  const started = useRef(Date.now() - (place?.seconds ?? 0) * 1000);
  const graded = useMemo(
    () => exercises.filter((e) => e.kind !== "intro").length,
    [exercises],
  );
  const ex = queue[i];
  const progress = Math.min(1, i / queue.length);

  useEffect(() => () => stopSound(), []);

  // remember the place after every answer (an answered question isn't asked again)
  useEffect(() => {
    if (!resume || done || saving) return;
    const at = fb && i + 1 < queue.length ? i + 1 : i;
    if (at < 1) return;
    savePlace({ id, queue, i: at, results: [...results.current], retried: [...retried.current], seconds: Math.round((Date.now() - started.current) / 1000), at: Date.now() });
  }, [resume, id, i, fb, queue, done, saving]);

  const restart = () => {
    clearPlace(id);
    results.current.clear();
    retried.current.clear();
    started.current = Date.now();
    setQueue(exercises);
    setI(0);
    setFb(null);
    setPick(null);
    setResumed(false);
  };

  const finish = useCallback(async () => {
    setSaving(true);
    const all = [...results.current.values()];
    const correct = all.filter((o) => o === "correct").length;
    const wrong = all.filter((o) => o === "wrong").length;
    const skipped = all.filter((o) => o === "skipped").length;
    const total = Math.max(1, all.length);
    const seconds = Math.round((Date.now() - started.current) / 1000);
    const counts = { correct, wrong, skipped, total, seconds };
    if (correct + wrong === 0 && all.length > 0) {
      // all skipped: show the result, but it doesn't finish the lesson or count for the streak
      const s = await data.getStreak().catch(() => null);
      clearPlace(id);
      setDone({ ...counts, xp: 0, before: s, after: s, unsaved: true });
      setSaving(false);
      return;
    }
    try {
      if (onFinish) {
        const r = await onFinish({ correct, total, seconds, outcomes: Object.fromEntries(results.current) });
        setDone({ ...counts, xp: r.xp, before: r.before, after: r.streak });
        return;
      }
      const r = await data.completeLesson(id, { correct, total, seconds });
      clearPlace(id);
      setDone({ ...counts, xp: r.xp, before: r.before, after: r.streak });
      try {
        sessionStorage.setItem(
          JUST_DONE_KEY,
          JSON.stringify({
            id,
            title,
            correct,
            wrong,
            skipped,
            at: Date.now(),
          }),
        );
      } catch {
        /* the pop-up on the path is optional */
      }
    } catch {
      const s = await data.getStreak().catch(() => null);
      setDone({ ...counts, xp: 0, before: s, after: s, failed: true });
    } finally {
      setSaving(false);
    }
  }, [id, title, onFinish]);

  const next = useCallback(() => {
    stopSound();
    setFb(null);
    setPick(null);
    setResumed(false);
    if (i + 1 >= queue.length) void finish();
    else setI(i + 1);
  }, [i, queue.length, finish]);

  const grade = useCallback(
    (ok: boolean, note?: string) => {
      if (!ex) return;
      if (!results.current.has(ex.key))
        results.current.set(ex.key, ok ? "correct" : "wrong");
      // a wrong answer comes back once at the end (not in the checkpoint, which is a test)
      if (!ok && !checkpoint && !retried.current.has(ex.key)) {
        retried.current.add(ex.key);
        setQueue((q) => [...q, ex]);
      }
      chime(ok);
      setFb({ ok, note, answer: ok && !note ? undefined : answerOf(ex) });
    },
    [ex, checkpoint],
  );

  const check = useCallback(() => {
    if (!ex || fb) return;
    if (ex.kind === "choose" || ex.kind === "listen" || ex.kind === "picture")
      return grade(pick === ex.answer);
    if (ex.kind === "build")
      return grade(Array.isArray(pick) && checkBuilt(pick, ex.answer));
    if (ex.kind === "type") {
      const v = checkTyped(typeof pick === "string" ? pick : "", ex.answer);
      if (v === "correct") return grade(true);
      if (v === "accent")
        return grade(
          true,
          t({ en: "Watch the accents:", fr: "Attention aux accents :" }),
        );
      if (v === "digits")
        return grade(true, t({ en: "Right. In words:", fr: "Exact. En lettres :" }));
      if (v === "typo")
        return grade(
          true,
          t({
            en: "Small typo. The answer is:",
            fr: "Petite faute de frappe. La réponse est :",
          }),
        );
      return grade(false);
    }
    if (ex.kind === "speak") {
      const s = spokenScore(typeof pick === "string" ? pick : "", ex.fr);
      return grade(
        s >= SPEAK_PASS,
        s >= SPEAK_PASS && s < 1
          ? t({ en: "Good. Say every word:", fr: "Bien. Dites chaque mot :" })
          : undefined,
      );
    }
  }, [ex, fb, pick, grade, t]);

  // keyboard: Enter checks / continues, 1–4 picks an option
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done || confirmExit) return;
      const typing = (e.target as HTMLElement)?.tagName === "INPUT";
      if (e.key === "Enter" && !typing) {
        e.preventDefault();
        if (fb || ex?.kind === "intro") next();
        else if (pick) check();
      }
      if (
        !fb &&
        !typing &&
        ex &&
        (ex.kind === "choose" || ex.kind === "listen" || ex.kind === "picture") &&
        /^[1-4]$/.test(e.key)
      ) {
        const o = ex.options[Number(e.key) - 1];
        setPick(o == null ? null : typeof o === "string" ? o : o.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fb, ex, pick, next, check, done, confirmExit]);

  if (done)
    return (
      <LessonDone
        r={done}
        checkpoint={checkpoint}
        onExit={onExit}
        doneTitle={doneTitle}
        onRetry={() => {
          setDone(null);
          void finish();
        }}
      />
    );
  if (!ex || saving)
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <Loader2 className="animate-spin text-navy" />
      </div>
    );

  const canCheck =
    ex.kind === "intro" || !!(Array.isArray(pick) ? pick.length : pick);
  /** Skip: no penalty beyond not scoring it; the answer is shown so the learner still sees it. Never comes back. */
  const skip = () => {
    if (!ex || fb || ex.kind === "intro") return;
    if (!results.current.has(ex.key)) results.current.set(ex.key, "skipped");
    stopSound();
    setFb({ ok: false, skipped: true, answer: answerOf(ex) || undefined });
  };
  const skipSpeak = () => {
    // "can't speak now": skip this one and drop the other speaking questions from this lesson
    setQueue((q) => q.filter((x, j) => j <= i || x.kind !== "speak"));
    skip();
  };
  /** no microphone here: the learner said it out loud anyway. Not scored, and no more speaking questions in this lesson. */
  const saidIt = () => {
    stopSound();
    const q = queue.filter((x, j) => j <= i || x.kind !== "speak");
    setQueue(q);
    setPick(null);
    if (i + 1 >= q.length) void finish();
    else setI(i + 1);
  };

  return (
    <div
      className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-2xl flex-col pb-40 lg:min-h-0"
      data-testid="lesson-player"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (i === 0 ? onExit() : setConfirmExit(true))}
          aria-label={t({ en: "Quit lesson", fr: "Quitter la leçon" })}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-ink hover:bg-light"
        >
          <X size={24} />
        </button>
        <div
          className="h-4 flex-1 overflow-hidden rounded-full bg-mist"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          aria-label={title}
        >
          <motion.div
            className="h-full rounded-full bg-mint"
            animate={{ width: `${Math.max(3, progress * 100)}%` }}
            transition={{ duration: reduce ? 0 : 0.4 }}
          />
        </div>
        {checkpoint && (
          <span className="text-[13px] font-bold text-slate-ink">
            {Math.min(i + 1, graded)}/{graded}
          </span>
        )}
      </div>

      {resumed && (
        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-2 text-center text-[14px] text-slate-ink" data-testid="lesson-resumed">
          {t({ en: "You’re back where you left off.", fr: "Vous reprenez où vous étiez." })}
          <button type="button" onClick={restart} className="py-1 font-bold text-navy underline underline-offset-4">
            {t({ en: "Start again", fr: "Recommencer" })}
          </button>
        </p>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={`${ex.key}-${i}`}
          initial={reduce ? false : { x: 24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={reduce ? undefined : { x: -24, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-7 flex-1"
        >
          {ex.kind === "intro" && <IntroCard ex={ex} />}
          {ex.kind === "choose" && (
            <ChooseEx ex={ex} pick={pick} setPick={setPick} locked={!!fb} />
          )}
          {ex.kind === "listen" && (
            <ListenEx ex={ex} pick={pick} setPick={setPick} locked={!!fb} />
          )}
          {ex.kind === "picture" && (
            <PictureEx ex={ex} pick={pick} setPick={setPick} locked={!!fb} />
          )}
          {ex.kind === "match" && (
            <MatchEx
              ex={ex}
              locked={!!fb}
              onDone={(m) =>
                grade(
                  m <= 1,
                  m === 1
                    ? t({
                        en: "One slip, but you got them all.",
                        fr: "Une erreur, mais tout est trouvé.",
                      })
                    : undefined,
                )
              }
            />
          )}
          {ex.kind === "build" && (
            <BuildEx ex={ex} pick={pick} setPick={setPick} locked={!!fb} />
          )}
          {ex.kind === "type" && (
            <TypeEx
              ex={ex}
              pick={pick}
              setPick={setPick}
              locked={!!fb}
              onEnter={check}
            />
          )}
          {ex.kind === "speak" && (
            <SpeakEx
              ex={ex}
              setPick={setPick}
              locked={!!fb}
              onSkip={skipSpeak}
              onSaid={saidIt}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* bottom bar: Check → feedback → Continue */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t-2 pb-[max(env(safe-area-inset-bottom),12px)] pt-4 transition-colors",
          fb
            ? fb.skipped
              ? "border-transparent bg-light"
              : fb.ok
                ? "border-transparent bg-[#D7FFB8]"
                : "border-transparent bg-[#FFDFE0]"
            : "border-mist bg-white",
        )}
      >
        <div
          className={cn(
            "mx-auto flex max-w-2xl gap-3 px-4 sm:items-center sm:justify-between",
            fb ? "flex-col sm:flex-row" : "flex-row items-center",
          )}
        >
          {fb?.skipped ? (
            <div
              className="flex items-start gap-3"
              role="status"
              aria-live="assertive"
            >
              <SkipForward size={28} className="shrink-0 text-navy" />
              <div>
                <div className="text-[19px] font-bold text-navy">
                  {t({ en: "Skipped", fr: "Question passée" })}
                </div>
                {fb.answer && (
                  <div className="text-[15.5px] text-slate-ink">
                    {t({ en: "The answer: ", fr: "La réponse : " })}
                    <span className="font-bold text-navy" lang="fr">
                      {fb.answer}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : fb ? (
            <div
              className="flex items-start gap-3"
              role="status"
              aria-live="assertive"
            >
              {fb.ok ? (
                <CheckCircle2 size={30} className="shrink-0 text-[#2b7a0b]" />
              ) : (
                <XCircle size={30} className="shrink-0 text-[#a10e15]" />
              )}
              <div>
                <div
                  className={cn(
                    "text-[19px] font-bold",
                    fb.ok ? "text-[#2b7a0b]" : "text-[#a10e15]",
                  )}
                >
                  {fb.ok
                    ? t({ en: "Nice!", fr: "Bravo !" })
                    : t({ en: "Correct answer:", fr: "Bonne réponse :" })}
                </div>
                {fb.note && (
                  <div className="text-[15px] font-semibold text-[#2b7a0b]">
                    {fb.note}
                  </div>
                )}
                {fb.answer && (
                  <div
                    className={cn(
                      "text-[16px] font-bold",
                      fb.ok ? "text-[#2b7a0b]" : "text-[#a10e15]",
                    )}
                    lang="fr"
                  >
                    {fb.answer}
                  </div>
                )}
              </div>
            </div>
          ) : ex.kind !== "intro" ? (
            <button
              type="button"
              data-testid="lesson-skip"
              onClick={ex.kind === "speak" ? skipSpeak : skip}
              className="h-14 shrink-0 rounded-2xl border-2 border-b-4 border-mist bg-white px-5 text-[16px] font-bold text-slate-ink transition hover:bg-light active:translate-y-[2px] active:border-b-2 sm:px-7"
            >
              {t({ en: "Skip", fr: "Passer" })}
            </button>
          ) : (
            <span className="hidden sm:block" />
          )}
          <button
            type="button"
            data-testid="lesson-action"
            disabled={!fb && !canCheck}
            onClick={() => (fb || ex.kind === "intro" ? next() : check())}
            className={cn(
              "h-14 w-full min-w-0 flex-1 rounded-2xl border-b-4 px-8 text-[17px] font-bold transition active:translate-y-[2px] active:border-b-2 sm:w-auto sm:flex-none sm:min-w-[180px]",
              fb
                ? fb.skipped
                  ? "border-[#001634] bg-ink-900 text-white"
                  : fb.ok
                    ? "border-[#245c06] bg-[#3a7d0a] text-white"
                    : "border-[#7a0a10] bg-[#a10e15] text-white"
                : canCheck
                  ? "border-[#245c06] bg-[#3a7d0a] text-white"
                  : "border-mist bg-mist text-slate-ink",
            )}
          >
            {fb || ex.kind === "intro"
              ? t({ en: "Continue", fr: "Continuer" })
              : t({ en: "Check", fr: "Vérifier" })}
          </button>
        </div>
      </div>

      {confirmExit && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-navy/40 sm:place-items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quit-title"
        >
          <div className="w-full rounded-t-[28px] bg-white p-6 pb-[max(env(safe-area-inset-bottom),24px)] text-center sm:max-w-sm sm:rounded-[28px]">
            <h2 id="quit-title" className="text-[20px] font-bold text-navy">
              {resume ? t({ en: "Take a break?", fr: "Faire une pause ?" }) : t({ en: "Wait, don’t go!", fr: "Attendez, ne partez pas !" })}
            </h2>
            <p className="mt-2 text-[15px] text-slate-ink">
              {resume
                ? t({
                    en: "Your place is saved. You can finish this lesson later, right from here.",
                    fr: "Votre place est gardée. Vous pourrez finir cette leçon plus tard, à partir d’ici.",
                  })
                : t({
                    en: "You’ll lose your progress in this lesson.",
                    fr: "Vous perdrez votre progression dans cette leçon.",
                  })}
            </p>
            <button
              type="button"
              onClick={() => setConfirmExit(false)}
              className="mt-5 w-full rounded-2xl border-b-4 border-[#245c06] bg-[#3a7d0a] py-3.5 text-[16px] font-bold text-white"
            >
              {t({ en: "Keep learning", fr: "Continuer d’apprendre" })}
            </button>
            <button
              type="button"
              onClick={onExit}
              className="mt-3 h-12 w-full rounded-2xl text-[15px] font-bold text-maple"
            >
              {resume ? t({ en: "Leave for now", fr: "Quitter pour l’instant" }) : t({ en: "End lesson", fr: "Terminer la leçon" })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Zap;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl border-2", color)}>
      <div className="px-2 py-1 text-center text-[12px] font-bold">
        {label}
      </div>
      <div className="flex items-center justify-center gap-1.5 bg-white py-3 text-[20px] font-bold text-navy">
        <Icon size={18} /> {value}
      </div>
    </div>
  );
}

/** Correct / wrong / skipped — counted on the first try at each question. */
function Breakdown({ r }: { r: Finished }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const rows = [
    {
      key: "correct",
      n: r.correct,
      label: t({ en: "Correct", fr: "Justes" }),
      Icon: Check,
      box: "bg-[#D7FFB8] text-[#245c06]",
      dot: "bg-[#3a7d0a]",
    },
    {
      key: "wrong",
      n: r.wrong,
      label: t({ en: "Wrong", fr: "Fausses" }),
      Icon: X,
      box: "bg-[#FFDFE0] text-[#a10e15]",
      dot: "bg-[#a10e15]",
    },
    {
      key: "skipped",
      n: r.skipped,
      label: t({ en: "Skipped", fr: "Passées" }),
      Icon: SkipForward,
      box: "bg-light text-navy",
      dot: "bg-ink-900",
    },
  ] as const;
  return (
    <section
      className="mt-7 w-full rounded-2xl border-2 border-mist p-4"
      aria-label={t({ en: "Your answers", fr: "Vos réponses" })}
      data-testid="lesson-breakdown"
    >
      <div className="text-left text-[13.5px] font-bold text-slate-ink">
        {t({ en: `${r.total} questions`, fr: `${r.total} questions` })}
      </div>
      <div
        className="mt-2 flex h-3 w-full overflow-hidden rounded-full bg-mist"
        aria-hidden
      >
        {rows.map((x, k) =>
          x.n ? (
            <motion.span
              key={x.key}
              className={cn("h-full", x.dot)}
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${(x.n / Math.max(1, r.total)) * 100}%` }}
              transition={{
                duration: 0.6,
                delay: 0.2 + k * 0.25,
                ease: "easeOut",
              }}
            />
          ) : null,
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {rows.map((x, k) => (
          <motion.div
            key={x.key}
            initial={reduce ? false : { y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 + k * 0.12 }}
            className={cn(
              "flex flex-col items-center rounded-xl py-2.5",
              x.box,
            )}
            data-testid={`count-${x.key}`}
          >
            <x.Icon size={18} strokeWidth={3} aria-hidden />
            <span className="mt-0.5 text-[24px] font-bold leading-none">
              {x.n}
            </span>
            <span className="mt-1 text-[13px] font-bold">{x.label}</span>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

/** End of a lesson: XP, accuracy, time — then the streak screen when today just started counting. */
function LessonDone({
  r,
  checkpoint,
  onExit,
  doneTitle,
  onRetry,
}: {
  onRetry: () => void;
  r: Finished;
  checkpoint: boolean;
  onExit: () => void;
  doneTitle?: string;
}) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const after = r.after;
  const extended = !!r.before && !!after && !r.before.practiced_today && after.practiced_today;
  const [step, setStep] = useState<"stats" | "streak">("stats");
  const acc = Math.round((r.correct / Math.max(1, r.total)) * 100);
  const passed =
    !checkpoint || r.correct / Math.max(1, r.total) >= CHECKPOINT_PASS;
  const mins = Math.floor(r.seconds / 60);
  const secs = String(r.seconds % 60).padStart(2, "0");
  const ms = after ? milestoneToday(after) : null;

  if (step === "streak" && after) {
    return (
      <div
        className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center text-center"
        data-testid="streak-extended"
      >
        <motion.div
          initial={reduce ? false : { scale: 0.4, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 220, damping: 12 }}
        >
          <Flame size={120} />
        </motion.div>
        <motion.div
          initial={reduce ? false : { y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="mt-2 text-[5rem] font-bold leading-none text-maple-400"
        >
          {after.current}
        </motion.div>
        <div className="text-[1.5rem] font-bold text-maple">
          {t({
            en: "day streak!",
            fr: after.current > 1 ? "jours de série !" : "jour de série !",
          })}
        </div>
        {ms && (
          <div className="mt-3 rounded-full bg-gold px-4 py-1.5 text-[15px] font-bold text-navy">
            {t({ en: `${ms}-day milestone`, fr: `Palier de ${ms} jours` })} 🏆
          </div>
        )}
        <div className="mt-6 w-full rounded-2xl border-2 border-mist p-4">
          <WeekRow s={after} />
        </div>
        <p className="mt-4 text-[15.5px] text-slate-ink">
          {after.current === 1
            ? t({
                en: "Day one. Come back tomorrow to keep it going.",
                fr: "Premier jour. Revenez demain pour continuer.",
              })
            : t({
                en: "Keep it alive: practise every day, even for 3 minutes.",
                fr: "Gardez-la vivante : pratiquez chaque jour, même 3 minutes.",
              })}
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-8 h-14 w-full rounded-2xl border-b-4 border-[#245c06] bg-[#3a7d0a] text-[17px] font-bold text-white"
        >
          {t({ en: "Continue", fr: "Continuer" })}
        </button>
      </div>
    );
  }

  return (
    <div
      className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center text-center"
      data-testid="lesson-done"
    >
      <motion.div
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 14 }}
        className="text-[72px] leading-none"
      >
        {passed && !r.unsaved ? "🎉" : "💪"}
      </motion.div>
      <h1 className="mt-4 text-[1.9rem] font-bold tracking-[-0.02em] text-navy">
        {r.unsaved
          ? t({ en: "All questions skipped", fr: "Toutes les questions passées" })
          : checkpoint
          ? passed
            ? t({
                en: "You passed! French from zero is complete.",
                fr: "Réussi ! Le cours depuis zéro est terminé.",
              })
            : t({ en: "Almost there", fr: "Presque" })
          : acc === 100
            ? doneTitle ? `${doneTitle} 💯` : t({ en: "Perfect lesson!", fr: "Leçon parfaite !" })
            : doneTitle ?? t({ en: "Lesson complete!", fr: "Leçon terminée !" })}
      </h1>
      {r.unsaved && (
        <p className="mt-2 text-[15.5px] text-slate-ink" data-testid="lesson-unsaved">
          {t({
            en: "Answer at least one question to finish this lesson. Give it a try: wrong answers are fine.",
            fr: "Répondez à au moins une question pour terminer la leçon. Essayez : se tromper, c’est normal.",
          })}
        </p>
      )}
      {checkpoint && !passed && !r.unsaved && (
        <p className="mt-2 text-[15.5px] text-slate-ink">
          {t({
            en: `You need ${Math.round(CHECKPOINT_PASS * 100)}% to pass. Review a unit and try again.`,
            fr: `Il faut ${Math.round(CHECKPOINT_PASS * 100)} % pour réussir. Révisez une unité et réessayez.`,
          })}
        </p>
      )}
      {checkpoint && passed && (
        <p className="mt-2 text-[15.5px] text-slate-ink">
          {t({
            en: "You know the basics. Every Parlé 7 feature is ready for you: start with listening and writing practice.",
            fr: "Vous avez les bases. Toutes les fonctions de Parlé 7 vous attendent : commencez par l’écoute et l’écrit.",
          })}
        </p>
      )}
      {r.failed && (
        <div className="mt-4 w-full rounded-2xl bg-[#FFDFE0] p-4 text-[15px] text-[#7a0a10]" role="alert" data-testid="lesson-save-failed">
          {t({ en: "Your result isn’t saved yet. Check your internet connection.", fr: "Votre résultat n’est pas encore enregistré. Vérifiez votre connexion internet." })}
          <button type="button" onClick={onRetry} className="mt-2 block w-full rounded-xl bg-[#a10e15] py-3 font-bold text-white">
            {t({ en: "Try again", fr: "Réessayer" })}
          </button>
        </div>
      )}
      <Breakdown r={r} />
      <div className="mt-4 grid w-full grid-cols-3 gap-3">
        <Stat
          icon={Zap}
          label={t({ en: "Total XP", fr: "XP total" })}
          value={String(r.xp)}
          color="border-gold bg-gold text-navy"
        />
        <Stat
          icon={Target}
          label={t({ en: "Accuracy", fr: "Précision" })}
          value={`${acc}%`}
          color="border-[#2b7a0b] bg-[#2b7a0b] text-white"
        />
        <Stat
          icon={Timer}
          label={t({ en: "Time", fr: "Temps" })}
          value={`${mins}:${secs}`}
          color="border-[#1f4e9e] bg-[#1f4e9e] text-white"
        />
      </div>
      <button
        type="button"
        data-testid="lesson-done-continue"
        onClick={() => (extended ? setStep("streak") : onExit())}
        className="mt-8 h-14 w-full rounded-2xl border-b-4 border-[#245c06] bg-[#3a7d0a] text-[17px] font-bold text-white"
      >
        {t({ en: "Continue", fr: "Continuer" })}
      </button>
      {checkpoint && passed && (
        <Link
          href="/app/train"
          className="mt-3 text-[15px] font-bold text-navy underline underline-offset-4"
        >
          {t({ en: "Go to practice", fr: "Aller à la pratique" })}
        </Link>
      )}
    </div>
  );
}
