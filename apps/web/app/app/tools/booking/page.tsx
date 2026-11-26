"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, CalendarCheck, CalendarClock, CheckCircle2, Compass, Radar, RotateCcw, ShieldCheck } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { bookingAdvice } from "@/lib/core/booking";
import { hoursNeeded, weeksToReadiness, readinessDetail } from "@/lib/core/readiness";
import { daysBetween } from "@/lib/plan/planner";
import { EXAM_RULES } from "@/lib/core/rules";
import { formatDate } from "@/lib/goals";
import { Disclaimer } from "@/components/ui/Disclaimer";
import type { LevelEstimate, Plan, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function BookingPage() {
  const { t, locale } = useI18n();
  const { goal } = useActiveGoal();
  const [est, setEst] = useState<LevelEstimate[] | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [exam, setExam] = useState<"TEF_CANADA" | "TCF_CANADA">("TEF_CANADA");
  const [hours, setHours] = useState(5);
  const [deadline, setDeadline] = useState("");
  const [resultsWeeks, setResultsWeeks] = useState(4);
  const [leadWeeks, setLeadWeeks] = useState(3);

  useEffect(() => {
    Promise.all([data.getLevelEstimates(), data.getPlan()]).then(([e, p]) => {
      setEst(e);
      setPlan(p);
    });
  }, []);
  useEffect(() => {
    if (!goal) return;
    setExam(goal.exam === "TCF_CANADA" || goal.exam === "TCF_QUEBEC" ? "TCF_CANADA" : "TEF_CANADA");
    setHours(goal.hours_per_week ?? 5);
  }, [goal]);

  const targets: Record<Skill, number> = goal?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 };
  const levels = useMemo(() => Object.fromEntries((est ?? []).map((e) => [e.skill, { mean: e.nclc_mean, sd: e.nclc_sd }])) as Partial<Record<Skill, { mean: number; sd: number }>>, [est]);
  const detail = readinessDetail(levels, targets);
  const shares = plan?.allocation ?? {};
  const weeks = detail.complete ? weeksToReadiness(levels as Record<Skill, { mean: number; sd: number }>, targets, hours, shares) : null;
  const T = today();
  const adv = bookingAdvice({ today: T, exam, weeksTo80: weeks, deadline: deadline || null, resultsWeeks, leadWeeks });
  const needH = adv.status === "conflict" && adv.latestSitting && detail.complete ? hoursNeeded(levels as Record<Skill, { mean: number; sd: number }>, targets, shares, Math.max(0, daysBetween(T, adv.latestSitting) / 7)) : null;
  const fd = (d: string | null) => (d ? formatDate(d, locale, { month: "short", day: "numeric", year: "numeric" }) : "—");

  const marks = [
    { d: T, label: t({ en: "Today", fr: "Aujourd’hui" }), cls: "bg-navy" },
    { d: adv.readyDate, label: t({ en: "80% ready", fr: "Prêt à 80 %" }), cls: "bg-mint" },
    { d: adv.windowStart, label: t({ en: "Book from", fr: "Réserver dès" }), cls: "bg-teal" },
    { d: adv.fallbackSitting, label: t({ en: "Retake (if needed)", fr: "Reprise (si besoin)" }), cls: "bg-gold" },
    { d: deadline || null, label: t({ en: "Results needed", fr: "Résultats requis" }), cls: "bg-maple" },
  ].filter((m) => m.d) as { d: string; label: string; cls: string }[];
  const end = marks.reduce((a, m) => (m.d > a ? m.d : a), T);
  const span = Math.max(1, daysBetween(T, end));
  const pos = (d: string) => `${Math.min(100, Math.max(0, (daysBetween(T, d) / span) * 100))}%`;

  const status = {
    ok: { icon: CheckCircle2, cls: "bg-mint/15 text-emerald-800", en: "You have room — including a retake before your deadline.", fr: "Vous avez de la marge — y compris pour une reprise avant l’échéance." },
    tight: { icon: AlertTriangle, cls: "bg-gold/20 text-[#7a5300]", en: "It fits, but a retake wouldn’t return results in time. Book early in the window.", fr: "Ça passe, mais une reprise ne donnerait pas les résultats à temps. Réservez tôt dans la fenêtre." },
    conflict: { icon: AlertTriangle, cls: "bg-maple/10 text-maple", en: "At this pace you reach 80% after the latest useful sitting.", fr: "À ce rythme, vous atteignez 80 % après la dernière date utile." },
    no_deadline: { icon: CalendarCheck, cls: "bg-teal/10 text-teal", en: "No deadline set — here’s the earliest sensible window.", fr: "Pas d’échéance — voici la première fenêtre raisonnable." },
    unknown: { icon: Radar, cls: "bg-navy/[0.05] text-navy", en: "We need all four skills measured to forecast your readiness.", fr: "Il faut mesurer les quatre compétences pour prévoir votre préparation." },
  }[adv.status];

  return (
    <div className="space-y-5">
      <Link href="/app/plan" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Plan", fr: "Plan" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-mint/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-teal/30 blur-3xl" aria-hidden />
        <div className="relative">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-mint">
            <Compass size={14} /> Booking Strategist
          </div>
          <h1 className="mt-2 text-[2.1rem] font-semibold leading-tight tracking-[-0.03em]">
            {t({ en: "When should you sit the exam?", fr: "Quand passer l’examen ?" })} <span className="font-display font-normal italic text-mint">{t({ en: "With a plan B.", fr: "Avec un plan B." })}</span>
          </h1>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="space-y-4 rounded-[24px] border border-navy/[0.06] bg-white p-5">
          <Field label={t({ en: "Exam", fr: "Examen" })}>
            <div className="grid grid-cols-2 gap-2">
              {(["TEF_CANADA", "TCF_CANADA"] as const).map((e) => (
                <button key={e} onClick={() => setExam(e)} aria-pressed={exam === e} className={cn("rounded-xl border-2 px-3 py-2 text-[14px] font-semibold transition", exam === e ? "border-navy bg-navy text-white" : "border-navy/[0.08] text-navy")}>
                  {e === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[12px] text-slate-ink">{t({ en: `Retake gap ${EXAM_RULES[exam].retakeGapDays} days · results valid ${EXAM_RULES[exam].validityYears} years`, fr: `Délai de reprise ${EXAM_RULES[exam].retakeGapDays} jours · résultats valides ${EXAM_RULES[exam].validityYears} ans` })}</p>
          </Field>
          <Field label={t({ en: "I need results by (optional)", fr: "Résultats nécessaires avant le (facultatif)" })}>
            <input type="date" value={deadline} min={T} onChange={(e) => setDeadline(e.target.value)} aria-label="deadline" className="h-11 w-full rounded-xl border border-navy/10 px-3 text-[14px] text-navy outline-none focus:border-teal" />
          </Field>
          <Slider label={t({ en: "Practice hours per week", fr: "Heures de pratique par semaine" })} value={hours} min={1} max={20} onChange={setHours} unit="h" />
          <Slider label={t({ en: "Results take about", fr: "Délai des résultats" })} value={resultsWeeks} min={1} max={8} onChange={setResultsWeeks} unit={t({ en: " wk", fr: " sem." })} hint={t({ en: "Check with your test centre.", fr: "Vérifiez auprès de votre centre." })} />
          <Slider label={t({ en: "Seats book up", fr: "Les places partent" })} value={leadWeeks} min={0} max={12} onChange={setLeadWeeks} unit={t({ en: " wk ahead", fr: " sem. à l’avance" })} />
        </section>

        <section className="space-y-4">
          <motion.div key={adv.status} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("flex items-start gap-3 rounded-[20px] px-4 py-3.5 text-[14px]", status.cls)} data-testid="booking-status">
            <status.icon size={18} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">{t(status)}</div>
              {needH != null && <div className="mt-0.5">{t({ en: `About ${needH} h a week would get you there in time.`, fr: `Environ ${needH} h par semaine vous y mèneraient à temps.` })}</div>}
              {adv.status === "conflict" && needH == null && <div className="mt-0.5">{t({ en: "Consider a later deadline, or sit once as a benchmark.", fr: "Envisagez une échéance plus tardive, ou passez-le une fois comme repère." })}</div>}
              {adv.status === "unknown" && (
                <Link href="/app/diagnostic" className="mt-1 inline-block font-semibold underline-offset-4 hover:underline">
                  {t({ en: "Finish the level test", fr: "Terminer le test de niveau" })}
                </Link>
              )}
            </div>
          </motion.div>

          {adv.windowStart && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Big icon={CalendarCheck} tone="from-teal to-aqua" label={t({ en: "Suggested sitting window", fr: "Fenêtre conseillée" })} value={`${fd(adv.windowStart)} → ${fd(adv.windowEnd)}`} />
              <Big icon={RotateCcw} tone="from-gold to-[#f59e0b]" label={t({ en: "If you don’t hit 7: retake from", fr: "Si vous n’atteignez pas 7 : reprise dès" })} value={fd(adv.fallbackSitting)} sub={t({ en: `results ≈ ${fd(adv.fallbackResults)}`, fr: `résultats ≈ ${fd(adv.fallbackResults)}` })} />
            </div>
          )}

          <div className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
            <div className="mb-5 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-slate-ink">
              <CalendarClock size={14} /> {t({ en: "Timeline", fr: "Chronologie" })}
            </div>
            <div className="relative mx-3 mb-6 h-1.5 rounded-full bg-navy/[0.07]">
              {adv.windowStart && adv.windowEnd && adv.windowEnd >= adv.windowStart && (
                <motion.div className="absolute inset-y-0 rounded-full bg-gradient-to-r from-teal to-aqua" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ left: pos(adv.windowStart), width: `calc(${pos(adv.windowEnd)} - ${pos(adv.windowStart)})`, transformOrigin: "left" }} transition={{ duration: 0.8 }} />
              )}
              {marks.map((m, i) => (
                <motion.span key={m.label} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.1 * i, type: "spring" }} className={cn("absolute top-1/2 grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-mono text-[10px] font-bold text-white ring-[3px] ring-white", m.cls)} style={{ left: pos(m.d), zIndex: 10 + i }} title={m.label}>
                  {i + 1}
                </motion.span>
              ))}
            </div>
            <ol className="mb-4 grid gap-2 sm:grid-cols-2">
              {marks.map((m, i) => (
                <li key={m.label} className="flex items-center gap-2.5 text-[12.5px]">
                  <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-white", m.cls)}>{i + 1}</span>
                  <span className="font-semibold text-navy">{m.label}</span>
                  <span className="ml-auto font-mono text-slate-ink">{fd(m.d)}</span>
                </li>
              ))}
            </ol>
            {adv.validUntil && (
              <p className="flex items-center gap-1.5 text-[12.5px] text-slate-ink">
                <ShieldCheck size={14} className="text-teal" /> {t({ en: `A result from ${fd(adv.windowStart)} stays valid until about ${fd(adv.validUntil)}.`, fr: `Un résultat du ${fd(adv.windowStart)} reste valide jusqu’au ${fd(adv.validUntil)} environ.` })}
              </p>
            )}
          </div>
        </section>
      </div>
      <Disclaimer />
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[12.5px] font-semibold text-navy">{label}</div>
      {children}
    </div>
  );
}
function Slider({ label, value, min, max, onChange, unit, hint }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; unit: string; hint?: string }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[12.5px]">
        <span className="font-semibold text-navy">{label}</span>
        <span className="font-mono text-navy">
          {value}
          {unit}
        </span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="w-full accent-[#2a6f97]" />
      {hint && <div className="text-[11.5px] text-slate-ink">{hint}</div>}
    </div>
  );
}
function Big({ icon: Icon, tone, label, value, sub }: { icon: typeof Compass; tone: string; label: string; value: string; sub?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-[22px] border border-navy/[0.06] bg-white p-4">
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br text-white", tone)}>
        <Icon size={17} />
      </span>
      <div className="mt-2.5 text-[12px] text-slate-ink">{label}</div>
      <div className="text-[16px] font-semibold text-navy" data-testid="booking-value">
        {value}
      </div>
      {sub && <div className="text-[12px] text-slate-ink">{sub}</div>}
    </motion.div>
  );
}
