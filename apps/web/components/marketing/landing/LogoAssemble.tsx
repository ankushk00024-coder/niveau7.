"use client";

import { motion, useReducedMotion } from "motion/react";
import { BRAND, BRAND_TRANSFORM, ICON_VIEWBOX, PATHS } from "@/lib/brand/artwork";
import { cn } from "@/lib/cn";
import { SantaHat } from "@/components/brand/Logo";

/**
 * The Parlé 7 mark assembling itself: the blue bubble and the red bubble meet, the overlap lights up and the 7 lands.
 * Same traced artwork as the logo (never redrawn), animated part by part. Static for reduced motion.
 */
export function LogoAssemble({ className, delay = 0.1 }: { className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const spring = { type: "spring" as const, stiffness: 170, damping: 16 };
  const from = (x: number) => (reduce ? false : { x, opacity: 0 });
  return (
    <svg viewBox={ICON_VIEWBOX} className={cn("h-12 w-auto overflow-visible", className)} aria-hidden data-testid="logo-assemble">
      <motion.g initial={from(-260)} animate={{ x: 0, opacity: 1 }} transition={{ ...spring, delay }}>
        <path transform={BRAND_TRANSFORM} fill={BRAND.frenchBlue} d={PATHS.blue} />
      </motion.g>
      <motion.g initial={from(260)} animate={{ x: 0, opacity: 1 }} transition={{ ...spring, delay: delay + 0.08 }}>
        <path transform={BRAND_TRANSFORM} fill={BRAND.signalRed} d={PATHS.red} />
      </motion.g>
      <motion.g initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: delay + 0.45 }}>
        <path transform={BRAND_TRANSFORM} fill={BRAND.white} d={PATHS.lens} />
      </motion.g>
      <motion.g
        style={{ transformOrigin: "1000px 760px", transformBox: "view-box" }}
        initial={reduce ? false : { scale: 0, rotate: -25, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 14, delay: delay + 0.55 }}
      >
        <path transform={BRAND_TRANSFORM} fill={BRAND.inkNavy} d={PATHS.seven} />
      </motion.g>
      <SantaHat />
    </svg>
  );
}
