"use client";

import { AnimatePresence, animate, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { BRAND } from "@/lib/brand/artwork";
import { useI18n } from "@/lib/i18n";
import { MapleLeaf, MAPLE_PATH } from "./MapleLeaf";

/**
 * "Your path to 7": a short loop that tells the product story in brand colours only.
 * 1. The AI examiner asks a TEF-style question (blue bubble), the learner answers (red bubble), both typed live.
 * 2. A red route draws through the real stages (A1 → A2 → B1 → NCLC 7) with the Parlé 7 mark travelling along it.
 * 3. It lands on the maple leaf and a "Ready for PR" stamp comes down.
 * Loops every ~11 s only while on screen and the tab is visible; reduced motion shows the finished card.
 */
const CYCLE_MS = 11500;

// path passes exactly through the four checkpoints (segment joints), x always increasing
const CP = [
  { x: 42, y: 226, label: "A1" },
  { x: 176, y: 186, label: "A2" },
  { x: 310, y: 140, label: "B1" },
  { x: 448, y: 72, label: "NCLC 7" },
];
const ROUTE = `M${CP[0].x} ${CP[0].y} C 100 226, 118 186, ${CP[1].x} ${CP[1].y} S 262 140, ${CP[2].x} ${CP[2].y} S 392 72, ${CP[3].x} ${CP[3].y}`;

export function JourneyCard() {
  const reduce = !!useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { amount: 0.35 });
  const [cycle, setCycle] = useState(0);
  useEffect(() => {
    if (reduce || !inView) return;
    const id = setInterval(() => {
      if (!document.hidden) setCycle((c) => c + 1);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, [reduce, inView]);
  return (
    <div ref={box} className="relative" data-testid="journey-card">
      <AnimatePresence mode="wait">
        <motion.div key={cycle} initial={cycle ? { opacity: 0 } : false} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          <Scene play={inView || reduce} still={reduce} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

type Phase = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

function Scene({ play, still }: { play: boolean; still: boolean }) {
  const { t } = useI18n();
  const [phase, setPhase] = useState<Phase>(still ? 7 : 0);
  const [passed, setPassed] = useState(still ? CP.length : 0);
  const progress = useMotionValue(still ? 1 : 0);
  const route = useRef<SVGPathElement>(null);
  const tx = useMotionValue(CP[0].x);
  const ty = useMotionValue(CP[0].y);
  const travellerT = useTransform([tx, ty], ([x, y]) => `translate(${x}px, ${y}px)`);

  // timeline (runs once per mount, when visible)
  useEffect(() => {
    if (still || !play) return;
    const at: [number, Phase][] = [
      [250, 1], // examiner typing
      [1050, 2], // examiner question
      [1900, 3], // learner typing
      [2700, 4], // learner answer
      [3100, 5], // route starts
    ];
    const ids = at.map(([ms, p]) => setTimeout(() => setPhase(p), ms));
    return () => ids.forEach(clearTimeout);
  }, [play, still]);

  useEffect(() => {
    if (phase !== 5) return;
    const ctl = animate(progress, 1, { duration: 3.4, ease: [0.65, 0, 0.35, 1], onComplete: () => setPhase(6) });
    return () => ctl.stop();
  }, [phase, progress]);
  useEffect(() => {
    if (phase !== 6) return;
    const id = setTimeout(() => setPhase(7), 420);
    return () => clearTimeout(id);
  }, [phase]);

  useMotionValueEvent(progress, "change", (v) => {
    const el = route.current;
    if (!el) return;
    const pt = el.getPointAtLength(el.getTotalLength() * v);
    tx.set(pt.x);
    ty.set(pt.y);
    const n = CP.filter((c) => pt.x >= c.x - 3).length;
    setPassed((p) => (p === n ? p : n));
  });
  // initial / still position
  useEffect(() => {
    const el = route.current;
    if (!el) return;
    const pt = el.getPointAtLength(el.getTotalLength() * progress.get());
    tx.set(pt.x);
    ty.set(pt.y);
  }, [progress, tx, ty]);

  const arrived = phase >= 6;
  return (
    <div className="relative rounded-[28px] border border-ink-900/10 bg-white p-5 shadow-[0_24px_60px_-28px_rgba(0,38,84,0.45)] sm:p-6" role="img" aria-label={t({ en: "Animation: the AI examiner asks a question in French, you answer, and your level climbs from A1 to NCLC 7, ready for Canadian PR.", fr: "Animation : l’examinateur IA pose une question en français, vous répondez, et votre niveau monte de A1 à NCLC 7, prêt pour la RP canadienne." })}>
      <div className="flex items-center justify-between gap-3" aria-hidden>
        <span className="whitespace-nowrap text-[14px] font-bold text-ink-900">{t({ en: "Your path to 7", fr: "Votre chemin vers 7" })}</span>
        <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-ink-900/[0.06] px-2.5 py-1 text-[12px] font-semibold text-ink-900 min-[370px]:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-maple-400" /> TEF · TCF Canada
        </span>
      </div>

      {/* the conversation */}
      <div className="mt-4 min-h-[124px] space-y-2.5 sm:min-h-[132px]" aria-hidden>
        <Bubble side="left" color={BRAND.frenchBlue} typing={phase === 1} show={phase >= 2} text="Pourquoi voulez-vous vivre au Canada ?" />
        <Bubble side="right" color="#D3121C" typing={phase === 3} show={phase >= 4} text="Pour travailler et bâtir ma vie ici." />
      </div>

      {/* the route through the stages */}
      <svg viewBox="0 30 500 240" className="mt-1 w-full overflow-visible" aria-hidden>
        <path d={ROUTE} fill="none" stroke={BRAND.frenchBlue} strokeOpacity={0.18} strokeWidth={4} strokeLinecap="round" strokeDasharray="2 12" />
        <motion.path ref={route} d={ROUTE} fill="none" stroke={BRAND.signalRed} strokeWidth={5} strokeLinecap="round" style={{ pathLength: progress }} />
        {CP.slice(0, 3).map((c, i) => {
          const on = passed > i;
          return (
            <g key={c.label}>
              <motion.circle cx={c.x} cy={c.y} r={11} initial={false} animate={{ fill: on ? BRAND.frenchBlue : "#ffffff", scale: on ? [1, 1.35, 1] : 1 }} transition={{ duration: 0.45 }} stroke={BRAND.frenchBlue} strokeWidth={3} style={{ transformOrigin: `${c.x}px ${c.y}px` }} />
              {on && <motion.path d={`M${c.x - 4.5} ${c.y} l3.2 3.4 l6 -6.6`} fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} />}
              <text x={c.x} y={c.y + 34} textAnchor="middle" fontSize={17} fontWeight={700} fill={on ? BRAND.frenchBlue : "#6b7896"} style={{ fontFamily: "var(--font-quicksand), sans-serif" }}>
                {c.label}
              </text>
            </g>
          );
        })}
        {/* destination: the maple leaf */}
        <motion.g style={{ transformOrigin: `${CP[3].x}px ${CP[3].y}px` }} initial={false} animate={arrived ? { scale: [1, 1.28, 1], rotate: [0, -8, 0] } : { scale: 1 }} transition={{ duration: 0.55 }}>
          <circle cx={CP[3].x} cy={CP[3].y} r={30} fill={arrived ? BRAND.signalRed : "#fff"} stroke={BRAND.signalRed} strokeWidth={3} style={{ transition: "fill .3s" }} />
          <path d={MAPLE_PATH} transform={`translate(${CP[3].x - 17} ${CP[3].y - 18}) scale(0.34)`} fill={arrived ? "#fff" : BRAND.signalRed} style={{ transition: "fill .3s" }} />
        </motion.g>
        <text x={CP[3].x} y={CP[3].y + 54} textAnchor="middle" fontSize={17} fontWeight={700} fill={arrived ? BRAND.signalRed : "#6b7896"} style={{ fontFamily: "var(--font-quicksand), sans-serif" }}>
          NCLC 7
        </text>
        {/* the traveller: the Parlé 7 mark */}
        {!arrived && (
          <motion.g style={{ transform: travellerT }}>
            <circle r={19} cx={0} cy={0} fill="#fff" stroke={BRAND.frenchBlue} strokeOpacity={0.15} strokeWidth={2} />
            <foreignObject x={-14} y={-10} width={28} height={20}>
              <LogoMark className="h-5 w-7" />
            </foreignObject>
          </motion.g>
        )}
      </svg>

      {/* the stamp */}
      <AnimatePresence>
        {phase >= 7 && (
          <motion.div
            className="pointer-events-none absolute -bottom-7 right-3 sm:-right-5"
            initial={still ? false : { opacity: 0, scale: 1.9, rotate: -22 }}
            animate={{ opacity: 1, scale: 1, rotate: -9 }}
            transition={{ type: "spring", stiffness: 420, damping: 18 }}
            data-testid="pr-stamp"
            aria-hidden
          >
            <div className="rounded-2xl border-[3px] border-maple-400 bg-white p-1 shadow-[0_10px_30px_-12px_rgba(249,29,39,0.55)]">
              <div className="flex items-center gap-2 rounded-xl border-2 border-dashed border-maple-400/70 px-3.5 py-2 text-maple">
                <MapleLeaf className="h-6 w-6" color={BRAND.signalRed} />
                <span className="leading-tight">
                  <span className="block text-[17px] font-bold">{t({ en: "Ready for PR", fr: "Prêt pour la RP" })}</span>
                  <span className="block text-[12.5px] font-semibold text-ink-900/80">NCLC 7 · 4/4</span>
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Bubble({ side, color, typing, show, text }: { side: "left" | "right"; color: string; typing: boolean; show: boolean; text: string }) {
  const left = side === "left";
  return (
    <div className={left ? "flex justify-start" : "flex justify-end"}>
      <AnimatePresence mode="wait" initial={false}>
        {typing && (
          <motion.div key="dots" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className={`flex gap-1 rounded-[20px] px-4 py-3.5 ${left ? "rounded-bl-md" : "rounded-br-md"}`} style={{ background: color }}>
            {[0, 1, 2].map((i) => (
              <motion.span key={i} className="h-2 w-2 rounded-full bg-white" animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.14 }} />
            ))}
          </motion.div>
        )}
        {show && (
          <motion.p
            key="text"
            initial={{ opacity: 0, y: 10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-[15px] font-semibold leading-snug text-white sm:text-[16px] ${left ? "rounded-bl-md" : "rounded-br-md"}`}
            style={{ background: color, transformOrigin: left ? "bottom left" : "bottom right" }}
            lang="fr"
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
