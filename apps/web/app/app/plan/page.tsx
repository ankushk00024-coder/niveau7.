"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BarChart3, BedDouble, CalendarDays, Check, Compass, Flag, Languages, Loader2, Scale, Settings2, TrendingUp } from "lucide-react";
import { ReadinessCard } from "@/components/readiness/ReadinessCard";
import { GoalCta } from "@/components/app/GoalSummary";
import { MissionCard, MISSION_TINT } from "@/components/plan/MissionCard";
import { SpotlightCard } from "@/components/fx/Spotlight";
import { Stepper } from "@/components/ui/form";
import { useActiveGoal } from "@/lib/useGoal";
import { useI18n } from "@/lib/i18n";
import { data } from "@/lib/data";
import { SKILL_LABEL, formatDate, formatMonth, todayIso } from "@/lib/goals";
import { SKILLS, weekday } from "@/lib/plan/planner";
import type { Plan, PlanDay } from "@/lib/types";
import { cn } from "@/lib/cn";

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

export default function PlanPage() {
  const { t, locale } = useI18n();
  const { goal, setGoal } = useActiveGoal();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sel, setSel] = useState<string>(todayIso());
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState(5);
  const [examDate, setExamDate] = useState("");
  const [rest, setRest] = useState<number[]>([3, 0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    data.getLevelEstimates().then(() => data.getPlan().then(setPlan));
    data.getRestWeekdays().then(setRest);
  }, []);
  useEffect(() => {
    if (goal) {
      setHours(goal.hours_per_week);
      setExamDate(goal.exam_date ?? "");
    }
  }, [goal]);

  const weeks = useMemo(() => {
    if (!plan) return [];
    const first = plan.days.find((d) => d.date >= todayIso()) ?? plan.days[0];
    const start = plan.days.indexOf(first);
    const days = plan.days.slice(start);
    // pad to Monday
    const pad = (weekday(days[0].date) + 6) % 7;
    const cells: (PlanDay | null)[] = [...Array(pad).fill(null), ...days];
    const out: (PlanDay | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }, [plan]);
  const selDay = plan?.days.find((d) => d.date === sel);

  async function save() {
    if (!goal) return;
    setSaving(true);
    const g = await data.updateGoal(goal.id, { hours_per_week: hours, exam_date: examDate || null, exam_booked: !!examDate });
    setGoal(g);
    await data.setRestWeekdays(rest);
    setPlan(await data.refreshPlan());
    setSaving(false);
    setEditing(false);
  }

  const tools = [
    { href: "/app/tools/crs", icon: BarChart3, title: t({ en: "CRS Impact Panel", fr: "Impact sur le SCG" }), grad: "from-maple to-maple-400" },
    { href: "/app/tools/score-translator", icon: Languages, title: t({ en: "Score Translator", fr: "Traducteur de scores" }), grad: "from-teal to-aqua" },
    { href: "/app/tools/exam-fit", icon: Scale, title: t({ en: "Exam Fit Test", fr: "Test TEF ou TCF" }), grad: "from-gold to-[#f59e0b]" },
    { href: "/app/tools/booking", icon: Compass, title: t({ en: "Booking Strategist", fr: "Stratège de réservation" }), grad: "from-mint to-teal" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Plan", fr: "Plan" })}</h1>
          <p className="mt-1 text-slate-ink">{goal?.exam_date ? t({ en: `Your route to ${formatMonth(goal.exam_date, locale)}.`, fr: `Votre trajet jusqu’à ${formatMonth(goal.exam_date, locale)}.` }) : t({ en: "Your next four weeks.", fr: "Vos quatre prochaines semaines." })}</p>
        </div>
        {goal && (
          <button onClick={() => setEditing(!editing)} aria-expanded={editing} className={cn("inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[13.5px] font-medium transition", editing ? "border-navy bg-navy text-white" : "border-navy/10 bg-white text-navy hover:border-navy/30")}>
            <Settings2 size={15} /> {t({ en: "Hours, date & rest days", fr: "Heures, date et repos" })}
          </button>
        )}
      </div>

      {goal === null && <GoalCta />}

      <AnimatePresence>
        {editing && goal && (
          <motion.section initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="grid gap-4 rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:grid-cols-3">
              <div>
                <div className="mb-1.5 text-[13px] font-medium text-navy">{t({ en: "Hours per week", fr: "Heures par semaine" })}</div>
                <Stepper ariaLabel="Hours per week" value={hours} min={1} max={20} onChange={setHours} format={(v) => `${v} h`} />
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-navy">{t({ en: "Exam date", fr: "Date d’examen" })}</span>
                <input type="date" min={todayIso()} value={examDate} onChange={(e) => setExamDate(e.target.value)} className="h-12 w-full rounded-xl border border-navy/10 bg-white px-3 text-[14px] text-navy outline-none focus:border-teal/50" />
              </label>
              <div>
                <div className="mb-1.5 text-[13px] font-medium text-navy">{t({ en: "Rest days (pick 2)", fr: "Jours de repos (2)" })}</div>
                <div className="flex gap-1">
                  {WEEKDAYS.map((d) => {
                    const on = rest.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRest(on ? rest.filter((x) => x !== d) : rest.length >= 2 ? [rest[1], d] : [...rest, d])}
                        aria-pressed={on}
                        className={cn("h-12 flex-1 rounded-lg text-[12px] font-semibold transition", on ? "bg-navy text-white" : "bg-light text-navy/60 hover:bg-mist")}
                      >
                        {new Date(Date.UTC(2026, 10, 22 + d)).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { weekday: "narrow", timeZone: "UTC" })}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 sm:col-span-3">
                <p className="text-[12.5px] text-slate-ink">{t({ en: "Only future days change — what you’ve done stays.", fr: "Seuls les jours à venir changent — ce qui est fait reste." })}</p>
                <button onClick={save} disabled={saving || rest.length !== 2} className="inline-flex items-center gap-2 rounded-xl bg-maple px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-maple-400 disabled:opacity-40">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {t({ en: "Re-plan", fr: "Replanifier" })}
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* forecast */}
      <section className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-5 text-white sm:p-7">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gold/20 blur-3xl" />
        <div className="relative">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.16em] text-white/60">
              <TrendingUp size={14} className="text-gold" /> {t({ en: "Forecast", fr: "Prévision" })}
            </h2>
            {plan && <span className="text-[12px] text-white/45">{t({ en: "re-planned after every scored attempt", fr: "recalculée après chaque essai noté" })}</span>}
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SKILLS.map((s, i) => {
              const f = plan?.forecast[s];
              const share = plan?.allocation[s];
              const weak = plan?.weakest === s;
              return (
                <motion.div key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className={cn("rounded-2xl p-4 ring-1", weak ? "bg-maple/15 ring-maple-400/40" : "bg-white/[0.05] ring-white/10")}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="text-white/70">{t(SKILL_LABEL[s])}</span>
                    {weak && <span className="text-[10px] font-bold uppercase tracking-wider text-maple-300">{t({ en: "weakest", fr: "faible" })}</span>}
                  </div>
                  <div className="mt-2 font-display text-[1.65rem] leading-tight">
                    {f?.current == null
                      ? "—"
                      : f.weeks_to_target === 0
                        ? t({ en: "At target", fr: "Atteint" })
                        : f.weeks_to_target != null
                          ? t({ en: `~${f.weeks_to_target} wk to ${f.target}`, fr: `~${f.weeks_to_target} sem. → ${f.target}` })
                          : "…"}
                  </div>
                  <div className="mt-1 text-[12px] text-white/50">
                    {f?.current != null ? `${t({ en: "now", fr: "actuel" })} ${f.current.toFixed(1)}` : t({ en: "no estimate yet", fr: "pas encore d’estimation" })}
                    {f?.on_track === false && <span className="ml-1.5 text-gold">· {t({ en: "tight for your date", fr: "serré pour votre date" })}</span>}
                    {f?.on_track === true && <span className="ml-1.5 text-mint">· {t({ en: "on track", fr: "dans les temps" })}</span>}
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" title={share != null ? `${Math.round(share * 100)}% of practice` : undefined}>
                    <motion.div className={cn("h-full rounded-full", weak ? "bg-maple-400" : "bg-aqua")} initial={{ width: 0 }} animate={{ width: `${(share ?? 0) * 100}%` }} transition={{ delay: 0.3 + i * 0.06, duration: 1 }} />
                  </div>
                  <div className="mt-1 text-[11px] text-white/40">{share != null ? t({ en: `${Math.round(share * 100)}% of your time`, fr: `${Math.round(share * 100)} % de votre temps` }) : ""}</div>
                </motion.div>
              );
            })}
          </div>
          {plan && <p className="mt-5 max-w-3xl text-[13.5px] leading-relaxed text-white/65">{t({ en: plan.rationale_en, fr: plan.rationale_fr })}</p>}
        </div>
      </section>

      {/* calendar */}
      <section className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold text-navy">
            <CalendarDays size={17} className="text-teal" /> {t({ en: "Calendar", fr: "Calendrier" })}
          </h2>
          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAYS.map((d) => (
              <div key={d} className="pb-1 text-[11px] font-medium uppercase text-slate-ink">
                {new Date(Date.UTC(2026, 10, 22 + d)).toLocaleDateString(locale === "fr" ? "fr-CA" : "en-CA", { weekday: "narrow", timeZone: "UTC" })}
              </div>
            ))}
            {!plan && Array.from({ length: 28 }).map((_, i) => <div key={i} className="aspect-square animate-pulse rounded-xl bg-light" />)}
            {weeks.flat().map((d, i) =>
              d ? (
                <motion.button
                  key={d.date}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: Math.min(i, 40) * 0.012 }}
                  onClick={() => setSel(d.date)}
                  aria-pressed={sel === d.date}
                  aria-label={formatDate(d.date, locale)}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center gap-1 rounded-xl text-[12.5px] transition",
                    goal?.exam_date === d.date ? "bg-maple font-semibold text-white" : sel === d.date ? "bg-navy text-white" : d.rest ? "bg-light/60 text-navy/70" : "bg-light text-navy hover:bg-mist",
                    d.date === todayIso() && sel !== d.date && goal?.exam_date !== d.date && "ring-2 ring-teal",
                  )}
                >
                  {goal?.exam_date === d.date ? <Flag size={13} /> : <span>{Number(d.date.slice(8))}</span>}
                  <span className="flex h-1.5 gap-0.5">
                    {d.rest ? (
                      <BedDouble size={10} className="opacity-50" />
                    ) : (
                      d.missions.slice(0, 4).map((m) => <span key={m.id} className={cn("h-1.5 w-1.5 rounded-full bg-gradient-to-br", m.status === "done" ? "from-mint to-mint" : MISSION_TINT[m.type])} />)
                    )}
                  </span>
                </motion.button>
              ) : (
                <div key={`pad-${i}`} />
              ),
            )}
          </div>
        </div>
        <div className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
          <h3 className="font-semibold capitalize text-navy">{selDay ? formatDate(selDay.date, locale, { weekday: "long", month: "long", day: "numeric" }) : "—"}</h3>
          <div className="mt-4 space-y-2.5">
            {selDay?.missions.map((m, i) => (
              <MissionCard key={m.id} m={m} weakest={plan?.weakest ?? null} i={i} />
            ))}
            {selDay && !selDay.missions.length && (
              <div className="rounded-2xl bg-light px-4 py-8 text-center text-[13.5px] text-slate-ink">
                {goal?.exam_date === selDay.date ? t({ en: "Exam day. Bonne chance — you’ve got this.", fr: "Jour d’examen. Bonne chance — vous êtes prêt." }) : selDay.rest ? t({ en: "Rest day. Recovery is part of the plan.", fr: "Jour de repos. La récupération fait partie du plan." }) : t({ en: "Nothing scheduled.", fr: "Rien de prévu." })}
              </div>
            )}
          </div>
        </div>
      </section>

      <ReadinessCard />

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-navy">{t({ en: "Strategy tools", fr: "Outils de stratégie" })}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map((x) => {
            const inner = (
              <SpotlightCard className="h-full rounded-[20px] border border-navy/[0.06] bg-white">
                <div className="relative flex items-center gap-3 p-4">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${x.grad} text-white`}>
                    <x.icon size={18} />
                  </span>
                  <span className="flex-1 text-[14px] font-semibold text-navy">{x.title}</span>
                  <ArrowRight size={15} className="text-navy" />
                </div>
              </SpotlightCard>
            );
            return x.href ? (
              <Link key={x.title} href={x.href} className="block h-full">
                {inner}
              </Link>
            ) : (
              <div key={x.title} className="opacity-75">
                {inner}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
