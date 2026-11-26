"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Clock, Ear, Mic, PenLine, Radar } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { SKILL_LABEL } from "@/lib/goals";
import { ReadinessCard } from "@/components/readiness/ReadinessCard";
import type { DiagnosticStatus } from "@/lib/data/source-types";
import type { Plan, Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

const ORDER: { skill: Skill; href: string; icon: typeof Ear; min: number; what: { en: string; fr: string } }[] = [
  { skill: "reading", href: "/app/diagnostic/reading", icon: BookOpen, min: 6, what: { en: "8 adaptive questions", fr: "8 questions adaptatives" } },
  { skill: "listening", href: "/app/diagnostic/listening", icon: Ear, min: 7, what: { en: "8 adaptive clips", fr: "8 extraits adaptatifs" } },
  { skill: "writing", href: "/app/diagnostic/writing", icon: PenLine, min: 10, what: { en: "one short message", fr: "un court message" } },
  { skill: "speaking", href: "/app/diagnostic/speaking", icon: Mic, min: 3, what: { en: "a 3-minute chat", fr: "une conversation de 3 minutes" } },
];

export default function GapRadarPage() {
  const { t } = useI18n();
  const { goal } = useActiveGoal();
  const [st, setSt] = useState<DiagnosticStatus | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const tracked = useRef(false);

  useEffect(() => {
    data.getLevelEstimates().then(async () => {
      const [s, p] = await Promise.all([data.getDiagnosticStatus(), data.getPlan()]);
      setSt(s);
      setPlan(p);
      if (s.complete && !tracked.current) {
        tracked.current = true;
        try {
          if (!sessionStorage.getItem("n7.diagTracked")) {
            sessionStorage.setItem("n7.diagTracked", "1");
            data.track({ name: "diagnostic_completed", props: { skills: "listening,reading,writing,speaking" } });
          }
        } catch {}
      }
    });
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  if (!st) return <div className="h-[560px] animate-pulse rounded-[28px] bg-white" />;
  const doneCount = ORDER.filter((o) => st.skills[o.skill].done).length;
  const next = ORDER.find((o) => !st.skills[o.skill].done);
  const left = ORDER.filter((o) => !st.skills[o.skill].done).reduce((a, o) => a + o.min, 0);
  const elapsed = st.started_at ? Math.round((now - new Date(st.started_at).getTime()) / 60000) : null;
  const targets = goal?.target_nclc ?? { listening: 7, reading: 7, writing: 7, speaking: 7 };
  // endowed progress: how far from NCLC 1 to the target, averaged over the measured skills
  const measured = ORDER.filter((o) => st.skills[o.skill].nclc != null);
  const way = measured.length ? Math.round((measured.reduce((a, o) => a + Math.min(1, Math.max(0, (st.skills[o.skill].nclc! - 1) / (targets[o.skill] - 1))), 0) / measured.length) * 100) : null;

  return (
    <div className="space-y-5">
      <Link href="/app" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Home", fr: "Accueil" })}
      </Link>

      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-aqua/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-maple/30 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/55">
              <Radar size={13} className="text-aqua" /> Level test
            </div>
            <h1 className="mt-3 text-[2.3rem] font-semibold leading-[1.03] tracking-[-0.03em]">
              {st.complete ? t({ en: "Your four skills, measured.", fr: "Vos quatre compétences, mesurées." }) : t({ en: "Four skills in about 25 minutes.", fr: "Quatre compétences en 25 minutes environ." })}{" "}
              {way != null && (
                <span className="font-display font-normal italic text-gold">{t({ en: `You’re ${way}% of the way to ${targets.speaking}.`, fr: `Vous êtes à ${way} % du chemin vers ${targets.speaking}.` })}</span>
              )}
            </h1>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65">
              {st.complete
                ? t({ en: "Each estimate comes with its uncertainty. Practice narrows it; your plan already aims at the weakest link.", fr: "Chaque estimation vient avec son incertitude. La pratique la réduit ; votre plan vise déjà le maillon faible." })
                : t({ en: "Do the parts in any order, in one sitting or several. Your plan and readiness update as each part lands.", fr: "Faites les parties dans l’ordre voulu, en une ou plusieurs fois. Votre plan et votre préparation se mettent à jour après chaque partie." })}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-[12.5px] text-white/70">
              <span className="rounded-full bg-white/10 px-3 py-1">
                {doneCount}/4 {t({ en: "done", fr: "faites" })}
              </span>
              {!st.complete && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1">
                  <Clock size={12} /> ~{left} min {t({ en: "left", fr: "restantes" })}
                </span>
              )}
              {elapsed != null && elapsed > 0 && <span className="rounded-full bg-white/[0.06] px-3 py-1">{t({ en: `started ${elapsed} min ago`, fr: `commencé il y a ${elapsed} min` })}</span>}
            </div>
          </div>
          {/* radar of four */}
          <RadarFour st={st} targets={targets} />
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ORDER.map((o, i) => {
          const s = st.skills[o.skill];
          const isNext = next?.skill === o.skill;
          const wk = plan?.forecast?.[o.skill]?.weeks_to_target;
          return (
            <motion.div key={o.skill} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }}>
              <Link href={s.done ? (o.skill === "writing" || o.skill === "speaking" ? "/app/plan" : `/app/${o.skill === "listening" ? "listen" : "read"}`) : o.href} onClick={() => data.startDiagnostic()} className={cn("group relative flex h-full flex-col rounded-[22px] border p-5 transition", s.done ? "border-mint/30 bg-mint/[0.05]" : isNext ? "border-navy bg-white shadow-[0_20px_50px_-30px_rgba(20,33,61,0.8)]" : "border-navy/[0.07] bg-white hover:border-navy/25")}>
                <div className="flex items-center justify-between">
                  <span className={cn("grid h-11 w-11 place-items-center rounded-2xl text-white", s.done ? "bg-mint" : "bg-gradient-to-br from-navy to-teal")}>{s.done ? <Check size={20} strokeWidth={3} /> : <o.icon size={19} />}</span>
                  <span className="font-mono text-[11.5px] text-slate-ink">~{o.min} min</span>
                </div>
                <div className="mt-4 font-semibold text-navy">{t(SKILL_LABEL[o.skill])}</div>
                <div className="text-[12.5px] text-slate-ink">{t(o.what)}</div>
                <div className="mt-auto pt-4">
                  {s.done && s.nclc != null ? (
                    <div>
                      <span className="font-display text-3xl text-navy">{s.nclc.toFixed(1)}</span>
                      <span className="ml-1.5 text-[12.5px] text-slate-ink">± {s.sd?.toFixed(1)}</span>
                      {wk != null && <div className="text-[12px] text-slate-ink">{wk === 0 ? t({ en: "at target", fr: "au niveau visé" }) : t({ en: `~${wk} wk to target`, fr: `~${wk} sem. pour l’objectif` })}</div>}
                    </div>
                  ) : (
                    <span className={cn("inline-flex items-center gap-1 text-[13px] font-semibold", isNext ? "text-maple" : "text-teal")}>
                      {isNext ? t({ en: "Start here", fr: "Commencer ici" }) : t({ en: "Start", fr: "Commencer" })} <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
                    </span>
                  )}
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {st.complete && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <ReadinessCard />
          <section className="rounded-[24px] border border-navy/[0.06] bg-white p-5">
            <h3 className="font-semibold text-navy">{t({ en: "What happens next", fr: "La suite" })}</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-ink">{plan ? t({ en: plan.rationale_en, fr: plan.rationale_fr }) : ""}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/app" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white">
                {t({ en: "Start today’s missions", fr: "Commencer les missions" })} <ArrowRight size={15} />
              </Link>
              <Link href="/app/plan" className="inline-flex h-11 items-center rounded-2xl border border-navy/10 px-5 text-[14px] font-semibold text-navy">
                {t({ en: "See the plan", fr: "Voir le plan" })}
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function RadarFour({ st, targets }: { st: DiagnosticStatus; targets: Record<Skill, number> }) {
  // a small 4-axis radar: estimate polygon vs target polygon (scale NCLC 2–12)
  const axes: Skill[] = ["listening", "reading", "writing", "speaking"];
  const c = 80;
  const r = (v: number) => (Math.max(2, Math.min(12, v)) - 2) / 10 * 66;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 2;
    return [c + Math.cos(a) * r(v), c + Math.sin(a) * r(v)];
  };
  const poly = (vals: number[]) => vals.map((v, i) => pt(i, v).join(",")).join(" ");
  const est = axes.map((s) => st.skills[s].nclc ?? 2);
  return (
    <svg viewBox="0 0 160 160" className="mx-auto h-44 w-44" aria-hidden>
      {[4, 7, 10].map((l) => (
        <polygon key={l} points={poly(axes.map(() => l))} fill="none" stroke="rgba(255,255,255,0.12)" strokeDasharray={l === 7 ? "3 3" : undefined} />
      ))}
      {axes.map((_, i) => {
        const [x, y] = pt(i, 12);
        return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,0.1)" />;
      })}
      <polygon points={poly(axes.map((s) => targets[s]))} fill="rgba(246,196,83,0.08)" stroke="#f6c453" strokeWidth="1.2" strokeDasharray="4 3" />
      <motion.polygon initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }} style={{ transformOrigin: "80px 80px" }} points={poly(est)} fill="rgba(95,212,244,0.25)" stroke="#5fd4f4" strokeWidth="2" />
      {axes.map((s, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 2;
        const [x, y] = [c + Math.cos(a) * 74, c + Math.sin(a) * 74];
        return (
          <text key={s} x={x} y={y + 3} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.6)" fontWeight="600">
            {SKILL_LABEL[s].code}
          </text>
        );
      })}
    </svg>
  );
}
