"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Mic, ShieldCheck, Sparkles } from "lucide-react";
import { Aurora } from "@/components/fx/Aurora";
import { Magnetic } from "@/components/fx/Magnetic";
import { SevenMeter, type Levels } from "@/components/ui/SevenMeter";
import { useI18n } from "@/lib/i18n";
import { readiness } from "@/lib/core/readiness";

// Illustrative journey for the hero animation (not real user data).
const JOURNEY: { week: number; levels: Levels }[] = [
  { week: 1, levels: { listening: { mean: 6.4, sd: 0.7 }, reading: { mean: 6.9, sd: 0.7 }, writing: { mean: 5.6, sd: 0.8 }, speaking: { mean: 5.2, sd: 0.9 } } },
  { week: 6, levels: { listening: { mean: 7.0, sd: 0.5 }, reading: { mean: 7.4, sd: 0.5 }, writing: { mean: 6.5, sd: 0.6 }, speaking: { mean: 6.2, sd: 0.6 } } },
  { week: 11, levels: { listening: { mean: 7.6, sd: 0.4 }, reading: { mean: 7.9, sd: 0.4 }, writing: { mean: 7.4, sd: 0.4 }, speaking: { mean: 7.3, sd: 0.4 } } },
];

export function Hero() {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const cardY = useTransform(scrollYProgress, [0, 1], [0, 140]);
  const cardRotate = useTransform(scrollYProgress, [0, 1], [0, -4]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % JOURNEY.length), 3800);
    return () => clearInterval(id);
  }, []);
  const j = JOURNEY[step];
  const r = readiness(j.levels);

  return (
    <section ref={ref} className="grain relative isolate overflow-hidden bg-ink-900 pb-24 pt-32 text-white sm:pb-32 sm:pt-40">
      <Aurora />
      <div className="grid-lines absolute inset-0" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink-900" aria-hidden />

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]">
        <motion.div style={{ y: textY, opacity: fade }}>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.7 }}
            className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[12.5px] text-white/80"
          >
            <span className="rounded-full bg-maple px-2 py-0.5 text-[11px] font-semibold text-white">TEF · TCF</span>
            {t({ en: "AI exam coach for NCLC 7 in Canada", fr: "Coach d’examen IA pour le NCLC 7 au Canada" })}
          </motion.div>

          <h1 className="mt-7 text-[clamp(2.6rem,7vw,5.4rem)] font-semibold leading-[0.95] tracking-[-0.035em]">
            <HeroLine text={t({ en: "Your shortest path", fr: "Votre chemin le plus court" })} delay={0.3} />
            <HeroLine text={t({ en: "to", fr: "vers le" })} delay={0.45} />
            <motion.span
              initial={{ opacity: 0, scale: 0.9, filter: "blur(12px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ delay: 0.75, duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="text-gradient-maple inline-block pr-3 font-display text-[1.18em] font-normal italic leading-[0.9]"
            >
              NCLC 7.
            </motion.span>
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.85, duration: 0.8 }}
            className="mt-4 text-[clamp(1.25rem,2.4vw,1.7rem)] font-semibold tracking-[-0.02em] text-white"
            data-testid="hero-pr"
          >
            {t({ en: "Your path to Canadian PR.", fr: "Votre chemin vers la RP canadienne." })}
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.8 }}
            className="mt-7 max-w-xl text-[17px] leading-relaxed text-white/65"
          >
            {t({
              en: "Find your French level in 3 minutes. Practise at your level with an AI examiner. Know when to book.",
              fr: "Connaissez votre niveau de français en 3 minutes. Pratiquez à votre niveau avec un examinateur IA. Sachez quand réserver.",
            })}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.05, duration: 0.8 }}
            className="mt-9 flex flex-wrap items-center gap-3"
          >
            <Magnetic>
              <Link
                href="/sign-in?mode=signup"
                className="ring-conic group inline-flex items-center gap-2 rounded-full bg-maple px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_12px_40px_-8px_rgba(200,16,46,0.8)] transition hover:bg-maple-400"
              >
                {t({ en: "Find my gap — free", fr: "Mesurer mon écart" })}
                <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </Magnetic>
            <a href="#weakest-link" className="inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-[15px] text-white/75 transition hover:text-white">
              {t({ en: "See how readiness works", fr: "Comprendre la préparation" })}
            </a>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }} className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-[13px] text-white/50">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={15} className="text-aqua" />
              {t({ en: "Privacy-first · Law 25", fr: "Confidentialité d’abord · Loi 25" })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={15} className="text-gold" />
              {t({ en: "Every score shows its margin", fr: "Chaque note affiche sa marge" })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mic size={15} className="text-maple-300" />
              {t({ en: "Québécois, Acadian & European accents", fr: "Accents québécois, acadien et européen" })}
            </span>
          </motion.div>
        </motion.div>

        {/* Floating Level meter card */}
        <motion.div style={{ y: cardY, rotate: cardRotate }} className="relative">
          <motion.div
            initial={{ opacity: 0, y: 60, rotateX: 18 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ delay: 0.5, duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformPerspective: 1200 }}
            className="glass relative rounded-[28px] p-5 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.7)] sm:p-7"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">Level meter</div>
                <div className="mt-1 text-lg font-semibold">
                  {t({ en: "Week", fr: "Semaine" })}{" "}
                  <motion.span key={j.week} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="inline-block tabular-nums">
                    {j.week}
                  </motion.span>
                </div>
              </div>
              <ReadinessDial value={r} />
            </div>
            <SevenMeter levels={j.levels} dark animateKey={step} />
            <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/[0.05] px-4 py-3 text-[13px]">
              <span className="text-white/60">{t({ en: "Illustrative learner journey", fr: "Parcours d’apprenant illustratif" })}</span>
              <div className="flex gap-1.5">
                {JOURNEY.map((_, i) => (
                  <button
                    key={i}
                    aria-label={`Week ${JOURNEY[i].week}`}
                    onClick={() => setStep(i)}
                    className={`h-1.5 rounded-full transition-all duration-500 ${i === step ? "w-6 bg-white" : "w-1.5 bg-white/30"}`}
                  />
                ))}
              </div>
            </div>
          </motion.div>

          {/* Floating chips */}
          <motion.div
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 1.4, duration: 0.9 }}
            className="glass absolute -top-20 right-6 hidden max-w-[250px] animate-float rounded-2xl px-4 py-3 text-[12.5px] shadow-2xl sm:block lg:-right-8"
          >
            <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-aqua">
              <Mic size={12} /> AI examiner
            </div>
            <span className="text-white/85">«&nbsp;D’accord, mais pourquoi ce serait mieux pour la ville&nbsp;?&nbsp;»</span>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 1.7, duration: 0.9 }}
            style={{ animationDelay: "-3s" }}
            className="glass absolute -bottom-10 -left-2 hidden animate-float rounded-2xl px-4 py-3 shadow-2xl sm:block lg:-left-10"
          >
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-gold">Top fix</div>
            <div className="mt-0.5 text-[13px] text-white/85">
              <span className="text-maple-300 line-through decoration-maple-400/70">je suis allé</span> → <span className="text-mint">j’y suis allée</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

function HeroLine({ text, delay }: { text: string; delay: number }) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span className="block" initial={{ y: "105%" }} animate={{ y: "0%" }} transition={{ delay, duration: 1, ease: [0.16, 1, 0.3, 1] }}>
        {text}
      </motion.span>
    </span>
  );
}

function ReadinessDial({ value }: { value: number }) {
  const { t } = useI18n();
  const R = 26;
  const C = 2 * Math.PI * R;
  const color = value >= 0.8 ? "#34d399" : value >= 0.6 ? "#f6c453" : "#ff4458";
  return (
    <div className="flex items-center gap-3">
      <div className="text-right">
        <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/45">{t({ en: "Readiness", fr: "Préparation" })}</div>
        <motion.div key={Math.round(value * 100)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[11px]" style={{ color }}>
          {value >= 0.8 ? t({ en: "Ready to book", fr: "Prêt à réserver" }) : value >= 0.6 ? t({ en: "Close", fr: "Presque" }) : t({ en: "Not yet", fr: "Pas encore" })}
        </motion.div>
      </div>
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
          <circle cx="32" cy="32" r={R} stroke="rgba(255,255,255,0.1)" strokeWidth="5" fill="none" />
          <motion.circle
            cx="32"
            cy="32"
            r={R}
            stroke={color}
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={C}
            animate={{ strokeDashoffset: C * (1 - value), stroke: color }}
            initial={{ strokeDashoffset: C }}
            transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ filter: `drop-shadow(0 0 6px ${color})` }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center font-mono text-[13px] font-semibold tabular-nums">{Math.round(value * 100)}%</div>
      </div>
    </div>
  );
}
