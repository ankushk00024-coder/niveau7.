"use client";

import { motion } from "motion/react";
import { BarChart3, Compass, Flame, Gauge, Mic, PenLine, Radar, ShieldCheck, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Reveal, WordsReveal } from "@/components/fx/Reveal";
import { SpotlightCard } from "@/components/fx/Spotlight";
import { useI18n, type Bi } from "@/lib/i18n";
import { cn } from "@/lib/cn";

type Card = { layer: Bi; title: Bi; body: Bi; icon: ReactNode; className?: string; visual?: ReactNode; accent: string };

export function Method() {
  const { t } = useI18n();
  const cards: Card[] = [
    {
      layer: { en: "01 · Measure", fr: "01 · Mesurer" },
      title: { en: "Gap Radar", fr: "Radar d’écart" },
      body: { en: "A 25-minute adaptive diagnostic across all four skills — every estimate comes with an honest margin.", fr: "Un diagnostic adaptatif de 25 minutes sur les quatre compétences — chaque estimation affiche une marge honnête." },
      icon: <Radar size={18} />,
      className: "md:col-span-2",
      visual: <RadarVisual />,
      accent: "rgba(95,212,244,0.16)",
    },
    {
      layer: { en: "02 · Train", fr: "02 · S’entraîner" },
      title: { en: "Examiner Twin", fr: "Examinateur jumeau" },
      body: { en: "Live speaking practice in exact TEF and TCF formats, with an examiner who pushes back.", fr: "Pratique orale en direct, aux formats exacts du TEF et du TCF, avec un examinateur qui réplique." },
      icon: <Mic size={18} />,
      visual: <WaveVisual />,
      accent: "rgba(255,68,88,0.18)",
    },
    {
      layer: { en: "02 · Train", fr: "02 · S’entraîner" },
      title: { en: "Writing X-Ray", fr: "Radiographie écrite" },
      body: { en: "Three AI graders and a judge score your essay. You get one Top Fix and a minimal rewrite.", fr: "Trois correcteurs IA et un juge notent votre texte. Vous recevez une seule correction prioritaire et une réécriture minimale." },
      icon: <PenLine size={18} />,
      visual: <XRayVisual />,
      accent: "rgba(246,196,83,0.16)",
    },
    {
      layer: { en: "03 · Strategise", fr: "03 · Planifier" },
      title: { en: "Weakest-Link Planner", fr: "Plan du maillon faible" },
      body: { en: "Daily missions weighted to the skill that’s holding you back, honouring your real hours.", fr: "Des missions quotidiennes orientées vers la compétence qui vous retient, selon vos vraies heures." },
      icon: <Compass size={18} />,
      visual: <PlanVisual />,
      accent: "rgba(52,211,153,0.15)",
    },
    {
      layer: { en: "03 · Strategise", fr: "03 · Planifier" },
      title: { en: "CRS Impact Panel", fr: "Impact sur le SCG" },
      body: { en: "See what NCLC 7 is worth to your Express Entry profile — informational, never advice.", fr: "Voyez ce que vaut le NCLC 7 pour votre profil Entrée express — à titre indicatif, jamais un conseil." },
      icon: <BarChart3 size={18} />,
      visual: <CrsVisual />,
      accent: "rgba(95,212,244,0.14)",
    },
    {
      layer: { en: "04 · Engage", fr: "04 · S’engager" },
      title: { en: "Mastery Streak", fr: "Série de maîtrise" },
      body: { en: "Counts effortful minutes on your weakest skill, not app opens. Rest days never break it.", fr: "Compte les minutes d’effort sur votre point faible, pas les ouvertures. Les jours de repos ne la cassent jamais." },
      icon: <Flame size={18} />,
      visual: <StreakVisual />,
      accent: "rgba(255,68,88,0.16)",
    },
    {
      layer: { en: "04 · Engage", fr: "04 · S’engager" },
      title: { en: "Squads", fr: "Escouades" },
      body: { en: "Matched with 4–6 people sitting the exam when you are.", fr: "Jumelé avec 4 à 6 personnes qui passent l’examen en même temps que vous." },
      icon: <Users size={18} />,
      visual: <SquadVisual />,
      accent: "rgba(246,196,83,0.14)",
    },
    {
      layer: { en: "05 · Trust", fr: "05 · Confiance" },
      title: { en: "Calibrated against examiners", fr: "Calibré sur des examinateurs" },
      body: { en: "Our scores are checked against certified examiners and real results — and we publish how accurate we are.", fr: "Nos notes sont vérifiées par des examinateurs certifiés et de vrais résultats — et nous publions notre précision." },
      icon: <ShieldCheck size={18} />,
      className: "md:col-span-2",
      visual: <CalibrationVisual />,
      accent: "rgba(52,211,153,0.14)",
    },
  ];

  return (
    <section id="method" className="grain relative overflow-hidden bg-ink-900 py-28 text-white sm:py-36">
      <div className="absolute left-1/2 top-0 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-teal/25 blur-[140px]" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Reveal>
              <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-aqua">{t({ en: "Not a French course", fr: "Pas un cours de français" })}</span>
            </Reveal>
            <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              <WordsReveal text={t({ en: "An exam coach with", fr: "Un coach d’examen avec" })} />{" "}
              <span className="font-display font-normal italic text-gold">
                <WordsReveal text={t({ en: "one job.", fr: "une seule mission." })} delay={0.25} />
              </span>
            </h2>
          </div>
          <Reveal delay={0.2}>
            <p className="max-w-sm text-[15px] leading-relaxed text-white/60">
              {t({
                en: "Measure the gap, train the weakest skill, plan the shortest route — and keep going because the progress is real.",
                fr: "Mesurer l’écart, entraîner la compétence la plus faible, planifier le trajet le plus court — et continuer parce que les progrès sont réels.",
              })}
            </p>
          </Reveal>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          {cards.map((c, i) => (
            <Reveal key={i} delay={(i % 3) * 0.08} className={c.className}>
              <SpotlightCard color={c.accent} className="h-full rounded-[24px] border border-white/[0.08] bg-white/[0.03] transition-colors duration-500 hover:border-white/15">
                <div className="relative flex h-full flex-col p-6">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">{t(c.layer)}</span>
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.06] text-white/80">{c.icon}</span>
                  </div>
                  <div className="my-6 flex min-h-[120px] items-center justify-center">{c.visual}</div>
                  <h3 className="text-xl font-semibold tracking-tight">{t(c.title)}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/60">{t(c.body)}</p>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────── mini visuals ───────────── */

function RadarVisual() {
  const { t } = useI18n();
  const pts = [
    [0.78, 0.86, 0.6, 0.5],
    [0.9, 0.92, 0.84, 0.82],
  ];
  const toPath = (v: number[]) => {
    const c = 70;
    const coords = v.map((r, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 2;
      return [c + Math.cos(a) * r * 60, c + Math.sin(a) * r * 60];
    });
    return "M" + coords.map((p) => p.join(",")).join("L") + "Z";
  };
  return (
    <div className="flex w-full items-center justify-center gap-8">
      <svg viewBox="-12 -12 164 164" className="h-40 w-40">
        {[0.25, 0.5, 0.75, 1].map((r) => (
          <rect key={r} x={70 - 60 * r} y={70 - 60 * r} width={120 * r} height={120 * r} transform="rotate(45 70 70)" fill="none" stroke="rgba(255,255,255,0.08)" />
        ))}
        <motion.path
          d={toPath(pts[1])}
          fill="rgba(52,211,153,0.10)"
          stroke="#34d399"
          strokeDasharray="4 4"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.6 }}
        />
        <motion.path
          d={toPath(pts[0])}
          fill="rgba(255,68,88,0.18)"
          stroke="#ff4458"
          strokeWidth="2"
          initial={{ pathLength: 0, opacity: 0 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.4, delay: 0.3 }}
        />
        <motion.circle cx="70" cy="70" r="66" fill="none" stroke="rgba(95,212,244,0.5)" strokeWidth="1" initial={{ scale: 0.2, opacity: 1 }} animate={{ scale: 1.1, opacity: 0 }} transition={{ duration: 2.6, repeat: Infinity }} style={{ transformOrigin: "70px 70px" }} />
        {["CO", "CE", "EE", "EO"].map((l, i) => {
          const a = -Math.PI / 2 + (i * Math.PI) / 2;
          return (
            <text key={l} x={70 + Math.cos(a) * 68} y={70 + Math.sin(a) * 68 + 3} fill="rgba(255,255,255,0.5)" fontSize="8" textAnchor="middle" fontFamily="monospace">
              {l}
            </text>
          );
        })}
      </svg>
      <div className="hidden space-y-2 text-[12px] sm:block">
        <div className="flex items-center gap-2 text-white/70">
          <span className="h-2 w-2 rounded-full bg-maple-400" /> {t({ en: "Now", fr: "Actuel" })} · 5.2 – 6.9
        </div>
        <div className="flex items-center gap-2 text-white/70">
          <span className="h-2 w-2 rounded-full bg-mint" /> {t({ en: "Target", fr: "Cible" })} · 7.0+
        </div>
      </div>
    </div>
  );
}

function WaveVisual() {
  return (
    <div className="flex h-16 items-center gap-[3px]">
      {Array.from({ length: 28 }).map((_, i) => (
        <motion.span
          key={i}
          className="w-[4px] rounded-full bg-gradient-to-t from-maple to-maple-300"
          animate={{ height: [8, 14 + ((i * 37) % 44), 8] }}
          transition={{ duration: 0.9 + (i % 5) * 0.15, repeat: Infinity, ease: "easeInOut", delay: i * 0.04 }}
        />
      ))}
    </div>
  );
}

function XRayVisual() {
  return (
    <div className="w-full rounded-xl bg-white/[0.04] p-3.5 font-mono text-[11.5px] leading-6 text-white/70">
      Hier, je <motion.span initial={{ backgroundColor: "rgba(255,68,88,0)" }} whileInView={{ backgroundColor: "rgba(255,68,88,0.28)" }} viewport={{ once: true }} transition={{ delay: 0.6 }} className="rounded px-0.5 text-maple-300">suis allé</motion.span> au marché
      <br />
      <motion.span initial={{ backgroundColor: "rgba(52,211,153,0)" }} whileInView={{ backgroundColor: "rgba(52,211,153,0.2)" }} viewport={{ once: true }} transition={{ delay: 1 }} className="rounded px-0.5 text-mint">
        Cependant
      </motion.span>
      , il faisait froid…
    </div>
  );
}

function PlanVisual() {
  const days = ["L", "M", "M", "J", "V", "S", "D"];
  const fill = [3, 2, 3, 0, 2, 3, 0];
  return (
    <div className="flex gap-2">
      {days.map((d, i) => (
        <div key={i} className="flex flex-col items-center gap-1.5">
          <div className="flex h-16 w-5 flex-col-reverse gap-1">
            {Array.from({ length: fill[i] }).map((_, k) => (
              <motion.span
                key={k}
                initial={{ scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 + k * 0.1 }}
                className={cn("h-4 origin-bottom rounded", k === 0 ? "bg-maple-400" : "bg-teal-400/70")}
              />
            ))}
            {fill[i] === 0 && <span className="h-4 rounded border border-dashed border-white/20" />}
          </div>
          <span className="font-mono text-[10px] text-white/40">{d}</span>
        </div>
      ))}
    </div>
  );
}

function CrsVisual() {
  return (
    <div className="flex items-end gap-3">
      <div className="text-right">
        <div className="font-mono text-[11px] text-white/40">CRS</div>
        <div className="font-mono text-2xl text-white/50">462</div>
      </div>
      <motion.div initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.4 }} className="mb-1 text-white/40">
        →
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.7 }}>
        <div className="font-mono text-[11px] text-mint">+ French</div>
        <div className="font-mono text-4xl font-semibold text-white">
          5<span className="text-mint">36</span>
        </div>
      </motion.div>
    </div>
  );
}

function StreakVisual() {
  const q = [1, 1, 0.4, 1, 2, 1, 1, 1, 2, 1, 1, 1, 0.4, 1];
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {q.map((v, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, scale: 0.4 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.04 }}
          className={cn("h-5 w-5 rounded-md", v === 2 ? "border border-dashed border-white/30" : v === 1 ? "bg-gradient-to-br from-maple-400 to-gold" : "bg-white/10")}
          title={v === 2 ? "rest day" : undefined}
        />
      ))}
    </div>
  );
}

function SquadVisual() {
  const c = ["#ff4458", "#5fd4f4", "#f6c453", "#34d399", "#9b8cff"];
  return (
    <div className="flex -space-x-3">
      {c.map((col, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: -14 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.1 }}
          className="grid h-12 w-12 place-items-center rounded-full border-2 border-ink-900 text-sm font-semibold text-ink-900"
          style={{ background: col }}
        >
          {"AMKJS"[i]}
        </motion.div>
      ))}
    </div>
  );
}

function CalibrationVisual() {
  const pts = Array.from({ length: 22 }).map((_, i) => {
    const x = 4 + ((i * 7) % 60) / 10;
    const y = x + (Math.sin(i * 2.3) * 0.5);
    return { x, y };
  });
  return (
    <div className="flex w-full items-center gap-6">
      <svg viewBox="0 0 200 110" className="h-28 w-full max-w-sm">
        <line x1="10" y1="100" x2="190" y2="10" stroke="rgba(255,255,255,0.15)" strokeDasharray="3 3" />
        <motion.path d="M10 100 L190 10" stroke="rgba(52,211,153,0.25)" strokeWidth="22" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1.2 }} />
        {pts.map((p, i) => (
          <motion.circle
            key={i}
            cx={10 + ((p.x - 4) / 6) * 180}
            cy={100 - ((p.y - 4) / 6) * 90}
            r="3"
            fill="#34d399"
            initial={{ opacity: 0, scale: 0 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 + i * 0.03 }}
          />
        ))}
      </svg>
      <div className="hidden shrink-0 space-y-1 text-[12px] text-white/60 sm:block">
        <div>
          <span className="font-mono text-white">AI</span> vs <span className="font-mono text-white">{"examiner"}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Gauge size={13} className="text-mint" /> within ±1 NCLC
        </div>
      </div>
    </div>
  );
}
