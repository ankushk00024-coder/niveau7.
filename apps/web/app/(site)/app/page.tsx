"use client";
import { firstName } from "@/lib/names";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BedDouble, Dna, Flame, Play, Radar, Target } from "lucide-react";
import { SevenMeter, type Levels } from "@/components/ui/SevenMeter";
import { ReadinessCard, BAND_COPY } from "@/components/readiness/ReadinessCard";
import { GoalCta, GoalSummary } from "@/components/app/GoalSummary";
import { MissionCard } from "@/components/plan/MissionCard";
import { DrawDayBanner } from "@/components/engage/DrawDayBanner";
import { WeeklyReset } from "@/components/engage/WeeklyReset";
import { useAuth } from "@/lib/auth";
import { useActiveGoal } from "@/lib/useGoal";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import { nextActivity } from "@/lib/plan/orchestrator";
import { SKILL_LABEL } from "@/lib/goals";
import { WeekRow } from "@/components/streak/bits";
import { BasicsCard, BasicsTile, useBasics } from "@/components/course/BasicsCard";
import { TeachersCard } from "@/components/instructors/TeachersCard";
import { InstallCard, InstallCoach } from "@/components/install/InstallGuide";
import { ThankYouOffer } from "@/components/billing/ThankYouOffer";
import { ReviewCard } from "@/components/review/ReviewCard";
import type { GenomeEntry, LevelEstimate, Plan, ReadinessInfo, StreakInfo } from "@/lib/types";
import { cn } from "@/lib/cn";
import { progressToTarget, startingLevel, weakestOf } from "@/lib/core/progress";
import { ACTIVE_TIME_EVENT } from "@/lib/engage/useActiveTime";

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } };
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } } };

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function HomePage() {
  const { t, locale } = useI18n();
  const { profile } = useAuth();
  const basics = useBasics();
  const { goal, setGoal } = useActiveGoal();
  const [estimates, setEstimates] = useState<LevelEstimate[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  const [genome, setGenome] = useState<GenomeEntry[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<ReadinessInfo | null>(null);
  const [week, setWeek] = useState<{ minutes: number; goal_minutes: number } | null>(null);
  const [start, setStart] = useState<number | null>(null);

  // "This week" follows the time spent in the app, live
  useEffect(() => {
    const on = () => data.getWeekProgress().then(setWeek);
    window.addEventListener(ACTIVE_TIME_EVENT, on);
    return () => window.removeEventListener(ACTIVE_TIME_EVENT, on);
  }, []);

  useEffect(() => {
    (async () => {
      const est = await data.getLevelEstimates();
      setEstimates(est);
      const [p, s, g, a, r, w, h] = await Promise.all([data.getPlan(), data.getStreak(), data.getGenome(), data.getActiveMission(), data.getReadiness(), data.getWeekProgress(), data.getLevelHistory()]);
      setStart(startingLevel(h));
      setReadiness(r);
      setWeek(w);
      setPlan(p);
      setStreak(s);
      setGenome(g);
      setActive(a);
    })();
  }, []);

  // one overall stage for the dashboard: mean of measured skills, else the level check / self-estimate
  const currentLevel = estimates?.length ? estimates.reduce((a, e) => a + e.nclc_mean, 0) / estimates.length : (goal?.french_estimate ?? null);
  const levels: Partial<Levels> = Object.fromEntries((estimates ?? []).map((e) => [e.skill, { mean: e.nclc_mean, sd: e.nclc_sd }]));
  const measured = estimates?.length ?? 0;
  const goalTarget = goal ? Math.min(goal.target_nclc.listening, goal.target_nclc.reading, goal.target_nclc.writing, goal.target_nclc.speaking) : 7;
  const nextRadar = estimates && measured < 4 ? "/app/diagnostic" : null;
  const today = plan?.days.find((d) => d.date === localToday());
  const due = genome.filter((g) => g.due).length;
  // computed from today's scores (never a stale plan): named only when one skill is clearly behind
  const weakest = estimates && goal ? weakestOf(Object.fromEntries(estimates.map((e) => [e.skill, { mean: e.nclc_mean }])), goal.target_nclc) : null;
  const weakEst = weakest ? estimates?.find((e) => e.skill === weakest) : null;
  const target = weakest ? (goal?.target_nclc?.[weakest] ?? 7) : 7;
  const next = useMemo(
    () => (today ? nextActivity({ today: today.missions, activeMissionId: active, genomeDue: due, weakest, gapToTarget: weakEst ? Math.max(0, target - weakEst.nclc_mean) : null }) : null),
    [today, active, due, weakest, weakEst, target],
  );
  const doneMin = today?.missions.filter((m) => m.status === "done").reduce((a, m) => a + (m.effort_minutes ?? m.est_minutes), 0) ?? 0;
  const planMin = today?.missions.reduce((a, m) => a + m.est_minutes, 0) ?? 0;

  const hour = new Date().getHours();
  const greet = hour < 12 ? t({ en: "Good morning", fr: "Bonjour" }) : hour < 18 ? t({ en: "Good afternoon", fr: "Bon après-midi" }) : t({ en: "Good evening", fr: "Bonsoir" });
  const first = firstName(profile?.display_name);
  const dateLabel = new Date().toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { weekday: "long", month: "long", day: "numeric" });

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="space-y-5">
      <ThankYouOffer closable />
      <ReviewCard />
      <motion.div variants={item} className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[13px] capitalize text-slate-ink">{dateLabel}</div>
          <h1 className="mt-1 text-[2rem] font-semibold tracking-[-0.03em] text-navy sm:text-[2.4rem]">
            {first ? <>{greet}, <span>{first}</span>.</> : <>{greet}.</>}
          </h1>
        </div>
        {/* phones: streak and French from zero side by side, same size; laptops: the streak beside the greeting */}
        <div className="grid w-full grid-cols-2 gap-3 empty:hidden lg:block lg:w-auto">
          {streak && (
            <Link
              href="/app/streak"
              data-testid="streak-big"
              className="only:col-span-2 flex items-center gap-3 rounded-[22px] border border-navy/[0.08] bg-white p-2.5 max-[374px]:gap-2 lg:pr-5 transition hover:border-navy/25"
            >
              <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl max-[374px]:h-10 max-[374px]:w-10", streak.current ? "bg-maple-400 text-white" : "bg-light text-slate-ink")}>
                <Flame size={24} className={streak.current ? "fill-white/30" : ""} />
              </span>
              <span className="leading-none">
                <span className="font-display block text-[2rem] text-ink">{streak.current}</span>
                <span className="mt-1 block text-[13px] text-slate-ink">{t({ en: streak.current === 1 ? "day streak" : "day streak", fr: "jours de suite" })}</span>
              </span>
            </Link>
          )}
          <BasicsTile b={basics} />
        </div>
      </motion.div>

      <motion.div variants={item} className="hidden lg:block lg:empty:hidden">
        <BasicsCard b={basics} />
      </motion.div>

      <motion.div variants={item} className="empty:hidden">
        <TeachersCard />
      </motion.div>

      {goal === null && (
        <motion.div variants={item}>
          <GoalCta />
        </motion.div>
      )}
      {goal && (
        <motion.div variants={item}>
          <GoalSummary goal={goal} week={week} level={currentLevel} progress={progressToTarget(start ?? currentLevel, currentLevel, goalTarget)} />
        </motion.div>
      )}

      <motion.div variants={item}>
        <InstallCard />
      </motion.div>
      <InstallCoach />

      <DrawDayBanner />
      <WeeklyReset />

      {/* hero: meter + continue */}
      <motion.section variants={item} className="relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-5 text-white sm:p-7">
        <div className="relative grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-[22px] bg-white/[0.04] p-5 ring-1 ring-white/10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-semibold text-white/60">
                <Radar size={13} className="text-aqua" /> {t({ en: "Your level", fr: "Votre niveau" })}
              </span>
              {weakest && weakEst ? (
                <span className="rounded-full bg-maple/20 px-3 py-1 text-[12px] font-medium text-maple-300">
                  {t({ en: "Weakest", fr: "Plus faible" })}: {t(SKILL_LABEL[weakest])} · {weakEst.nclc_mean.toFixed(1)}
                </span>
              ) : (
                <span className="text-[12.5px] text-white/70" data-testid="weakest-none">
                  {measured === 4
                    ? t({ en: "Your four skills are level for now", fr: "Vos quatre compétences sont au même niveau pour l’instant" })
                    : t({ en: "Practice shows your weakest skill", fr: "La pratique révèle votre point faible" })}
                </span>
              )}
            </div>
            <SevenMeter levels={estimates ? levels : null} dark animateKey={estimates?.length ?? 0} />
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {nextRadar && (
                <Link href={nextRadar} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-white/20">
                  <Radar size={13} /> {measured === 0 ? t({ en: "Start the level test", fr: "Faire le test de niveau" }) : t({ en: `Finish the level test · ${4 - measured} left`, fr: `Terminer le test · encore ${4 - measured}` })}
                </Link>
              )}
              {readiness?.value != null && readiness.band && (
                <Link href="/app/plan" className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold", BAND_COPY[readiness.band].cls)}>
                  <Target size={12} /> {t({ en: "Readiness", fr: "Préparation" })} {Math.round(readiness.value * 100)}% · {t(BAND_COPY[readiness.band])}
                </Link>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-[22px] bg-white/[0.12] p-5 ring-1 ring-white/15">
            {today?.rest && !today.missions.length ? (
              <div>
                <BedDouble className="text-aqua" size={26} />
                <h2 className="mt-3 text-[1.5rem] font-semibold leading-tight">{t({ en: "Rest day.", fr: "Jour de repos." })}</h2>
                <p className="mt-1.5 text-[14px] text-white/65">{t({ en: "Your streak is safe. Practise if you feel like it.", fr: "Votre série est protégée. Pratiquez si vous voulez." })}</p>
              </div>
            ) : (
              <div>
                <div className="text-[11px] font-semibold text-white/75">{t({ en: "Up next", fr: "À suivre" })}</div>
                <h2 className="mt-2 text-[1.6rem] font-semibold leading-tight tracking-[-0.02em]">{next ? t(next.label) : "…"}</h2>
                <p className="mt-1.5 text-[14.5px] leading-relaxed text-white/70">{next ? t(next.framing) : ""}</p>
              </div>
            )}
            {next && (
              <Link
                href={next.href}
                onClick={() => next.mission && data.setActiveMission(next.mission.id)}
                className="ring-conic group flex h-14 items-center justify-center gap-2 rounded-2xl bg-white text-[16px] font-semibold text-ink-900 shadow-[0_16px_40px_-14px_rgba(255,255,255,0.5)] transition hover:scale-[1.02]"
              >
                <Play size={17} className="fill-ink-900" /> {t({ en: "Continue", fr: "Continuer" })}
                <span className="font-mono text-[13px] font-normal text-ink-900/55">· {next.minutes}′</span>
              </Link>
            )}
          </div>
        </div>
      </motion.section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <motion.section variants={item} className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-navy">{t({ en: "Today’s missions", fr: "Missions du jour" })}</h3>
            {planMin > 0 && (
              <span className="font-mono text-[12.5px] text-slate-ink">
                {doneMin}/{planMin} min
              </span>
            )}
          </div>
          {planMin > 0 && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-navy/[0.06]">
              <motion.div className="h-full rounded-full bg-teal" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (doneMin / planMin) * 100)}%` }} transition={{ duration: 1 }} />
            </div>
          )}
          <div className="mt-4 space-y-2.5">
            {!plan && Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[68px] animate-pulse rounded-2xl bg-light" />)}
            {today?.missions.map((m, i) => (
              <MissionCard key={m.id} m={m} weakest={weakest} i={i} />
            ))}
            {today && !today.missions.length && (
              <div className="rounded-2xl border border-dashed border-navy/15 px-4 py-6 text-center text-[13.5px] text-slate-ink">
                {today.rest ? t({ en: "Nothing scheduled — it’s a rest day.", fr: "Rien de prévu — c’est un jour de repos." }) : t({ en: "Nothing scheduled today.", fr: "Rien de prévu aujourd’hui." })}
              </div>
            )}
          </div>
          {plan && (
            <p className="mt-4 text-[12.5px] leading-relaxed text-slate-ink">
              {t({ en: plan.rationale_en, fr: plan.rationale_fr })}{" "}
              <Link href="/app/plan" className="font-medium text-teal hover:underline">
                {t({ en: "See the plan", fr: "Voir le plan" })}
              </Link>
            </p>
          )}
        </motion.section>

        <div className="space-y-5">
          <motion.div variants={item}>
            <ReadinessCard />
          </motion.div>
          <motion.section variants={item}>
            <Link href="/app/streak" className="block rounded-[24px] border border-navy/[0.06] bg-white p-5 transition hover:border-navy/20">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold text-navy">
                  <Flame size={17} className="text-maple" /> {t({ en: "Streak", fr: "Série" })}
                </h3>
                <ArrowRight size={16} className="text-slate-ink" />
              </div>
              {streak ? (
                <>
                  <div className="mt-3 flex items-end gap-2">
                    <span className="font-display text-5xl leading-none text-navy">{streak.current}</span>
                    <span className="mb-1 text-[13px] text-slate-ink">{t({ en: "day streak", fr: "jours de série" })}</span>
                    {streak.practiced_today ? (
                      <span className="mb-1 ml-auto rounded-full bg-mint/15 px-2.5 py-0.5 text-[12px] font-semibold text-emerald-800">{t({ en: "today ✓", fr: "aujourd’hui ✓" })}</span>
                    ) : streak.current > 0 ? (
                      <span className="mb-1 ml-auto rounded-full bg-maple px-2.5 py-0.5 text-[12px] font-semibold text-white">{t({ en: "ends at midnight", fr: "finit à minuit" })}</span>
                    ) : null}
                  </div>
                  <div className="mt-4">
                    <WeekRow s={streak} />
                  </div>
                </>
              ) : (
                <div className="mt-3 h-24 animate-pulse rounded-xl bg-light" />
              )}
            </Link>
          </motion.section>

          <motion.section variants={item}>
            <Link href="/app/genome" className={cn("flex items-center gap-4 rounded-[24px] border p-5 transition", due ? "border-teal-400/40 bg-teal-400/15 hover:border-teal-400/70" : "border-navy/[0.06] bg-white hover:border-navy/20")}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-400 text-white">
                <Dna size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-navy">{t({ en: "Repeat mistakes", fr: "Erreurs fréquentes" })}</div>
                <div className="text-[13px] text-slate-ink">
                  {genome.length === 0
                    ? t({ en: "They’ll show up here.", fr: "Elles apparaîtront ici." })
                    : due
                      ? t({ en: `${due} to review · 2 min each`, fr: `${due} à revoir · 2 min chacune` })
                      : t({ en: `${genome.length} tracked · all done`, fr: `${genome.length} suivies · tout est fait` })}
                </div>
              </div>
              <ArrowRight size={16} className="shrink-0 text-slate-ink" />
            </Link>
          </motion.section>
        </div>
      </div>

    </motion.div>
  );
}

function Progress({ label, value, max, hot }: { label: string; value: number; max: number; hot?: boolean }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div>
      <div className="mb-1 flex justify-between text-[12px] text-slate-ink">
        <span>{label}</span>
        <span className="font-mono">
          {Math.round(value)}/{max} min
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-navy/[0.06]">
        <motion.div className={cn("h-full rounded-full", pct >= 100 ? "bg-mint" : hot ? "bg-maple" : "bg-teal")} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </div>
  );
}
