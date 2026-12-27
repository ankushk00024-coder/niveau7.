"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Sprout } from "lucide-react";
import { ALL_LESSONS, CHECKPOINT_ID, LESSON_COUNT, lessonById } from "@/lib/course/content";
import { courseComplete, nextLessonId, type CourseProgress } from "@/lib/course/engine";
import { FREE_LESSONS, needsPlan } from "@/lib/course/access";
import { useBilling } from "@/lib/billing/useBilling";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";

/**
 * Home card for "French from zero". Big for beginners (course started, or level at A1 or below / unknown);
 * a slim link for everyone else; hidden once the course is complete.
 */
/** What both sizes of the card need, loaded once; null = still loading or the course is finished. */
export function useBasics() {
  const { billing } = useBilling();
  const [p, setP] = useState<CourseProgress | null>(null);
  const [level, setLevel] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    data.getCourseProgress().then(setP).catch(() => {});
    data.getLearnerLevel().then(setLevel).catch(() => setLevel(null));
  }, []);
  if (!p || level === undefined || courseComplete(p)) return null;
  const done = ALL_LESSONS.filter((l) => p.done[l.id]).length;
  const next = nextLessonId(p);
  const stop = !!billing && needsPlan(p, next ?? CHECKPOINT_ID, billing.has_access);
  const beginner = done > 0 || level == null || level <= 3;
  return { done, next, stop, beginner, href: next || stop ? `/app/basics/${next ?? CHECKPOINT_ID}` : "/app/basics" };
}
type Basics = ReturnType<typeof useBasics>;

/** Phones: a small tile beside the streak, same size. */
export function BasicsTile({ b }: { b: Basics }) {
  const { t } = useI18n();
  if (!b) return null;
  return (
    <Link href={b.beginner ? b.href : "/app/basics"} className="flex items-center gap-3 rounded-[22px] bg-[#1d6b47] p-2.5 text-white transition hover:bg-[#185a3b] max-[374px]:gap-2 lg:hidden" data-testid="basics-tile">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 max-[374px]:h-10 max-[374px]:w-10">
        <Sprout size={24} aria-hidden />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[15.5px] font-bold max-[374px]:text-[13.5px]">{t({ en: "Start from zero", fr: "Partir de zéro" })}</span>
        {b.done > 0 && <span className="mt-0.5 block text-[13px] text-white/90">{t({ en: `${b.done} of ${LESSON_COUNT}`, fr: `${b.done} sur ${LESSON_COUNT}` })}</span>}
      </span>
    </Link>
  );
}

export function BasicsCard({ b }: { b: Basics }) {
  const { t } = useI18n();
  if (!b) return null;
  const { done, next, stop, beginner } = b;

  if (!beginner)
    return (
      <Link href="/app/basics" className="flex items-center gap-3 rounded-[20px] bg-[#e6f3ec] px-4 py-3.5 text-[14.5px] font-semibold text-[#14532f] transition hover:bg-[#d8ecdf]" data-testid="basics-card">
        <Sprout size={18} className="text-[#1d6b47]" />
        <span className="flex-1">{t({ en: "New to French? Learn the basics from zero.", fr: "Nouveau en français ? Apprenez les bases depuis zéro." })}</span>
        <ArrowRight size={16} />
      </Link>
    );

  return (
    <section className="flex flex-col gap-4 rounded-[24px] bg-[#1d6b47] p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6" data-testid="basics-card">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
          <Sprout size={24} />
        </span>
        <div>
          <h2 className="text-[18px] font-bold">{t({ en: "Start from zero", fr: "Partir de zéro" })}</h2>
          <p className="mt-0.5 text-[14.5px] text-white/90">
            {stop
              ? t({ en: `${done} of ${LESSON_COUNT} lessons done. The first ${FREE_LESSONS} are free; the rest come with Premium.`, fr: `${done} leçons sur ${LESSON_COUNT}. Les ${FREE_LESSONS} premières sont gratuites ; la suite est incluse dans Premium.` })
              : done === 0
              ? t({ en: "Letters, numbers, first words and simple sentences. 3-minute lessons.", fr: "Lettres, nombres, premiers mots et phrases simples. Leçons de 3 minutes." })
              : t({ en: `${done} of ${LESSON_COUNT} lessons done. Next: ${lessonById(next ?? "")?.title ?? "final checkpoint"}.`, fr: `${done} leçons sur ${LESSON_COUNT}. Suivante : ${lessonById(next ?? "")?.title ?? "test final"}.` })}
          </p>
          <div className="mt-3 h-2 w-full max-w-xs overflow-hidden rounded-full bg-white/20" aria-hidden>
            <div className="h-full rounded-full bg-gold" style={{ width: `${(done / LESSON_COUNT) * 100}%` }} />
          </div>
        </div>
      </div>
      <Link href={b.href} className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-white px-6 text-[15.5px] font-bold text-[#1d6b47]">
        {stop ? t({ en: "Continue with Premium", fr: "Continuer avec Premium" }) : done === 0 ? t({ en: "Start lesson 1", fr: "Commencer la leçon 1" }) : t({ en: "Continue", fr: "Continuer" })}
      </Link>
    </section>
  );
}
