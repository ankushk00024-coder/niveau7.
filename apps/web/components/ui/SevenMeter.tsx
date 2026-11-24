"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/i18n";
import type { Skill } from "@/lib/types";

export type SkillLevel = { mean: number; sd: number };
export type Levels = Record<Skill, SkillLevel>;

const MIN = 4;
const MAX = 10;
const pct = (v: number) => ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * 100;

const LABELS: Record<Skill, { en: string; fr: string; short: string }> = {
  listening: { en: "Listening", fr: "Compréhension orale", short: "L" },
  reading: { en: "Reading", fr: "Compréhension écrite", short: "R" },
  writing: { en: "Writing", fr: "Expression écrite", short: "W" },
  speaking: { en: "Speaking", fr: "Expression orale", short: "S" },
};

/**
 * PRD §13 Seven Meter: 4 bars (L, R, W, S) on a 4–10 scale, a target line at 7,
 * a shaded CI band and the weakest bar flagged as the "weakest link".
 */
export function SevenMeter({
  levels,
  target = 7,
  dark = false,
  animateKey,
  className,
}: {
  /** Any subset of skills; missing skills render as empty dashed tracks. */
  levels: Partial<Levels> | null;
  target?: number;
  dark?: boolean;
  animateKey?: string | number;
  className?: string;
}) {
  const { t } = useI18n();
  const skills: Skill[] = ["listening", "reading", "writing", "speaking"];
  // "weakest link" only makes sense once every skill has an estimate
  const complete = !!levels && skills.every((k) => levels[k]);
  const weakest = complete ? skills.reduce((a, b) => (levels![a]!.mean <= levels![b]!.mean ? a : b)) : null;

  return (
    <div className={cn("relative", className)}>
      <div className="space-y-4">
        {skills.map((s, i) => {
          const lv = levels?.[s];
          const isWeak = s === weakest;
          return (
            <div key={s} className="grid grid-cols-[minmax(0,7.5rem)_1fr_3rem] items-center gap-3 sm:grid-cols-[9rem_1fr_3.25rem]">
              <div className="min-w-0">
                <div className={cn("truncate text-[13px] font-medium", dark ? "text-white/85" : "text-navy")}>{t(LABELS[s])}</div>
                {isWeak && (
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 1.1 }}
                    className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-maple-400"
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inset-0 rounded-full bg-maple-400 animate-pulse-ring" />
                      <span className="relative h-1.5 w-1.5 rounded-full bg-maple-400" />
                    </span>
                    {t({ en: "weakest link", fr: "maillon faible" })}
                  </motion.div>
                )}
              </div>

              <div className={cn("relative h-3.5 rounded-full", dark ? "bg-white/[0.07]" : "bg-navy/[0.07]")}>
                {lv && (
                  <>
                    {/* CI band */}
                    <motion.div
                      key={`ci-${animateKey}`}
                      className={cn("absolute inset-y-[-5px] rounded-full", dark ? "bg-white/[0.08]" : "bg-teal/10")}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: 0.9 + i * 0.08, duration: 0.6 }}
                      style={{ left: `${pct(lv.mean - lv.sd)}%`, width: `${pct(lv.mean + lv.sd) - pct(lv.mean - lv.sd)}%` }}
                    />
                    {/* fill */}
                    <motion.div
                      key={`fill-${animateKey}`}
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-full",
                        isWeak
                          ? "bg-gradient-to-r from-maple to-maple-400 shadow-[0_0_24px_rgba(255,68,88,0.55)]"
                          : lv.mean >= target
                            ? "bg-gradient-to-r from-teal to-mint shadow-[0_0_20px_rgba(52,211,153,0.35)]"
                            : "bg-gradient-to-r from-teal to-aqua shadow-[0_0_20px_rgba(95,212,244,0.35)]",
                      )}
                      initial={{ width: "0%" }}
                      animate={{ width: `${pct(lv.mean)}%` }}
                      transition={{ duration: 1.4, delay: 0.2 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <span className="absolute right-0 top-1/2 h-5 w-5 -translate-y-1/2 translate-x-1/2 rounded-full border-2 border-white bg-current shadow-lg" style={{ color: isWeak ? "#ff4458" : "#3f9ccf" }} />
                    </motion.div>
                  </>
                )}
                {!lv && <div className={cn("absolute inset-0 rounded-full border border-dashed", dark ? "border-white/15" : "border-navy/15")} />}
              </div>

              <div className={cn("text-right font-mono text-sm tabular-nums", dark ? "text-white" : "text-navy", isWeak && "text-maple-400")}>
                {lv ? lv.mean.toFixed(1) : "—"}
              </div>
            </div>
          );
        })}
      </div>

      {/* target line at 7 */}
      <div className="pointer-events-none absolute inset-y-[-10px] grid grid-cols-[minmax(0,7.5rem)_1fr_3rem] gap-3 sm:grid-cols-[9rem_1fr_3.25rem]">
        <div />
        <div className="relative">
          <div className="absolute inset-y-0 w-px border-l border-dashed border-gold" style={{ left: `${pct(target)}%` }}>
            <span className="absolute -top-5 -translate-x-1/2 rounded-full bg-gold px-1.5 py-[1px] text-[10px] font-bold text-ink-900">{target}</span>
          </div>
        </div>
      </div>

      {/* scale */}
      <div className={cn("mt-4 grid grid-cols-[minmax(0,7.5rem)_1fr_3rem] gap-3 text-[10px] sm:grid-cols-[9rem_1fr_3.25rem]", dark ? "text-white/40" : "text-slate-ink")}>
        <div />
        <div className="flex justify-between font-mono">
          {[4, 5, 6, 7, 8, 9, 10].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
