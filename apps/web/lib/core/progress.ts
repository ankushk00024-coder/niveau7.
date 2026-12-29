import type { Cefr } from "@/lib/placement/check";
/**
 * Honest progress numbers for the dashboard and plan:
 *  - a skill is "measured" once real practice scored it (the onboarding level check is only a starting guess);
 *  - the weakest skill is named only when one skill is clearly behind the others (no "weakest" on a tie);
 *  - progress to the target starts at 0 on day one and reaches 100% at the target.
 */
import type { LevelEstimate, Skill } from "@/lib/types";
import { SKILLS } from "@/lib/core/nclc";

export const WEAKEST_MARGIN = 0.25;

export function isMeasured(e: Pick<LevelEstimate, "source"> | null | undefined): boolean {
  return !!e && e.source !== "placement";
}

/** The skill furthest from its target — only if it is behind every other known skill by at least `margin`. */
export function weakestOf(levels: Partial<Record<Skill, { mean: number }>>, targets: Record<Skill, number>, margin = WEAKEST_MARGIN): Skill | null {
  const known = SKILLS.filter((s) => levels[s]);
  if (known.length < 2) return null;
  const gap = (s: Skill) => targets[s] - levels[s]!.mean;
  const sorted = [...known].sort((a, b) => gap(b) - gap(a));
  if (gap(sorted[0]) <= 0) return null; // every skill at or above target
  return gap(sorted[0]) - gap(sorted[1]) >= margin ? sorted[0] : null;
}

/** 0 → 1 from where the learner started to the target. */
export function progressToTarget(start: number | null, current: number | null, target: number): number {
  if (current == null) return 0;
  if (current >= target) return 1;
  if (start == null || start >= target) return 0;
  return Math.max(0, Math.min(1, (current - start) / (target - start)));
}

/** Mean of the first recorded level of each skill (the learner's starting point). */
export function startingLevel(history: { skill: Skill; at: string; mean: number }[]): number | null {
  const first: Partial<Record<Skill, { at: string; mean: number }>> = {};
  for (const p of history) if (!first[p.skill] || p.at < first[p.skill]!.at) first[p.skill] = { at: p.at, mean: p.mean };
  const vals = Object.values(first).map((v) => v!.mean);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

/** Stage boundaries on the NCLC scale (matches cefrOf): A1 < 3 ≤ A2 < 5 ≤ B1 < 7 ≤ B2. */
export const STAGE_START: { cefr: Cefr; at: number }[] = [
  { cefr: "A1", at: 1 },
  { cefr: "A2", at: 3 },
  { cefr: "B1", at: 5 },
  { cefr: "B2", at: 7 },
];
const FLOOR = 1;

/** Where a level sits on the bar, 0 → 1 (NCLC 1 = start, the target = end). */
export function trackPosition(level: number, target: number) {
  if (target <= FLOOR) return 1;
  return Math.max(0, Math.min(1, (level - FLOOR) / (target - FLOOR)));
}


/** What the line under the bar says: the target is reached, the next stage on the way, or how far along the learner is. */
export function trackNote(level: number, target: number): { pct: number; reached?: true; next?: { cefr: Cefr; at: number } } {
  if (level >= target) return { reached: true, pct: 100 };
  const pct = Math.min(99, Math.round(trackPosition(level, target) * 100));
  const next = STAGE_START.find((s) => s.at > level && s.at <= target);
  return next ? { pct, next } : { pct };
}
