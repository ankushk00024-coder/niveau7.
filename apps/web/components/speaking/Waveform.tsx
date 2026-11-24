"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/** Live bars from a 0–1 mic level; or a synthetic animation when `active` (examiner speaking). */
export function Waveform({ level = 0, active = false, bars = 44, color = "bg-maple-300", className }: { level?: number; active?: boolean; bars?: number; color?: string; className?: string }) {
  const [hist, setHist] = useState<number[]>(() => Array(bars).fill(0.04));
  const last = useRef(0);
  useEffect(() => {
    const now = performance.now();
    if (now - last.current < 45) return;
    last.current = now;
    setHist((h) => [...h.slice(1), Math.max(0.04, level)]);
  }, [level]);

  return (
    <div className={cn("flex h-12 items-center gap-[3px] overflow-hidden", className)} aria-hidden>
      {(active ? Array(bars).fill(0) : hist).map((v, i) =>
        active ? (
          <motion.span key={i} className={cn("w-[3px] shrink-0 rounded-full", color)} animate={{ height: [4, 8 + ((i * 53) % 34), 4] }} transition={{ duration: 0.7 + (i % 5) * 0.11, repeat: Infinity, delay: i * 0.018 }} />
        ) : (
          <span key={i} className={cn("w-[3px] shrink-0 rounded-full transition-[height] duration-75", color)} style={{ height: `${Math.max(4, v * 48)}px`, opacity: 0.35 + v * 0.65 }} />
        ),
      )}
    </div>
  );
}
