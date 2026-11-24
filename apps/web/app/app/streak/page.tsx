"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, BedDouble, Check, Flame, HeartHandshake, Info, Trophy } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { SKILL_LABEL, formatDate } from "@/lib/goals";
import { QUALIFY_EFFORT, QUALIFY_WEAKEST, REST_PER_WEEK } from "@/lib/engage/streak";
import type { StreakInfo } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function StreakPage() {
  const { t, locale } = useI18n();
  const [s, setS] = useState<StreakInfo | null>(null);
  useEffect(() => {
    data.getLevelEstimates().then(() => data.getStreak().then(setS));
  }, []);

  if (!s) return <div className="h-[520px] animate-pulse rounded-[28px] bg-white" />;
  const max = Math.max(30, ...s.days.map((d) => d.effort));
  const effortPct = Math.min(1, s.today.effort / QUALIFY_EFFORT);
  const weakPct = Math.min(1, s.today.weakest / QUALIFY_WEAKEST);
  const R = 70;
  const C = 2 * Math.PI * R;

  return (
    <div className="space-y-5">
      <Link href="/app" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Home", fr: "Accueil" })}
      </Link>

      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-maple/35 blur-3xl" />
        <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative grid items-center gap-8 md:grid-cols-[auto_1fr]">
          <div className="relative mx-auto h-48 w-48">
            <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
              <circle cx="80" cy="80" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="9" />
              <motion.circle cx="80" cy="80" r={R} fill="none" stroke="url(#sg)" strokeWidth="9" strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - effortPct) }} transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }} />
              <circle cx="80" cy="80" r={R - 15} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
              <motion.circle cx="80" cy="80" r={R - 15} fill="none" stroke="#ff4458" strokeWidth="6" strokeLinecap="round" strokeDasharray={2 * Math.PI * (R - 15)} initial={{ strokeDashoffset: 2 * Math.PI * (R - 15) }} animate={{ strokeDashoffset: 2 * Math.PI * (R - 15) * (1 - weakPct) }} transition={{ duration: 1.4, delay: 0.2, ease: [0.16, 1, 0.3, 1] }} />
              <defs>
                <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f6c453" />
                  <stop offset="1" stopColor="#ff4458" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.div animate={s.current ? { scale: [1, 1.12, 1], rotate: [0, -4, 4, 0] } : {}} transition={{ duration: 2.4, repeat: Infinity }}>
                <Flame size={30} className={s.current ? "fill-maple-400 text-gold" : "text-white/40"} />
              </motion.div>
              <div className="font-display text-6xl leading-none">{s.current}</div>
              <div className="text-[11.5px] text-white/55">{t({ en: "qualified days", fr: "jours validés" })}</div>
            </div>
          </div>
          <div>
            <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]">
              {s.today.qualified ? t({ en: "Today counts. ", fr: "Aujourd’hui compte. " }) : t({ en: "Make today count. ", fr: "Faites compter aujourd’hui. " })}
              <span className="font-display font-normal italic text-gold">{t({ en: "Quality over clicks.", fr: "La qualité avant les clics." })}</span>
            </h1>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Goal label={t({ en: "Effort minutes", fr: "Minutes d’effort" })} value={s.today.effort} max={QUALIFY_EFFORT} color="from-gold to-maple-400" />
              <Goal label={s.weakest_skill ? t({ en: `On ${SKILL_LABEL[s.weakest_skill].en.toLowerCase()} (weakest)`, fr: `En ${SKILL_LABEL[s.weakest_skill].fr.toLowerCase()} (point faible)` }) : t({ en: "On your weakest skill", fr: "Sur votre point faible" })} value={s.today.weakest} max={QUALIFY_WEAKEST} color="from-maple to-maple-400" disabled={!s.weakest_skill} />
            </div>
            <div className="mt-5 flex flex-wrap gap-4 text-[13px] text-white/65">
              <span className="inline-flex items-center gap-1.5">
                <Trophy size={14} className="text-gold" /> {t({ en: `Best: ${s.best}`, fr: `Record : ${s.best}` })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BedDouble size={14} className="text-aqua" /> {t({ en: `${s.rest_left_this_week} rest day${s.rest_left_this_week === 1 ? "" : "s"} left this week`, fr: `${s.rest_left_this_week} jour(s) de repos restant(s) cette semaine` })}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-navy">{t({ en: "Last two weeks & this week ahead", fr: "Deux dernières semaines et semaine à venir" })}</h2>
          <div className="flex flex-wrap gap-3 text-[11.5px] text-slate-ink">
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-gold" /> {t({ en: "effort", fr: "effort" })}
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm bg-maple-400" /> {t({ en: "weakest skill", fr: "point faible" })}
            </span>
          </div>
        </div>
        <div className="relative mt-6 flex h-44 items-end gap-1.5">
          <div className="absolute inset-x-0 border-t border-dashed border-navy/20" style={{ bottom: `${(QUALIFY_EFFORT / max) * 100}%` }}>
            <span className="absolute -top-4 right-0 text-[10px] text-slate-ink">{QUALIFY_EFFORT} min</span>
          </div>
          {s.days.map((d, i) => (
            <div key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <div className="relative flex w-full flex-1 items-end justify-center">
                {d.rest && !d.effort ? (
                  <span className="grid h-7 w-full place-items-center rounded-md bg-aqua/15 text-teal" title={d.auto_rest ? "auto rest day" : "rest day"}>
                    <BedDouble size={13} />
                  </span>
                ) : (
                  <motion.div className={cn("relative w-full overflow-hidden rounded-t-md", d.future || d.before || !d.effort ? "bg-navy/[0.06]" : "bg-gold/80")} initial={{ height: 0 }} animate={{ height: `${Math.max(d.future ? 6 : 3, (d.effort / max) * 100)}%` }} transition={{ delay: i * 0.02, duration: 0.7 }}>
                    <div className="absolute inset-x-0 bottom-0 bg-maple-400" style={{ height: `${d.effort ? (d.weakest / d.effort) * 100 : 0}%` }} />
                  </motion.div>
                )}
              </div>
              <span className={cn("grid h-5 w-5 place-items-center rounded-full text-[9.5px] font-semibold", d.qualified ? "bg-mint text-white" : d.day === s.days[13]?.day ? "ring-2 ring-teal" : "text-slate-ink")}>
                {d.qualified ? <Check size={11} strokeWidth={3} /> : Number(d.day.slice(8))}
              </span>
              {!d.future || d.rest ? null : (
                <button
                  onClick={async () => setS(await data.setRestDay(d.day, !d.rest))}
                  disabled={!d.rest && s.rest_left_this_week <= 0}
                  className="text-[9.5px] text-teal hover:underline disabled:opacity-30"
                  title={formatDate(d.day, locale)}
                  aria-label={`Plan rest day ${d.day}`}
                >
                  {t({ en: "rest", fr: "repos" })}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Flame, title: t({ en: "What counts", fr: "Ce qui compte" }), body: t({ en: `${QUALIFY_EFFORT} effortful minutes in a day, with ${QUALIFY_WEAKEST} on your weakest skill. Opening the app doesn’t count; real practice does.`, fr: `${QUALIFY_EFFORT} minutes d’effort dans la journée, dont ${QUALIFY_WEAKEST} sur votre point faible. Ouvrir l’appli ne compte pas ; pratiquer, oui.` }) },
          { icon: BedDouble, title: t({ en: "Rest is built in", fr: "Le repos est prévu" }), body: t({ en: `${REST_PER_WEEK} rest days a week never break your streak — plan them ahead, or we apply them automatically to days you miss.`, fr: `${REST_PER_WEEK} jours de repos par semaine ne cassent jamais votre série — planifiez-les ou nous les appliquons automatiquement aux jours manqués.` }) },
          { icon: HeartHandshake, title: t({ en: "No pressure tactics", fr: "Aucune pression" }), body: t({ en: "We’ll never sell you a streak back or guilt you about it. If it breaks, you start again — the progress you made stays.", fr: "Nous ne vous revendrons jamais une série et ne vous culpabiliserons pas. Si elle casse, vous recommencez — vos progrès restent." }) },
        ].map((c, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08 }} className="rounded-[22px] border border-navy/[0.06] bg-white p-5">
            <c.icon size={20} className="text-maple" />
            <div className="mt-3 font-semibold text-navy">{c.title}</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-ink">{c.body}</p>
          </motion.div>
        ))}
      </section>
      <p className="flex items-center gap-2 text-[12px] text-slate-ink">
        <Info size={13} /> {t({ en: "Effort minutes come from scored tasks, drills and reviews, capped per activity.", fr: "Les minutes d’effort viennent des tâches notées, exercices et révisions, plafonnées par activité." })}
      </p>
    </div>
  );
}

function Goal({ label, value, max, color, disabled }: { label: string; value: number; max: number; color: string; disabled?: boolean }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className={cn("rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10", disabled && "opacity-50")}>
      <div className="flex items-baseline justify-between text-[12.5px] text-white/65">
        <span>{label}</span>
        <span className="font-mono text-white">
          {Math.round(value)}/{max}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
        <motion.div className={cn("h-full rounded-full bg-gradient-to-r", pct >= 100 ? "from-mint to-mint" : color)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} />
      </div>
    </div>
  );
}
