"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Mic, Timer } from "lucide-react";
import { Reveal, WordsReveal } from "@/components/fx/Reveal";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

// Original practice dialogue in the public TEF "Section B" format (persuade a sceptical friend).
const SCRIPT: { who: "examiner" | "learner"; text: string }[] = [
  { who: "examiner", text: "Un club de vélo en ville ? Franchement, je ne vois pas l’intérêt. Il pleut la moitié de l’année." },
  { who: "learner", text: "Je comprends, mais justement : le club prête des vêtements imperméables, et on roule ensemble le week-end." },
  { who: "examiner", text: "D’accord, mais ça coûte combien ? Je n’ai pas envie de payer pour transpirer." },
  { who: "learner", text: "L’inscription est gratuite le premier mois. En plus, tu économiserais sur l’essence pour aller au travail." },
  { who: "examiner", text: "Hmm… bon, c’est un argument. Et si je n’aime pas, je peux arrêter ?" },
];

export function ExaminerShowcase() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-120px" });
  const [n, setN] = useState(0);
  const [pressure, setPressure] = useState(3);

  useEffect(() => {
    if (!inView) return;
    if (n >= SCRIPT.length) {
      const reset = setTimeout(() => setN(0), 4200);
      return () => clearTimeout(reset);
    }
    const id = setTimeout(() => setN((x) => x + 1), n === 0 ? 250 : 2100);
    return () => clearTimeout(id);
  }, [inView, n]);

  const speaking = n < SCRIPT.length && n > 0 ? SCRIPT[n - 1].who : null;

  return (
    <section id="examiner" className="relative overflow-hidden bg-light py-28 sm:py-36">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <Reveal>
            <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-teal">{t({ en: "AI examiner", fr: "Examinateur jumeau" })}</span>
          </Reveal>
          <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-navy">
            <WordsReveal text={t({ en: "Practise with an examiner", fr: "Pratiquez avec un examinateur" })} />{" "}
            <span className="font-display font-normal italic text-teal">
              <WordsReveal text={t({ en: "who pushes back.", fr: "qui vous contredit." })} delay={0.3} />
            </span>
          </h2>
          <Reveal delay={0.15}>
            <p className="mt-5 text-[17px] leading-relaxed text-slate-ink">
              {t({
                en: "Exact TEF and TCF speaking formats. The examiner raises objections, concedes only to good arguments, and you can turn the pressure down whenever you need to.",
                fr: "Formats oraux exacts du TEF et du TCF. L’examinateur soulève des objections, ne cède qu’aux bons arguments, et vous pouvez baisser la pression quand vous le voulez.",
              })}
            </p>
          </Reveal>

          <Reveal delay={0.25} className="mt-8 rounded-2xl border border-navy/[0.07] bg-white p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-navy">{t({ en: "Pressure level", fr: "Niveau de pression" })}</span>
              <span className="font-mono text-slate-ink">{pressure}/5</span>
            </div>
            <div className="mt-3 flex gap-1.5">
              {[1, 2, 3, 4, 5].map((p) => (
                <button
                  key={p}
                  onClick={() => setPressure(p)}
                  aria-label={`Pressure ${p}`}
                  className={cn(
                    "h-9 flex-1 rounded-lg transition-all duration-300",
                    p <= pressure ? (pressure <= 2 ? "bg-mint" : pressure >= 4 ? "bg-maple" : "bg-gold") : "bg-navy/[0.06] hover:bg-navy/10",
                  )}
                />
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={pressure <= 2 ? "c" : pressure >= 4 ? "h" : "m"} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="mt-3 text-[13px] text-slate-ink">
                {pressure <= 2
                  ? t({ en: "Calm practice — warm persona, no timer, no interruptions, scoring optional.", fr: "Pratique sans stress — ton chaleureux, sans minuterie ni interruption, note facultative." })
                  : pressure >= 4
                    ? t({ en: "Exam pressure — brisk pace, stronger objections, interruptions.", fr: "Pression d’examen — rythme soutenu, objections fortes, interruptions." })
                    : t({ en: "Balanced — realistic objections at a natural pace.", fr: "Équilibré — objections réalistes à un rythme naturel." })}
              </motion.p>
            </AnimatePresence>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div ref={ref} className="relative overflow-hidden rounded-[30px] bg-ink-900 p-4 text-white shadow-[0_40px_100px_-30px_rgba(20,33,61,0.6)] sm:p-6">
            <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-maple/30 blur-3xl" aria-hidden />
            <div className="relative flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-teal-400 to-navy-600 font-display text-xl italic">É</div>
                  {speaking === "examiner" && <span className="absolute inset-0 rounded-full border-2 border-aqua animate-pulse-ring" />}
                </div>
                <div>
                  <div className="text-sm font-semibold">Élise · {t({ en: "AI examiner", fr: "examinatrice IA" })}</div>
                  <div className="text-[12px] text-white/50">TEF Canada · Expression orale · Section B</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-white/[0.07] px-3 py-1.5 font-mono text-[12px] text-white/75">
                <Timer size={13} /> 07:42
              </div>
            </div>

            <div className="relative flex h-[380px] flex-col justify-end gap-3 overflow-hidden py-5 sm:h-[400px]">
              <AnimatePresence initial={false}>
                {SCRIPT.slice(0, n).map((m, i) => (
                  <motion.div
                    key={i}
                    layout
                    initial={{ opacity: 0, y: 24, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 26 }}
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-3 text-[14px] leading-relaxed",
                      m.who === "examiner" ? "self-start rounded-bl-md bg-white/[0.08] text-white/90" : "self-end rounded-br-md bg-gradient-to-br from-maple to-maple-400 text-white",
                    )}
                  >
                    {m.text}
                  </motion.div>
                ))}
              </AnimatePresence>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-ink-900 to-transparent" />
            </div>

            <div className="relative flex items-center gap-4 rounded-2xl bg-white/[0.05] p-3">
              <div className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-full transition-colors", speaking === "learner" ? "bg-maple" : "bg-white/10")}>
                <Mic size={20} />
              </div>
              <div className="flex h-10 flex-1 items-center gap-[3px] overflow-hidden">
                {Array.from({ length: 48 }).map((_, i) => (
                  <motion.span
                    key={i}
                    className={cn("w-[3px] shrink-0 rounded-full", speaking === "learner" ? "bg-maple-300" : speaking === "examiner" ? "bg-aqua" : "bg-white/20")}
                    animate={{ height: speaking ? [4, 6 + ((i * 53) % 30), 4] : 4 }}
                    transition={{ duration: 0.7 + (i % 4) * 0.12, repeat: speaking ? Infinity : 0, delay: i * 0.02 }}
                  />
                ))}
              </div>
              <span className="hidden font-mono text-[11px] text-white/40 sm:block">fr-CA</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
