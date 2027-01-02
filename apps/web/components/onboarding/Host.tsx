"use client";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export type Mood = "sleep" | "calm" | "curious" | "joy" | "wow" | "think";
const RED = "#F91D27";
const NAVY = "#002654";

/** A speech bubble body (the shape of our logo's bubbles): round, with a small tail. */
const BUBBLE = "M100 18c48 0 84 34 84 80s-36 80-84 80c-10 0-20-1.500-29-4.500L34 186c-5 1.600-9-2.800-7-7.600l9-24C23 140 16 121 16 98c0-46 36-80 84-80Z";

/** Soya: the red bubble of the logo, alive. The mouth follows the recorded voice; the eyes follow what the learner touches. */
export function Host({ mood, mouth, look = [0, 0], beat, size = 150, flip = false }: { mood: Mood; mouth?: () => number; look?: [number, number]; beat?: number | string; size?: number; flip?: boolean }) {
  const reduce = useReducedMotion();
  const ctl = useAnimationControls();
  const lips = useRef<SVGPathElement>(null);
  const tongue = useRef<SVGEllipseElement>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;

  useEffect(() => {
    if (beat === undefined || reduce) return;
    void ctl.start({ scaleX: [1, 1.14, 0.92, 1.04, 1], scaleY: [1, 0.82, 1.12, 0.97, 1], y: [0, 6, -20, 0, 0], transition: { duration: 0.62, times: [0, 0.2, 0.5, 0.78, 1], ease: "easeOut" } });
  }, [beat, ctl, reduce]);

  useEffect(() => {
    let raf = 0;
    let open = 0;
    const draw = () => {
      const m = moodRef.current;
      const rest = m === "joy" ? 0.75 : m === "wow" ? 0.55 : 0;
      const want = Math.max(mouth?.() ?? 0, rest);
      open += (want - open) * 0.38;
      const w = m === "wow" ? 11 : 24 - open * 5;
      const h = open * 27;
      const curve = m === "think" ? 0 : m === "sleep" ? 3 : 11;
      // upper lip stays nearly flat while the jaw drops
      lips.current?.setAttribute("d", `M${100 - w} 120 Q100 ${120 + curve * (1 - open)} ${100 + w} 120 Q${100 + w * 0.7} ${120 + curve + h} 100 ${120 + curve + h} Q${100 - w * 0.7} ${120 + curve + h} ${100 - w} 120Z`);
      if (tongue.current) {
        tongue.current.setAttribute("cy", String(120 + curve + h - 4));
        tongue.current.setAttribute("opacity", open > 0.45 ? "1" : "0");
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mouth]);

  const arcs = mood === "joy" || mood === "sleep";
  return (
    <motion.div animate={ctl} style={{ width: size, height: size, transformOrigin: "50% 92%" }} aria-hidden>
      <motion.svg viewBox="0 0 200 200" width={size} height={size} overflow="visible" animate={reduce ? undefined : mood === "sleep" ? { scaleY: [1, 1.035, 1] } : { y: [0, -4, 0], rotate: mood === "think" ? [-5, -2, -5] : [-1.5, 1.5, -1.5] }} transition={{ duration: mood === "sleep" ? 3.4 : 3, repeat: Infinity, ease: "easeInOut" }} style={{ transformOrigin: "50% 92%" }}>
        <g transform={flip ? "translate(200 0) scale(-1 1)" : undefined}>
          <path d={BUBBLE} fill={RED} />
        </g>
        <motion.g animate={{ x: look[0] * 9, y: look[1] * 7 }} transition={{ type: "spring", stiffness: 260, damping: 20 }}>
          {arcs ? (
            <g fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round">
              <path d={mood === "joy" ? "M58 90c4-16 22-16 26 0" : "M58 86c4 12 22 12 26 0"} />
              <path d={mood === "joy" ? "M116 90c4-16 22-16 26 0" : "M116 86c4 12 22 12 26 0"} />
            </g>
          ) : (
            <g className={reduce ? undefined : "soya-blink"}>
              {[71, 129].map((x) => (
                <g key={x}>
                  {mood === "wow" ? <circle cx={x} cy={84} r={15} fill="#fff" /> : <rect x={x - 9} y={64} width={18} height={39} rx={9} fill="#fff" />}
                  <motion.circle cx={x} cy={mood === "wow" ? 84 : 86} r={mood === "wow" ? 7 : 6} fill={NAVY} animate={{ x: look[0] * 4, y: look[1] * 8 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} />
                </g>
              ))}
            </g>
          )}
          {(mood === "curious" || mood === "think") && <path d="M116 52c6-7 18-8 26-3" stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" />}
          <path ref={lips} fill={mood === "sleep" || mood === "think" ? "none" : "#fff"} stroke="#fff" strokeWidth={6} strokeLinejoin="round" />
          <ellipse ref={tongue} cx={100} cy={130} rx={9} ry={4} fill="#FF8A90" opacity={0} />
        </motion.g>
      </motion.svg>
    </motion.div>
  );
}

/** The learner: the blue bubble of the logo, with their name. */
export function You({ name, size = 84 }: { name: string; size?: number }) {
  const short = name.trim().slice(0, 10) || "…";
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} overflow="visible" aria-hidden>
      <g transform="translate(200 0) scale(-1 1)">
        <path d={BUBBLE} fill={NAVY} />
      </g>
      <text x={100} y={112} textAnchor="middle" fill="#fff" fontWeight={700} fontSize={Math.min(44, 250 / Math.max(4, short.length))} style={{ fontFamily: "var(--font-quicksand)" }}>
        {short}
      </text>
    </svg>
  );
}
