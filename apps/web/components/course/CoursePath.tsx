"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BookOpen, Box, CaseSensitive, Check, Clock, Footprints, Hash, House, Leaf, LifeBuoy, Lock, MessageCircle, Star, Sun, Trophy, User, Utensils } from "lucide-react";
import { ALL_LESSONS, CHECKPOINT_ID, COURSE_TITLE, LESSON_COUNT, UNITS, type Lesson, type Unit } from "@/lib/course/content";
import { courseComplete, lessonState, nextLessonId, unitProgress, type CourseProgress } from "@/lib/course/engine";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { StreakInfo } from "@/lib/types";
import { Flame } from "@/components/streak/bits";
import { cn } from "@/lib/cn";

const ICON = { chat: MessageCircle, abc: CaseSensitive, hash: Hash, user: User, cube: Box, star: Star, home: House, food: Utensils, clock: Clock, sun: Sun, run: Footprints, help: LifeBuoy, maple: Leaf };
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

function Node({ lesson, state, idx, start, liRef }: { lesson: Lesson; state: "done" | "current" | "locked"; idx: number; start: boolean; liRef?: React.Ref<HTMLLIElement> }) {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const Icon = ICON[lesson.icon] ?? Star;
  const x = OFFSETS[idx % OFFSETS.length];
  const body = (
    <span
      className={cn(
        "relative grid h-[72px] w-[72px] place-items-center rounded-full border-b-[6px] transition active:translate-y-1 active:border-b-2",
        state === "done" && "border-[#a87900] bg-gold text-navy",
        state === "current" && "border-[#7a0a10] bg-maple-400 text-white",
        state === "locked" && "border-[#b9c3d6] bg-mist text-slate-ink",
      )}
    >
      {state === "done" ? <Check size={32} strokeWidth={3} /> : state === "locked" ? <Lock size={26} /> : <Icon size={30} />}
    </span>
  );
  return (
    <li ref={liRef} className="relative flex scroll-mt-40 flex-col items-center" style={{ transform: `translateX(${x}px)` }}>
      {start && (
        <motion.span
          animate={reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
          className="mb-2 rounded-xl border-2 border-mist bg-white px-3 py-1.5 text-[14px] font-bold uppercase text-maple"
        >
          {t({ en: "Start", fr: "Commencer" })}
        </motion.span>
      )}
      {state === "locked" ? (
        <span role="img" aria-label={`${lesson.title} · ${t({ en: "locked", fr: "verrouillée" })}`} title={t({ en: "Finish the lesson before this one", fr: "Terminez la leçon précédente" })}>
          {body}
        </span>
      ) : (
        <Link href={`/app/basics/${lesson.id}`} aria-label={`${lesson.title}${state === "done" ? ` · ${t({ en: "done, practise again", fr: "terminée, refaire" })}` : ""}`} data-testid={`node-${lesson.id}`}>
          {body}
        </Link>
      )}
      <span className={cn("mt-2 max-w-[150px] text-center text-[13.5px] font-bold leading-tight", state === "locked" ? "text-slate-ink" : "text-navy")}>{lesson.title}</span>
    </li>
  );
}

export function CoursePath() {
  const { t } = useI18n();
  const [p, setP] = useState<CourseProgress | null>(null);
  const [s, setS] = useState<StreakInfo | null>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    data.getCourseProgress().then(setP).catch(() => setP({ done: {}, checkpoint: null }));
    data.getStreak().then(setS).catch(() => {});
  }, []);
  useEffect(() => {
    if (p && Object.keys(p.done).length) currentRef.current?.scrollIntoView({ block: "center" });
  }, [p]);

  if (!p) return <div className="h-[600px] animate-pulse rounded-[28px] bg-white" />;
  const next = nextLessonId(p);
  const done = ALL_LESSONS.filter((l) => p.done[l.id]).length;
  const xp = Object.values(p.done).reduce((a, d) => a + d.xp, 0);
  const complete = courseComplete(p);
  const checkpointOpen = !next;

  return (
    <div className="mx-auto max-w-2xl space-y-6" data-testid="course-path">
      <header className="rounded-[28px] bg-white p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[1.75rem] font-bold tracking-[-0.02em] text-navy">{t(COURSE_TITLE)}</h1>
            <p className="mt-1 text-[15px] text-slate-ink">
              {t({ en: "Letters, numbers, first words and simple sentences — the basics you need before exam practice.", fr: "Lettres, nombres, premiers mots et phrases simples : les bases avant la préparation à l’examen." })}
            </p>
          </div>
          {s && (
            <Link href="/app/streak" className="flex shrink-0 items-center gap-1 rounded-2xl border-2 border-mist px-3 py-2" aria-label={t({ en: `${s.current}-day streak`, fr: `Série de ${s.current} jours` })}>
              <Flame size={22} lit={s.practiced_today} />
              <span className={cn("text-[18px] font-bold", s.practiced_today ? "text-maple" : "text-slate-ink")}>{s.current}</span>
            </Link>
          )}
        </div>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={LESSON_COUNT} aria-valuenow={done} aria-label={t({ en: "Lessons done", fr: "Leçons terminées" })}>
            <div className="h-full rounded-full bg-gold" style={{ width: `${(done / LESSON_COUNT) * 100}%` }} />
          </div>
          <span className="text-[13.5px] font-bold text-navy">
            {done}/{LESSON_COUNT}
          </span>
          <span className="rounded-full bg-gold/25 px-2.5 py-1 text-[13px] font-bold text-navy">{xp} XP</span>
        </div>
        {complete && (
          <p className="mt-4 rounded-2xl bg-[#D7FFB8] p-3 text-[14.5px] font-semibold text-[#245c06]">
            {t({ en: "Course complete. You’re ready for listening, reading and writing practice.", fr: "Cours terminé. Vous êtes prêt·e pour l’écoute, la lecture et l’écrit." })}{" "}
            <Link href="/app/train" className="underline underline-offset-4">
              {t({ en: "Go to practice", fr: "Aller à la pratique" })}
            </Link>
          </p>
        )}
      </header>

      {UNITS.map((u) => {
        const up = unitProgress(p, u.n);
        return (
          <section key={u.n} aria-labelledby={`unit-${u.n}`}>
            <div className={cn("flex items-center justify-between gap-3 rounded-[22px] p-4 text-white sm:p-5", UNIT_BG[u.color])}>
              <div>
                <div className="text-[13px] font-bold text-white">
                  {t({ en: `Unit ${u.n}`, fr: `Unité ${u.n}` })} · {up.done}/{up.total}
                </div>
                <h2 id={`unit-${u.n}`} className="text-[1.2rem] font-bold leading-tight">
                  {u.title}
                </h2>
                <p className="mt-0.5 text-[14px] text-white/90">{u.goal}</p>
              </div>
              <Link href={`/app/basics/guide/${u.n}`} className="flex shrink-0 items-center gap-2 rounded-2xl border-2 border-white/40 px-3 py-2.5 text-[14px] font-bold" aria-label={t({ en: `Guidebook for unit ${u.n}`, fr: `Guide de l’unité ${u.n}` })}>
                <BookOpen size={18} /> <span className="hidden sm:inline">{t({ en: "Guidebook", fr: "Guide" })}</span>
              </Link>
            </div>
            <ol className="mt-7 flex flex-col items-center gap-7 pb-2">
              {u.lessons.map((l, i) => {
                const st = lessonState(p, l.id);
                return <Node key={l.id} lesson={l} state={st} idx={i} start={st === "current"} liRef={st === "current" ? currentRef : undefined} />;
              })}
            </ol>
          </section>
        );
      })}

      <section className="flex flex-col items-center rounded-[28px] border-2 border-dashed border-mist p-6 text-center">
        {checkpointOpen ? (
          <Link href={`/app/basics/${CHECKPOINT_ID}`} className="grid h-20 w-20 place-items-center rounded-full border-b-[6px] border-[#a87900] bg-gold text-navy" aria-label={t({ en: "Final checkpoint", fr: "Test final" })} data-testid="node-final">
            <Trophy size={34} />
          </Link>
        ) : (
          <span className="grid h-20 w-20 place-items-center rounded-full border-b-[6px] border-[#b9c3d6] bg-mist text-slate-ink">
            <Trophy size={34} />
          </span>
        )}
        <h2 className="mt-3 text-[1.15rem] font-bold text-navy">{t({ en: "Final checkpoint", fr: "Test final" })}</h2>
        <p className="mt-1 max-w-sm text-[14.5px] text-slate-ink">
          {p.checkpoint?.passed
            ? t({ en: `Passed with ${Math.round(p.checkpoint.score * 100)}%.`, fr: `Réussi avec ${Math.round(p.checkpoint.score * 100)} %.` })
            : t({ en: "20 questions from the whole course. Pass with 80% to finish French from zero.", fr: "20 questions sur tout le cours. 80 % pour terminer le cours." })}
        </p>
      </section>

      <p className="pb-6 text-center text-[14.5px] text-slate-ink">
        {t({ en: "Already know some French?", fr: "Vous connaissez déjà un peu le français ?" })}{" "}
        <Link href="/app/train" className="font-bold text-navy underline underline-offset-4">
          {t({ en: "Go straight to practice", fr: "Aller directement à la pratique" })}
        </Link>
      </p>
    </div>
  );
}
