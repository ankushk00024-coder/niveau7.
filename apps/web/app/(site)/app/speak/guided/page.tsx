"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Lock, Play } from "lucide-react";
import { DECK_BG } from "@/components/vocab/deck-style";
import { cn } from "@/lib/cn";
import { data } from "@/lib/data";
import { currentLesson, GUIDED_LESSONS, isOpen, type GuidedLesson, type GuidedLevel } from "@/lib/guided/lessons";
import { loadStep } from "@/lib/guided/place";
import { useI18n, type Bi } from "@/lib/i18n";

const LEVELS: { id: GuidedLevel; title: Bi }[] = [
  { id: "A1", title: { en: "First conversations (A1)", fr: "Premières conversations (A1)" } },
  { id: "A2", title: { en: "Everyday life (A2)", fr: "La vie de tous les jours (A2)" } },
  { id: "B1", title: { en: "Life in Canada (B1)", fr: "La vie au Canada (B1)" } },
];

/** The lesson list. Lessons open one by one; locked ones are shown so learners see what is coming, but they are not links. */
export default function GuidedPicker() {
  const { t } = useI18n();
  const [done, setDone] = useState<string[] | null>(null);
  useEffect(() => {
    data.getGuidedDone().then(setDone).catch(() => setDone([]));
  }, []);
  if (!done) return <div className="h-[600px] animate-pulse rounded-[28px] bg-white" />;
  const now = currentLesson(done);
  const finished = GUIDED_LESSONS.filter((l) => done.includes(l.id)).length;
  const place = now ? loadStep(now.id) : 0;
  return (
    <div className="space-y-8" data-testid="guided-home">
      <header>
        <Link href="/app/speak" className="inline-flex min-h-10 items-center gap-1.5 text-[14px] text-slate-ink hover:text-navy">
          <ArrowLeft size={15} aria-hidden /> {t({ en: "Speaking", fr: "Oral" })}
        </Link>
        <h1 className="mt-1 text-[clamp(1.8rem,5vw,2.4rem)] font-bold leading-tight tracking-[-0.02em] text-navy">{t({ en: "Guided Speaking", fr: "Oral guidé" })}</h1>
        <p className="mt-1 text-[16px] text-slate-ink">{t({ en: "Real situations, one sentence at a time. Each lesson you finish opens the next.", fr: "Des situations réelles, une phrase à la fois. Chaque leçon terminée ouvre la suivante." })}</p>
        <div className="mt-4 flex items-center gap-3">
          <div className="h-3 max-w-md flex-1 overflow-hidden rounded-full bg-[#d3dcea]" role="progressbar" aria-valuemin={0} aria-valuemax={GUIDED_LESSONS.length} aria-valuenow={finished} aria-label={t({ en: "Lessons finished", fr: "Leçons terminées" })}>
            <div className="h-full rounded-full bg-mint" style={{ width: `${(finished / GUIDED_LESSONS.length) * 100}%` }} />
          </div>
          <span className="text-[14.5px] font-bold tabular-nums text-navy" data-testid="guided-count">{t({ en: `${finished} of ${GUIDED_LESSONS.length} lessons`, fr: `${finished} leçon${finished > 1 ? "s" : ""} sur ${GUIDED_LESSONS.length}` })}</span>
        </div>
      </header>

      {now && (
        <Link href={`/app/speak/guided/${now.id}`} className={cn("flex items-center gap-4 rounded-[28px] p-5 text-white transition hover:brightness-95 sm:gap-6 sm:p-7", DECK_BG[now.color])} data-testid="guided-now">
          <span className="text-[44px] leading-none sm:text-[64px]" aria-hidden>{now.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-semibold text-white/90">{place ? t({ en: `Lesson ${now.order}, ${place} of ${now.steps.length} sentences done`, fr: `Leçon ${now.order}, ${place} phrases sur ${now.steps.length}` }) : t({ en: `Lesson ${now.order}`, fr: `Leçon ${now.order}` })}</span>
            <span className="block text-[clamp(1.4rem,5vw,2rem)] font-bold leading-tight">{t(now.title)}</span>
            <span className="mt-1 block text-[15.5px] leading-snug text-white/90">{t(now.line)}</span>
          </span>
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-navy" aria-hidden>
            <Play size={24} className="ml-0.5 fill-current" />
          </span>
          <span className="sr-only">{place ? t({ en: "Continue", fr: "Continuer" }) : t({ en: "Start", fr: "Commencer" })}</span>
        </Link>
      )}

      {LEVELS.map((lv) => (
        <section key={lv.id} aria-labelledby={`lv-${lv.id}`}>
          <h2 id={`lv-${lv.id}`} className="mb-3 text-[1.2rem] font-bold text-navy">{t(lv.title)}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {GUIDED_LESSONS.filter((l) => l.level === lv.id).map((l) => (
              <li key={l.id}>
                <Tile l={l} done={done.includes(l.id)} open={isOpen(l.id, done)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Tile({ l, done, open }: { l: GuidedLesson; done: boolean; open: boolean }) {
  const { t } = useI18n();
  const box = "flex h-full flex-col overflow-hidden rounded-[24px] border-2 text-left";
  const body = (
    <>
      <span className={cn("relative flex h-24 items-center justify-center text-[42px] leading-none", open ? DECK_BG[l.color] : "bg-[#dfe6f1]")} aria-hidden>
        <span className={open ? "" : "opacity-45 grayscale"}>{l.emoji}</span>
        {done && (
          <span className="absolute right-2.5 top-2.5 grid h-7 w-7 place-items-center rounded-full bg-mint text-white">
            <Check size={17} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="flex flex-1 flex-col p-3.5">
        <span className={cn("text-[15.5px] font-bold leading-tight", open ? "text-navy" : "text-slate-ink")}>
          {l.order}. {t(l.title)}
        </span>
        <span className="mt-auto flex items-center gap-1.5 pt-2.5 text-[13.5px] font-semibold text-slate-ink">
          {done ? t({ en: "Done. Practise again", fr: "Terminée. Refaire" }) : open ? <span className="text-maple">{t({ en: "Start", fr: "Commencer" })}</span> : <><Lock size={14} aria-hidden /> {t({ en: `After lesson ${l.order - 1}`, fr: `Après la leçon ${l.order - 1}` })}</>}
        </span>
      </span>
    </>
  );
  return open ? (
    <Link href={`/app/speak/guided/${l.id}`} className={cn(box, "border-b-[5px] border-mist bg-white transition hover:border-[#c3cfe2] active:translate-y-[2px]")} data-testid={`lesson-${l.id}`}>
      {body}
    </Link>
  ) : (
    <div className={cn(box, "border-mist bg-white/60")} data-testid={`lesson-${l.id}`} data-locked>
      {body}
    </div>
  );
}
