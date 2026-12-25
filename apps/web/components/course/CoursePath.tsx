"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BookOpen,
  Box,
  CaseSensitive,
  Check,
  Clock,
  Footprints,
  Hash,
  House,
  Leaf,
  LifeBuoy,
  Lock,
  MessageCircle,
  Star,
  Sun,
  Trophy,
  User,
  Utensils,
  X,
} from "lucide-react";
import {
  ALL_LESSONS,
  CHECKPOINT_ID,
  COURSE_TITLE,
  LESSON_COUNT,
  lessonById,
  UNITS,
  type Lesson,
  type Unit,
} from "@/lib/course/content";
import {
  courseComplete,
  lessonState,
  nextLessonId,
  unitProgress,
  type CourseProgress,
} from "@/lib/course/engine";
import { FREE_LESSONS, needsPlan, PAID_LESSONS } from "@/lib/course/access";
import { useBilling } from "@/lib/billing/useBilling";
import { formatPrice, PLANS } from "@/lib/billing/catalog";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { StreakInfo } from "@/lib/types";
import { Flame } from "@/components/streak/bits";
import {
  fillPlan,
  filledSegments,
  JUST_DONE_KEY,
  roadSegments,
  type Pt,
} from "@/lib/course/road";
import { cn } from "@/lib/cn";

const ICON = {
  chat: MessageCircle,
  abc: CaseSensitive,
  hash: Hash,
  user: User,
  cube: Box,
  star: Star,
  home: House,
  food: Utensils,
  clock: Clock,
  sun: Sun,
  run: Footprints,
  help: LifeBuoy,
  maple: Leaf,
};
/** unit banner colours: white text on every one passes AA */
export const UNIT_BG: Record<Unit["color"], string> = {
  blue: "bg-ink-900",
  red: "bg-maple",
  navy: "bg-navy",
  teal: "bg-teal",
  gold: "bg-[#8a5a00]",
  mint: "bg-[#1d6b47]",
  maple: "bg-[#a10e15]",
};
/** zigzag like a path: offsets in px for node n within a unit */
const OFFSETS = [0, 52, 74, 52, 0, -52, -74, -52];
const ROAD_KEY = "n7.basics.road"; // segments already drawn at the last visit (device only)

function Node({
  lesson,
  state,
  idx,
  start,
  plan,
  fresh,
  liRef,
  circleRef,
}: {
  lesson: Lesson;
  state: "done" | "current" | "locked";
  idx: number;
  start: boolean;
  /** the next lesson, but it needs a plan: opens the plan page */
  plan: boolean;
  fresh: boolean;
  liRef?: React.Ref<HTMLLIElement>;
  circleRef: (el: HTMLElement | null) => void;
}) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const Icon = ICON[lesson.icon] ?? Star;
  const x = OFFSETS[idx % OFFSETS.length];
  const body = (
    <motion.span
      ref={circleRef}
      // a small bob and tilt on hover; the lesson that just opened pops in
      initial={fresh && !reduce ? { scale: 0.5 } : false}
      animate={{ scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 11,
        delay: fresh ? 0.9 : 0,
      }}
      whileHover={
        reduce
          ? undefined
          : state === "locked"
            ? { y: [0, -4, 0, -2, 0], transition: { duration: 0.6 } }
            : {
                y: [0, -7, 0, -3, 0],
                rotate: [0, -6, 5, -2, 0],
                transition: { duration: 0.65 },
              }
      }
      whileTap={reduce ? undefined : { scale: 0.93 }}
      className={cn(
        "relative grid h-[72px] w-[72px] place-items-center rounded-full border-b-[6px] shadow-[0_0_0_6px_#fff]",
        state === "done" && "border-[#a87900] bg-gold text-navy",
        state === "current" && "border-[#7a0a10] bg-maple-400 text-white",
        state === "locked" && "border-[#b9c3d6] bg-mist text-slate-ink",
      )}
    >
      {state === "done" ? (
        <Check size={32} strokeWidth={3} />
      ) : state === "locked" || plan ? (
        <Lock size={26} />
      ) : (
        <Icon size={30} />
      )}
    </motion.span>
  );
  return (
    <li
      ref={liRef}
      className="relative z-10 flex scroll-mt-40 flex-col items-center"
      style={{ transform: `translateX(${x}px)` }}
    >
      {start && (
        <motion.span
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          className="mb-2 rounded-xl border-2 border-mist bg-white px-3 py-1.5 text-[14px] font-bold text-maple"
        >
          {plan ? t({ en: "With Premium", fr: "Avec Premium" }) : t({ en: "Start", fr: "Commencer" })}
        </motion.span>
      )}
      {state === "locked" ? (
        <span
          role="img"
          aria-label={`${lesson.title} · ${t({ en: "locked", fr: "verrouillée" })}`}
          title={t({
            en: "Finish the lesson before this one",
            fr: "Terminez la leçon précédente",
          })}
        >
          {body}
        </span>
      ) : (
        <Link
          href={`/app/basics/${lesson.id}`}
          aria-label={`${lesson.title}${state === "done" ? ` · ${t({ en: "done, practise again", fr: "terminée, refaire" })}` : plan ? ` · ${t({ en: "comes with Premium", fr: "inclus dans Premium" })}` : ""}`}
          data-testid={`node-${lesson.id}`}
          className="rounded-full"
        >
          {body}
        </Link>
      )}
      <span
        className={cn(
          "mt-2 max-w-[160px] rounded-lg bg-white px-2 py-0.5 text-center text-[13.5px] font-bold leading-tight",
          state === "locked" ? "text-slate-ink" : "text-navy",
        )}
      >
        {lesson.title}
      </span>
    </li>
  );
}

/** The road behind the circles: grey track for the whole course, gold up to where the learner is. New part draws in. */
function Road({ points, filled }: { points: Pt[]; filled: number }) {
  const reduce = useReducedMotion();
  const segs = useMemo(() => roadSegments(points), [points]);
  const [plan] = useState(() => {
    let seen: number | null = null;
    try {
      const v = localStorage.getItem(ROAD_KEY);
      seen = v == null ? null : Number(v);
    } catch {
      /* storage blocked: just draw it */
    }
    return fillPlan(filled, Number.isFinite(seen) ? seen : null);
  });
  useEffect(() => {
    try {
      localStorage.setItem(ROAD_KEY, String(filled));
    } catch {
      /* optional */
    }
  }, [filled]);
  if (segs.length === 0) return null;
  const w = Math.max(...points.map((p) => p.x)) + 40;
  const h = Math.max(...points.map((p) => p.y)) + 40;
  return (
    <svg
      className="pointer-events-none absolute left-0 top-0 z-0 overflow-visible"
      width={w}
      height={h}
      aria-hidden
      data-testid="course-road"
      data-filled={filled}
    >
      {segs.map((d, i) => (
        <path
          key={`t${i}`}
          d={d}
          fill="none"
          stroke="#e3e9f2"
          strokeWidth={14}
          strokeLinecap="round"
        />
      ))}
      {segs.slice(0, filled).map((d, i) => {
        const fresh = !reduce && i >= plan.instant;
        const delay = 0.25 + (i - plan.instant) * 0.45;
        return (
          <g key={`f${i}`}>
            <motion.path
              d={d}
              fill="none"
              stroke="#f2b705"
              strokeWidth={14}
              strokeLinecap="round"
              initial={fresh ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.6, delay, ease: "easeInOut" }}
            />
            <motion.path
              d={d}
              fill="none"
              stroke="#fff"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray="1 9"
              initial={fresh ? { opacity: 0 } : false}
              animate={{ opacity: 0.9 }}
              transition={{ duration: 0.3, delay: fresh ? delay + 0.5 : 0 }}
            />
          </g>
        );
      })}
    </svg>
  );
}

type JustDone = {
  id: string;
  title: string;
  correct: number;
  wrong: number;
  skipped: number;
  at: number;
};

/** "Congratulations" pop-up after a lesson, with what comes next. Closes by itself. */
function DoneToast({
  info,
  nextTitle,
  freeDone,
  onClose,
}: {
  info: JustDone;
  nextTitle: string | null;
  /** the next lesson needs a plan */
  freeDone: boolean;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  useEffect(() => {
    const id = setTimeout(onClose, 6500);
    return () => clearTimeout(id);
  }, [onClose]);
  return (
    <motion.div
      role="status"
      aria-live="polite"
      data-testid="lesson-toast"
      initial={reduce ? { opacity: 0 } : { y: 60, opacity: 0, scale: 0.9 }}
      animate={{ y: 0, opacity: 1, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { y: 40, opacity: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
      className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+96px)] z-50 mx-auto flex max-w-md items-start gap-3 rounded-[22px] border-2 border-[#3a7d0a] bg-white p-4 shadow-[0_12px_32px_rgba(10,26,80,0.18)] lg:bottom-8"
    >
      <motion.span
        className="text-[34px] leading-none"
        animate={
          reduce
            ? undefined
            : { rotate: [0, -14, 12, -6, 0], scale: [1, 1.2, 1] }
        }
        transition={{ duration: 0.8, delay: 0.3 }}
        aria-hidden
      >
        🎉
      </motion.span>
      <div className="min-w-0 flex-1">
        <div className="text-[16.5px] font-bold text-navy">
          {t({ en: "Congratulations!", fr: "Félicitations !" })}
        </div>
        <p className="text-[14.5px] text-slate-ink">
          {t({
            en: `You finished “${info.title}”.`,
            fr: `Vous avez terminé « ${info.title} ».`,
          })}{" "}
          {freeDone
            ? t({
                en: `Next is “${nextTitle}”, with Premium.`,
                fr: `La suite, « ${nextTitle} », est incluse dans Premium.`,
              })
            : nextTitle
            ? t({
                en: `Keep going: next is “${nextTitle}”.`,
                fr: `Continuez : prochaine leçon « ${nextTitle} ».`,
              })
            : t({
                en: "Every lesson is done. The final checkpoint is open.",
                fr: "Toutes les leçons sont faites. Le test final est ouvert.",
              })}
        </p>
        <p className="mt-1 text-[13px] font-bold text-slate-ink">
          <span className="text-[#245c06]">
            {t({ en: `${info.correct} correct`, fr: `${info.correct} justes` })}
          </span>{" "}
          ·{" "}
          <span className="text-[#a10e15]">
            {t({ en: `${info.wrong} wrong`, fr: `${info.wrong} fausses` })}
          </span>{" "}
          ·{" "}
          {t({ en: `${info.skipped} skipped`, fr: `${info.skipped} passées` })}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t({ en: "Close", fr: "Fermer" })}
        className="-m-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-ink hover:bg-light"
      >
        <X size={18} />
      </button>
    </motion.div>
  );
}

export function CoursePath() {
  const { t, locale } = useI18n();
  const { billing } = useBilling();
  const [p, setP] = useState<CourseProgress | null>(null);
  const [s, setS] = useState<StreakInfo | null>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  const roadRef = useRef<HTMLDivElement>(null);
  const stops = useRef<(HTMLElement | null)[]>([]);
  const [points, setPoints] = useState<Pt[]>([]);
  const [just, setJust] = useState<JustDone | null>(null);
  useEffect(() => {
    data
      .getCourseProgress()
      .then(setP)
      .catch(() => setP({ done: {}, checkpoint: null }));
    data
      .getStreak()
      .then(setS)
      .catch(() => {});
    try {
      const raw = sessionStorage.getItem(JUST_DONE_KEY);
      sessionStorage.removeItem(JUST_DONE_KEY);
      const j = raw ? (JSON.parse(raw) as JustDone) : null;
      if (j && Date.now() - j.at < 10 * 60_000) setJust(j);
    } catch {
      /* no pop-up then */
    }
  }, []);
  useEffect(() => {
    if (p && Object.keys(p.done).length)
      currentRef.current?.scrollIntoView({ block: "center" });
  }, [p]);
  // centres of every circle (and the trophy), relative to the road box; re-measured when the layout changes
  const measure = useCallback(() => {
    const box = roadRef.current?.getBoundingClientRect();
    if (!box) return;
    const pts: Pt[] = [];
    for (const el of stops.current) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      pts.push({
        x: r.left - box.left + r.width / 2,
        y: r.top - box.top + r.height / 2,
      });
    }
    setPoints((old) =>
      old.length === pts.length &&
      old.every(
        (o, k) =>
          Math.abs(o.x - pts[k].x) < 0.5 && Math.abs(o.y - pts[k].y) < 0.5,
      )
        ? old
        : pts,
    );
  }, []);
  useLayoutEffect(() => {
    if (!p) return;
    measure();
    const ro = new ResizeObserver(() => measure());
    if (roadRef.current) ro.observe(roadRef.current);
    return () => ro.disconnect();
  }, [p, measure]);
  const closeToast = useCallback(() => setJust(null), []);

  if (!p)
    return <div className="h-[600px] animate-pulse rounded-[28px] bg-white" />;
  const next = nextLessonId(p);
  const done = ALL_LESSONS.filter((l) => p.done[l.id]).length;
  const xp = Object.values(p.done).reduce((a, d) => a + d.xp, 0);
  const complete = courseComplete(p);
  const checkpointOpen = !next;
  // until the plan is known nothing looks locked; the lesson page checks again anyway
  const free = !!billing && !billing.has_access;
  const stop = free && !complete && needsPlan(p, next ?? CHECKPOINT_ID, false);
  const price = formatPrice(PLANS.premium_monthly.amount, "cad", locale);

  return (
    <div className="mx-auto max-w-2xl space-y-6" data-testid="course-path">
      <header className="rounded-[28px] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[1.75rem] font-bold tracking-[-0.02em] text-navy">
              {t(COURSE_TITLE)}
            </h1>
            <p className="mt-1 text-[15px] text-slate-ink">
              {t({
                en: "Letters, numbers, first words and simple sentences: the basics you need before exam practice.",
                fr: "Lettres, nombres, premiers mots et phrases simples : les bases avant la préparation à l’examen.",
              })}
            </p>
          </div>
          {s && (
            <Link
              href="/app/streak"
              className="flex shrink-0 items-center gap-1 rounded-2xl border-2 border-mist px-3 py-2"
              aria-label={t({
                en: `${s.current}-day streak`,
                fr: `Série de ${s.current} jours`,
              })}
            >
              <Flame size={22} lit={s.practiced_today} />
              <span
                className={cn(
                  "text-[18px] font-bold",
                  s.practiced_today ? "text-maple" : "text-slate-ink",
                )}
              >
                {s.current}
              </span>
            </Link>
          )}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div
            className="h-3 flex-1 overflow-hidden rounded-full bg-mist"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={LESSON_COUNT}
            aria-valuenow={done}
            aria-label={t({ en: "Lessons done", fr: "Leçons terminées" })}
          >
            <div
              className="h-full rounded-full bg-gold"
              style={{ width: `${(done / LESSON_COUNT) * 100}%` }}
            />
          </div>
          <span className="text-[13.5px] font-bold text-navy">
            {done}/{LESSON_COUNT}
          </span>
          <span className="rounded-full bg-gold/25 px-2.5 py-1 text-[13px] font-bold text-navy">
            {xp} XP
          </span>
        </div>
        {next && (
          <Link
            href={`/app/basics/${next}`}
            data-testid="course-cta"
            className="mt-4 flex min-h-14 items-center justify-center rounded-2xl border-b-4 border-[#245c06] bg-[#3a7d0a] px-5 py-3 text-center text-[17px] font-bold text-white transition active:translate-y-[2px] active:border-b-2"
          >
            {stop
              ? t({ en: "Continue with Premium", fr: "Continuer avec Premium" })
              : done === 0
              ? t({ en: "Start lesson 1", fr: "Commencer la leçon 1" })
              : t({ en: `Continue: ${lessonById(next)?.title}`, fr: `Continuer : ${lessonById(next)?.title}` })}
          </Link>
        )}
        {stop && next && (
          <p className="mt-3 text-[14.5px] text-slate-ink" data-testid="course-stop">
            {t({
              en: `Your next lesson is “${lessonById(next)?.title}”. The first ${FREE_LESSONS} lessons are free; the rest come with Premium, ${price} a month. Finished lessons stay open.`,
              fr: `Votre prochaine leçon : « ${lessonById(next)?.title} ». Les ${FREE_LESSONS} premières leçons sont gratuites ; la suite est incluse dans Premium, ${price} par mois. Les leçons terminées restent ouvertes.`,
            })}
          </p>
        )}
        {complete && (
          <p className="mt-4 rounded-2xl bg-[#D7FFB8] p-3 text-[14.5px] font-semibold text-[#245c06]">
            {t({
              en: "Course complete. You’re ready for listening, reading and writing practice.",
              fr: "Cours terminé. Vous êtes prêt·e pour l’écoute, la lecture et l’écrit.",
            })}{" "}
            <Link href="/app/train" className="underline underline-offset-4">
              {t({ en: "Go to practice", fr: "Aller à la pratique" })}
            </Link>
          </p>
        )}
      </header>

      <div ref={roadRef} className="relative space-y-6">
        {points.length > 1 && (
          <Road points={points} filled={filledSegments(p)} />
        )}
        {UNITS.map((u) => {
          const up = unitProgress(p, u.n);
          return (
            <section key={u.n} aria-labelledby={`unit-${u.n}`}>
              <div
                className={cn(
                  "relative z-10 flex items-center justify-between gap-3 rounded-[22px] p-4 text-white sm:p-5",
                  UNIT_BG[u.color],
                )}
              >
                <div>
                  <div className="text-[13px] font-bold text-white">
                    {t({ en: `Unit ${u.n}`, fr: `Unité ${u.n}` })} · {up.done}/
                    {up.total}
                  </div>
                  <h2
                    id={`unit-${u.n}`}
                    className="text-[1.2rem] font-bold leading-tight"
                  >
                    {u.title}
                  </h2>
                  <p className="mt-0.5 text-[14px] text-white/90">{u.goal}</p>
                </div>
                <Link
                  href={`/app/basics/guide/${u.n}`}
                  className="flex shrink-0 items-center gap-2 rounded-2xl border-2 border-white/40 px-3 py-2.5 text-[14px] font-bold"
                  aria-label={t({
                    en: `Guidebook for unit ${u.n}`,
                    fr: `Guide de l’unité ${u.n}`,
                  })}
                >
                  <BookOpen size={18} />{" "}
                  <span className="hidden sm:inline">
                    {t({ en: "Guidebook", fr: "Guide" })}
                  </span>
                </Link>
              </div>
              <ol className="mt-7 flex flex-col items-center gap-7 pb-2">
                {u.lessons.map((l, i) => {
                  const st = lessonState(p, l.id);
                  const k = ALL_LESSONS.indexOf(l);
                  return (
                    <Node
                      key={l.id}
                      lesson={l}
                      state={st}
                      idx={i}
                      start={st === "current"}
                      plan={st === "current" && stop}
                      fresh={!!just && st === "current"}
                      liRef={st === "current" ? currentRef : undefined}
                      circleRef={(el) => {
                        stops.current[k] = el;
                      }}
                    />
                  );
                })}
              </ol>
              {u.n === 1 && free && !stop && !complete && (
                <p className="relative z-10 mt-5 rounded-[20px] border-2 border-mist bg-white p-4 text-center text-[14.5px] text-slate-ink" data-testid="course-free-note">
                  {t({
                    en: `These ${FREE_LESSONS} lessons are free. The next ${PAID_LESSONS} come with Premium, ${price} a month.`,
                    fr: `Ces ${FREE_LESSONS} leçons sont gratuites. Les ${PAID_LESSONS} suivantes sont incluses dans Premium, ${price} par mois.`,
                  })}{" "}
                  <Link href="/app/plans" className="font-bold text-navy underline underline-offset-4">
                    {t({ en: "See the plans", fr: "Voir les forfaits" })}
                  </Link>
                </p>
              )}
            </section>
          );
        })}

        <section className="relative z-10 flex flex-col items-center rounded-[28px] border-2 border-dashed border-mist bg-light/80 p-6 text-center">
          {checkpointOpen ? (
            <Link
              href={`/app/basics/${CHECKPOINT_ID}`}
              className="rounded-full"
              aria-label={t({ en: "Final checkpoint", fr: "Test final" })}
              data-testid="node-final"
            >
              <motion.span
                ref={(el) => {
                  stops.current[ALL_LESSONS.length] = el;
                }}
                whileHover={{
                  y: [0, -7, 0, -3, 0],
                  rotate: [0, -6, 5, -2, 0],
                  transition: { duration: 0.65 },
                }}
                whileTap={{ scale: 0.93 }}
                className="grid h-20 w-20 place-items-center rounded-full border-b-[6px] border-[#a87900] bg-gold text-navy shadow-[0_0_0_6px_#fff]"
              >
                <Trophy size={34} />
              </motion.span>
            </Link>
          ) : (
            <span
              ref={(el) => {
                stops.current[ALL_LESSONS.length] = el;
              }}
              className="grid h-20 w-20 place-items-center rounded-full border-b-[6px] border-[#b9c3d6] bg-mist text-slate-ink shadow-[0_0_0_6px_#fff]"
            >
              <Trophy size={34} />
            </span>
          )}
          <h2 className="mt-3 text-[1.15rem] font-bold text-navy">
            {t({ en: "Final checkpoint", fr: "Test final" })}
          </h2>
          <p className="mt-1 max-w-sm text-[14.5px] text-slate-ink">
            {p.checkpoint?.passed
              ? t({
                  en: `Passed with ${Math.round(p.checkpoint.score * 100)}%.`,
                  fr: `Réussi avec ${Math.round(p.checkpoint.score * 100)} %.`,
                })
              : t({
                  en: "20 questions from the whole course. Pass with 80% to finish French from zero.",
                  fr: "20 questions sur tout le cours. 80 % pour terminer le cours.",
                })}
          </p>
        </section>
      </div>

      <AnimatePresence>
        {just && (
          <DoneToast
            key={just.at}
            info={just}
            nextTitle={
              next
                ? (ALL_LESSONS.find((l) => l.id === next)?.title ?? null)
                : null
            }
            freeDone={stop && !!next}
            onClose={closeToast}
          />
        )}
      </AnimatePresence>

      <p className="pb-6 text-center text-[14.5px] text-slate-ink">
        {t({
          en: "Already know some French?",
          fr: "Vous connaissez déjà un peu le français ?",
        })}{" "}
        <Link
          href="/app/train"
          className="font-bold text-navy underline underline-offset-4"
        >
          {t({
            en: "Go straight to practice",
            fr: "Aller directement à la pratique",
          })}
        </Link>
      </p>
    </div>
  );
}
