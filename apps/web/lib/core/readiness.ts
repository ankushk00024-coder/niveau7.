/**
 * Front-end copy of the PRD §10.2–10.3 maths used for previews and demos.
 * TODO(M5/M6): move to packages/core and share with the API.
 */
import type { Skill } from "@/lib/types";
import { priorSlope } from "@/lib/ml/forecast";

/** Standard normal CDF (Abramowitz–Stegun 7.1.26). */
export function phi(z: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/** P(skill ≥ target) for a Normal(mean, sd) belief. */
export function pAtTarget(mean: number, sd: number, target: number) {
  return 1 - phi((target - mean) / Math.max(sd, 1e-6));
}

/** Weakest-link readiness = Π P(skill_k ≥ target_k). */
export function readiness(levels: Record<Skill, { mean: number; sd: number }>, target = 7) {
  return (Object.keys(levels) as Skill[]).reduce((acc, k) => acc * pAtTarget(levels[k].mean, levels[k].sd, target), 1);
}

export type ReadinessBand = "ready" | "close" | "not_yet";
export function band(r: number): ReadinessBand {
  return r >= 0.8 ? "ready" : r >= 0.6 ? "close" : "not_yet";
}

// ── M6: readiness detail + forecast to 80% ──
const ALL_SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];
export const READY = 0.8;

export function readinessDetail(levels: Partial<Record<Skill, { mean: number; sd: number }>>, targets: Record<Skill, number>) {
  const missing = ALL_SKILLS.filter((s) => !levels[s]);
  const per_skill = ALL_SKILLS.filter((s) => levels[s]).map((s) => ({ skill: s, p: pAtTarget(levels[s]!.mean, levels[s]!.sd, targets[s]), mean: levels[s]!.mean, sd: levels[s]!.sd, target: targets[s] }));
  const complete = missing.length === 0;
  const value = complete ? per_skill.reduce((a, x) => a * x.p, 1) : null;
  const blocker = per_skill.length ? per_skill.reduce((a, b) => (b.p < a.p ? b : a)).skill : null;
  return { complete, missing, value, band: value == null ? null : band(value), per_skill, blocker };
}

/**
 * Weeks until readiness ≥ 80%: each skill’s mean follows the §10.5 log curve with the population
 * prior slope, fed by its share of weekly hours; SDs stay as they are (conservative). null = > maxWeeks.
 */
export function weeksToReadiness(levels: Record<Skill, { mean: number; sd: number }>, targets: Record<Skill, number>, hoursPerWeek: number, shares: Partial<Record<Skill, number>>, maxWeeks = 104, threshold = READY): number | null {
  const share = (s: Skill) => shares[s] ?? 0.25;
  for (let w = 0; w <= maxWeeks; w++) {
    let r = 1;
    for (const s of ALL_SKILLS) {
      const lv = levels[s];
      const hours = w * hoursPerWeek * share(s);
      const mean = lv.mean + priorSlope(lv.mean) * Math.log(1 + hours);
      r *= pAtTarget(mean, lv.sd, targets[s]);
    }
    if (r >= threshold) return w;
  }
  return null;
}

/** Smallest weekly hours (1–30) that reach 80% within `weeks`, or null if even 30 h is not enough. */
export function hoursNeeded(levels: Record<Skill, { mean: number; sd: number }>, targets: Record<Skill, number>, shares: Partial<Record<Skill, number>>, weeks: number): number | null {
  for (let h = 1; h <= 30; h++) {
    const w = weeksToReadiness(levels, targets, h, shares, Math.max(0, Math.floor(weeks)));
    if (w != null) return h;
  }
  return null;
}
