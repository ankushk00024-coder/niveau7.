"use client";

import { motion } from "motion/react";
import type { Persona } from "@/lib/types";
import { cn } from "@/lib/cn";

/**
 * Illustrated examiner (PRD: "illustrated, not a real person"). Geometric face in the persona's
 * hue; blinks idly, mouth and halo animate while speaking, eyes soften while listening.
 */
export function ExaminerAvatar({ persona, state, size = 168, className, responsive = false }: { persona: Persona; state: "idle" | "speaking" | "listening" | "thinking"; size?: number; className?: string; responsive?: boolean }) {
  const h = persona.hue;
  // realistic, diverse skin and hair per persona — never derived from the accent colour
  const LOOK: Record<string, { skin: string; hair: string }> = {
    elise: { skin: "#f1c9a5", hair: "#6b3f22" },
    marc: { skin: "#d9a77c", hair: "#2b211c" },
    nadia: { skin: "#c68863", hair: "#1f1612" },
    jp: { skin: "#eabf99", hair: "#8a5a2b" },
    amina: { skin: "#8d5a3b", hair: "#15100d" },
    luc: { skin: "#b97f57", hair: "#5b5551" },
  };
  const { skin, hair } = LOOK[persona.id] ?? { skin: "#d9a77c", hair: "#2b211c" };
  const bg1 = `hsl(${h} 70% 55%)`;
  const bg2 = `hsl(${(h + 40) % 360} 75% 40%)`;
  const speaking = state === "speaking";
  const hairShape = {
    elise: "M30 62 C30 30 60 18 80 18 C104 18 132 32 130 66 C128 60 118 46 100 44 C86 52 60 52 44 46 C36 52 32 58 30 62 Z",
    marc: "M34 56 C36 30 60 22 80 22 C102 22 126 30 126 56 C116 44 100 40 80 40 C60 40 44 44 34 56 Z",
    nadia: "M28 70 C26 30 58 16 80 16 C106 16 136 30 132 78 L126 108 C124 70 112 50 80 48 C50 50 36 70 34 108 Z",
    jp: "M32 58 C34 28 62 20 80 22 C100 20 128 28 128 58 C122 50 110 38 92 40 C78 46 58 40 44 44 C38 48 34 52 32 58 Z",
    amina: "M26 74 C22 32 54 14 80 14 C108 14 138 32 134 74 C130 56 118 40 80 40 C44 40 30 56 26 74 Z",
    luc: "M36 52 C40 32 60 26 80 26 C100 26 120 32 124 52 C110 46 96 44 80 44 C64 44 50 46 36 52 Z",
  }[persona.id] ?? "M34 56 C36 30 60 22 80 22 C102 22 126 30 126 56 Z";

  return (
    <div className={cn("relative", responsive && "h-28 w-28 sm:h-40 sm:w-40 lg:h-48 lg:w-48", className)} style={responsive ? undefined : { width: size, height: size }} aria-label={`${persona.name}, illustrated AI examiner`} role="img">
      {/* halo rings */}
      {speaking &&
        [0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="absolute inset-0 rounded-full border-2"
            style={{ borderColor: bg1 }}
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 1.45, opacity: 0 }}
            transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.6, ease: "easeOut" }}
          />
        ))}
      {state === "thinking" && (
        <motion.span className="absolute -inset-2 rounded-full border-2 border-dashed" style={{ borderColor: bg1 }} animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: "linear" }} />
      )}
      <motion.svg viewBox="0 0 160 160" className="relative h-full w-full drop-shadow-[0_20px_40px_rgba(0,0,0,0.35)]" animate={{ y: speaking ? [0, -2, 0] : [0, -3, 0] }} transition={{ duration: speaking ? 0.6 : 4, repeat: Infinity, ease: "easeInOut" }}>
        <defs>
          <radialGradient id={`bg-${persona.id}`} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor={bg1} />
            <stop offset="1" stopColor={bg2} />
          </radialGradient>
          <clipPath id={`clip-${persona.id}`}>
            <circle cx="80" cy="80" r="78" />
          </clipPath>
        </defs>
        <circle cx="80" cy="80" r="78" fill={`url(#bg-${persona.id})`} />
        <g clipPath={`url(#clip-${persona.id})`}>
          {/* shoulders */}
          <path d="M20 170 C24 128 52 116 80 116 C108 116 136 128 140 170 Z" fill={`hsl(${(h + 200) % 360} 30% 22%)`} />
          <path d="M66 112 L80 128 L94 112 Z" fill="#fff" opacity="0.9" />
          {/* neck + head */}
          <rect x="70" y="96" width="20" height="22" rx="8" fill={skin} />
          <ellipse cx="80" cy="72" rx="36" ry="40" fill={skin} />
          <path d={hairShape} fill={hair} />
          {/* eyes */}
          <motion.g animate={{ scaleY: [1, 1, 0.1, 1] }} transition={{ duration: 4.5, repeat: Infinity, times: [0, 0.92, 0.95, 1] }} style={{ transformOrigin: "80px 72px" }}>
            <ellipse cx="66" cy="72" rx="4" ry={state === "listening" ? 3.2 : 4.4} fill="#14213d" />
            <ellipse cx="94" cy="72" rx="4" ry={state === "listening" ? 3.2 : 4.4} fill="#14213d" />
            <circle cx="67.4" cy="70.6" r="1.3" fill="#fff" />
            <circle cx="95.4" cy="70.6" r="1.3" fill="#fff" />
          </motion.g>
          {/* brows */}
          <path d={persona.temperament === "sceptical" ? "M58 61 Q66 57 73 61 M87 59 Q95 55 102 60" : "M58 62 Q66 58 73 62 M87 62 Q95 58 102 62"} stroke={hair} strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* cheeks */}
          <circle cx="58" cy="86" r="6" fill={`hsl(${(h + 340) % 360} 70% 70%)`} opacity="0.35" />
          <circle cx="102" cy="86" r="6" fill={`hsl(${(h + 340) % 360} 70% 70%)`} opacity="0.35" />
          {/* mouth */}
          <motion.ellipse
            cx="80"
            cy="92"
            rx="9"
            fill="#7a2e3a"
            animate={speaking ? { ry: [1.5, 5.5, 2.5, 6, 1.8] } : { ry: persona.temperament === "warm" ? 2.2 : 1.6 }}
            transition={speaking ? { duration: 0.55, repeat: Infinity } : { duration: 0.3 }}
          />
        </g>
        <circle cx="80" cy="80" r="78" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
      </motion.svg>
    </div>
  );
}
