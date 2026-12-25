"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Lock } from "lucide-react";
import { JUST_DONE_KEY } from "@/lib/course/road";
import { ALL_LESSONS, CHECKPOINT_ID, lessonById } from "@/lib/course/content";
import { buildCheckpoint, buildLesson, lessonState, type CourseProgress } from "@/lib/course/engine";
import { LAST_FREE_LESSON, needsPlan } from "@/lib/course/access";
import { useBilling } from "@/lib/billing/useBilling";
import { LimitScreen } from "@/components/billing/FeatureGate";
import { LessonPlayer } from "@/components/course/LessonPlayer";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";

const nextAfter = (id: string) => ALL_LESSONS[ALL_LESSONS.findIndex((l) => l.id === id) + 1].id;
/** The lesson was really finished (not left half-way). */
function justFinished(id: string) {
  try {
    return (JSON.parse(sessionStorage.getItem(JUST_DONE_KEY) ?? "null") as { id?: string } | null)?.id === id;
  } catch {
    return false;
  }
}

export default function LessonPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { billing, error } = useBilling();
  const id = String(useParams<{ lesson: string }>().lesson ?? "");
  const lesson = lessonById(id);
  const isCheckpoint = id === CHECKPOINT_ID;
  const [p, setP] = useState<CourseProgress | null>(null);
  // a new order of questions each time a lesson is repeated
  const [seed] = useState(() => Math.floor(Math.random() * 1e9));
  useEffect(() => {
    data.getCourseProgress().then(setP).catch(() => setP({ done: {}, checkpoint: null }));
  }, []);
  const exercises = useMemo(() => (isCheckpoint ? buildCheckpoint(seed) : lesson ? buildLesson(lesson, seed) : []), [isCheckpoint, lesson, seed]);

  const shell = (children: React.ReactNode) => <div className="fixed inset-0 z-[60] overflow-y-auto bg-white px-4 pt-[max(env(safe-area-inset-top),16px)] sm:px-6">{children}</div>;

  if (!lesson && !isCheckpoint)
    return shell(
      <div className="mx-auto mt-24 max-w-sm text-center">
        <h1 className="text-[1.4rem] font-bold text-navy">{t({ en: "Lesson not found", fr: "Leçon introuvable" })}</h1>
        <Link href="/app/basics" className="mt-4 inline-block font-bold text-navy underline">
          {t({ en: "Back to the course", fr: "Retour au cours" })}
        </Link>
      </div>,
    );
  if (!p) return shell(<div className="mx-auto mt-24 h-64 max-w-2xl animate-pulse rounded-[28px] bg-light" />);
  const locked = isCheckpoint ? false : lessonState(p, id) === "locked";
  if (locked)
    return shell(
      <div className="mx-auto mt-24 max-w-sm text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-mist text-slate-ink">
          <Lock size={28} />
        </span>
        <h1 className="mt-4 text-[1.4rem] font-bold text-navy">{t({ en: "This lesson is still locked", fr: "Cette leçon est encore verrouillée" })}</h1>
        <p className="mt-2 text-[15px] text-slate-ink">{t({ en: "Lessons open one after the other. Finish the one before it first.", fr: "Les leçons s’ouvrent l’une après l’autre. Terminez d’abord la précédente." })}</p>
        <Link href="/app/basics" className="mt-5 inline-flex h-12 items-center rounded-full bg-navy px-6 font-bold text-white">
          {t({ en: "Back to the course", fr: "Retour au cours" })}
        </Link>
      </div>,
    );

  const back = (
    <Link href="/app/basics" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-navy">
      <ArrowLeft size={18} /> {t({ en: "Back to the course", fr: "Retour au cours" })}
    </Link>
  );
  // the free lessons never wait for the plan check; the others open with a plan (or if already finished)
  if (needsPlan(p, id, !!billing?.has_access)) {
    if (!billing && !error) return shell(<div className="mx-auto mt-24 h-64 max-w-2xl animate-pulse rounded-[28px] bg-light" aria-busy="true" />);
    return shell(
      <div className="mx-auto max-w-4xl pb-10">
        {back}
        <LimitScreen kind={billing ? "course" : "error"} />
      </div>,
    );
  }
  // right after the last free lesson, the next stop is the plan page (once; the lesson can still be repeated)
  const exit = () => router.push(id === LAST_FREE_LESSON && !p.done[id] && billing && !billing.has_access && justFinished(id) ? `/app/basics/${nextAfter(id)}` : "/app/basics");

  return shell(<LessonPlayer id={id} title={isCheckpoint ? t({ en: "Final checkpoint", fr: "Test final" }) : lesson!.title} exercises={exercises} checkpoint={isCheckpoint} resume={!isCheckpoint} onExit={exit} />);
}
