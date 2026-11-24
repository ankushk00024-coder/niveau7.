/**
 * PRD §10.7 — informational French CRS impact. Never immigration advice.
 *
 * - French as the SECOND official language (English first): per ability
 *   1 point at NCLC 5–6, 3 at 7–8, 6 at 9+; max 24 (22 with a spouse).
 * - Additional French points: NCLC ≥ 7 in all four + English CLB ≥ 5 in all four → 50;
 *   NCLC ≥ 7 in all four + English CLB ≤ 4 or no English test → 25; otherwise 0.
 */
import type { Skill } from "@/lib/types";
import { SKILLS } from "./nclc";

export type FrenchLevels = Record<Skill, number>;

export interface CrsInput {
  /** Current French level per skill; null = "don't know" (treated as below NCLC 5). */
  current: FrenchLevels | null;
  /** Target levels; defaults to 7 everywhere. */
  target?: FrenchLevels;
  hasEnglishTest: boolean;
  /** Lowest English CLB across the four abilities (ignored without a test). */
  englishClbMin?: number | null;
  hasSpouse: boolean;
  currentCrs?: number | null;
  /** French would be the FIRST official language (stronger than English). */
  frenchIsFirst?: boolean;
}

export type CrsNote = "complex_case" | "unknown_current" | "spouse_cap" | "needs_all_four" | "english_clb_low" | "already_eligible";

export interface CrsOutput {
  currentFrenchPoints: number;
  projectedAtTarget: number;
  delta: number;
  eligibleFrenchCategory: boolean;
  projectedCrs: number | null;
  breakdown: {
    current: { secondLanguage: number; additional: number };
    target: { secondLanguage: number; additional: number };
  };
  notes: CrsNote[];
  complexCase: boolean;
}

export const ALL_SEVEN: FrenchLevels = { listening: 7, reading: 7, writing: 7, speaking: 7 };

export function pointsPerAbility(nclc: number) {
  if (nclc >= 9) return 6;
  if (nclc >= 7) return 3;
  if (nclc >= 5) return 1;
  return 0;
}

export function secondLanguagePoints(levels: FrenchLevels, hasSpouse: boolean) {
  const sum = SKILLS.reduce((a, s) => a + pointsPerAbility(levels[s]), 0);
  return Math.min(sum, hasSpouse ? 22 : 24);
}

export function allAtLeast(levels: FrenchLevels, n: number) {
  return SKILLS.every((s) => levels[s] >= n);
}

export function additionalFrenchPoints(levels: FrenchLevels, hasEnglishTest: boolean, englishClbMin?: number | null) {
  if (!allAtLeast(levels, 7)) return 0;
  if (hasEnglishTest && (englishClbMin ?? 0) >= 5) return 50;
  return 25;
}

const ZERO: FrenchLevels = { listening: 0, reading: 0, writing: 0, speaking: 0 };

export function crsFrenchImpact(input: CrsInput): CrsOutput {
  const notes: CrsNote[] = [];
  const target = input.target ?? ALL_SEVEN;
  const current = input.current ?? ZERO;

  if (input.frenchIsFirst) {
    return {
      currentFrenchPoints: 0,
      projectedAtTarget: 0,
      delta: 0,
      eligibleFrenchCategory: allAtLeast(target, 7),
      projectedCrs: null,
      breakdown: { current: { secondLanguage: 0, additional: 0 }, target: { secondLanguage: 0, additional: 0 } },
      notes: ["complex_case"],
      complexCase: true,
    };
  }
  if (!input.current) notes.push("unknown_current");

  const curSL = secondLanguagePoints(current, input.hasSpouse);
  const curAdd = additionalFrenchPoints(current, input.hasEnglishTest, input.englishClbMin);
  // Progress only ever moves up: never project below where the learner already is.
  const best: FrenchLevels = Object.fromEntries(SKILLS.map((s) => [s, Math.max(current[s], target[s])])) as FrenchLevels;
  const tgtSL = secondLanguagePoints(best, input.hasSpouse);
  const tgtAdd = additionalFrenchPoints(best, input.hasEnglishTest, input.englishClbMin);

  const uncappedTarget = SKILLS.reduce((a, s) => a + pointsPerAbility(best[s]), 0);
  if (input.hasSpouse && uncappedTarget > 22) notes.push("spouse_cap");
  if (!allAtLeast(best, 7)) notes.push("needs_all_four");
  if (allAtLeast(best, 7) && tgtAdd === 25) notes.push("english_clb_low");
  if (allAtLeast(current, 7)) notes.push("already_eligible");

  const currentFrenchPoints = curSL + curAdd;
  const projectedAtTarget = tgtSL + tgtAdd;
  const delta = projectedAtTarget - currentFrenchPoints;
  return {
    currentFrenchPoints,
    projectedAtTarget,
    delta,
    eligibleFrenchCategory: allAtLeast(best, 7),
    projectedCrs: input.currentCrs != null && input.currentCrs >= 0 ? input.currentCrs + delta : null,
    breakdown: { current: { secondLanguage: curSL, additional: curAdd }, target: { secondLanguage: tgtSL, additional: tgtAdd } },
    notes,
    complexCase: false,
  };
}

/** Same level in every skill — used when the learner only knows an overall estimate. */
export function uniform(n: number): FrenchLevels {
  return { listening: n, reading: n, writing: n, speaking: n };
}
