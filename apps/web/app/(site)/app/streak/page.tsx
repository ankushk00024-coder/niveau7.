"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, Snowflake, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { MILESTONES } from "@/lib/engage/duo-streak";
import type { StreakInfo } from "@/lib/types";
import { Flame, Freezes, StreakCalendar, WeekRow } from "@/components/streak/bits";
import { StreakReminders } from "@/components/streak/StreakReminders";
import { cn } from "@/lib/cn";

export default function StreakPage() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const [s, setS] = useState<StreakInfo | null>(null);
  useEffect(() => {
    data.getStreak().then(setS).catch(() => {});
  }, []);

  if (!s) return <div className="h-[520px] animate-pulse rounded-[28px] bg-white" />;
  const n = s.current;
  const days = (k: number) => t({ en: `${k} day${k === 1 ? "" : "s"}`, fr: `${k} jour${k > 1 ? "s" : ""}` });
  const headline = s.practiced_today
    ? t({ en: "You’re on fire. Today is done.", fr: "Bravo. Aujourd’hui, c’est fait." })
    : n > 0
      ? t({ en: "Do a lesson today to keep your streak.", fr: "Faites une leçon aujourd’hui pour garder votre série." })
      : s.lost > 0
        ? t({ en: `Your ${s.lost}-day streak ended. Start a new one today.`, fr: `Votre série de ${s.lost} jours s’est terminée. Recommencez aujourd’hui.` })
        : t({ en: "Start your streak today.", fr: "Commencez votre série aujourd’hui." });
  const nextM = s.next_milestone;
  const prevM = [...MILESTONES].reverse().find((m) => m <= n) ?? 0;
  const toNext = nextM ? (n - prevM) / (nextM - prevM) : 1;

  return (
    <div className="space-y-5">
      <Link href="/app" className="hidden items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy lg:inline-flex">
        <ArrowLeft size={15} /> {t({ en: "Home", fr: "Accueil" })}
      </Link>

      <section className={cn("rounded-[30px] p-6 text-white sm:p-9", s.practiced_today ? "bg-maple" : "bg-ink-900")} data-testid="streak-hero">
        <div className="flex items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-[4.5rem] font-bold leading-none tracking-[-0.04em] sm:text-[5.5rem]" data-testid="streak-count">
                {n}
              </span>
              <span className="text-[1.25rem] font-bold">{t({ en: "day streak", fr: n > 1 ? "jours de série" : "jour de série" })}</span>
            </div>
            <p className="mt-2 max-w-md text-[16px] font-semibold text-white/90">{headline}</p>
          </div>
          <motion.div className="shrink-0" animate={reduce || !s.practiced_today ? undefined : { scale: [1, 1.06, 1] }} transition={{ duration: 2.2, repeat: Infinity }}>
            <Flame size={84} lit={s.practiced_today} />
          </motion.div>
        </div>
        <div className="mt-7 rounded-2xl bg-white/10 p-4">
          <WeekRow s={s} dark />
        </div>
        {!s.practiced_today && (
          <Link href="/app/basics" className="mt-5 inline-flex h-12 items-center rounded-full bg-white px-6 text-[15.5px] font-bold text-navy">
            {t({ en: "Do a 3-minute lesson", fr: "Faire une leçon de 3 minutes" })}
          </Link>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy">
                <Snowflake size={18} className="text-[#1f6fd1]" /> {t({ en: "Streak freezes", fr: "Protections de série" })}
              </h2>
              <p className="mt-1 text-[14px] text-slate-ink">
                {t({ en: "A freeze protects your streak on a day you miss. It’s used automatically. You earn one every 7 days in a row (you can hold 2).", fr: "Une protection garde votre série un jour où vous ne pratiquez pas. Elle s’utilise toute seule. Vous en gagnez une tous les 7 jours d’affilée (2 au maximum)." })}
              </p>
            </div>
            <Freezes n={s.freezes} />
          </div>
        </section>

        <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-[17px] font-bold text-navy">
            <Trophy size={18} className="text-gold" /> {nextM ? t({ en: `Next goal: ${days(nextM)}`, fr: `Prochain objectif : ${days(nextM)}` }) : t({ en: "Every milestone reached", fr: "Tous les paliers atteints" })}
          </h2>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={prevM} aria-valuemax={nextM ?? n} aria-valuenow={n} aria-label={t({ en: "Progress to the next goal", fr: "Progression vers le prochain objectif" })}>
            <motion.div className="h-full rounded-full bg-gold" initial={reduce ? false : { width: 0 }} animate={{ width: `${Math.max(4, toNext * 100)}%` }} transition={{ duration: 1 }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {MILESTONES.slice(0, 8).map((m) => (
              <span key={m} className={cn("rounded-full px-3 py-1 text-[13px] font-bold", s.longest >= m ? "bg-gold text-navy" : "bg-light text-slate-ink")}>
                {m}
              </span>
            ))}
          </div>
          <p className="mt-3 text-[13.5px] text-slate-ink">{t({ en: `Longest streak: ${days(s.longest)}`, fr: `Plus longue série : ${days(s.longest)}` })}</p>
        </section>
      </div>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
        <h2 className="mb-4 text-[17px] font-bold text-navy">{t({ en: "Your calendar", fr: "Votre calendrier" })}</h2>
        <StreakCalendar s={s} />
      </section>

      <StreakReminders />

      <section className="rounded-[24px] bg-light p-5 text-[14px] text-slate-ink sm:p-6">
        <h2 className="mb-2 text-[15px] font-bold text-navy">{t({ en: "How your streak works", fr: "Comment fonctionne votre série" })}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t({ en: "Finish any lesson or practice on a day and that day counts, in your own time zone.", fr: "Terminez une leçon ou une pratique dans la journée et elle compte, dans votre fuseau horaire." })}</li>
          <li>{t({ en: "Skip a day with no freeze left and your streak starts again from zero.", fr: "Sautez un jour sans protection et votre série repart de zéro." })}</li>
          <li>{t({ en: "Your longest streak is always kept.", fr: "Votre plus longue série est toujours conservée." })}</li>
        </ul>
      </section>
    </div>
  );
}
