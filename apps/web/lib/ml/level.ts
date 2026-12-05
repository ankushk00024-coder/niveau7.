/** PRD §10.2 — Bayesian Normal update of a per-skill NCLC belief. */
import { pAtTarget } from "@/lib/core/readiness";

export const PRIOR_SD = 1.0;
export const DRIFT_PER_WEEK = 0.02;

export function updateLevel(
  prior: { mean: number; sd: number; updatedAt: string } | null,
  x: number,
  tau: number,
  now: Date = new Date(),
  target = 7,
) {
  if (!prior) {
    // first observation: diagnostic prior μ₀ = score, σ₀ = 1.0
    const sd = PRIOR_SD;
    return { mean: x, sd, p_at_target: pAtTarget(x, sd, target) };
  }
  const weeks = Math.max(0, (now.getTime() - new Date(prior.updatedAt).getTime()) / (7 * 864e5));
  const v = prior.sd * prior.sd + DRIFT_PER_WEEK * weeks;
  const t2 = Math.max(tau, 0.05) ** 2;
  const mean = (prior.mean / v + x / t2) / (1 / v + 1 / t2);
  const sd = Math.sqrt(1 / (1 / v + 1 / t2));
  return { mean, sd, p_at_target: pAtTarget(mean, sd, target) };
}

/**
 * Honest pace (team request, 5 Dec 2026): a level can't climb faster than real learning allows, so one lucky set never
 * moves someone from A1 to A2. Study hours per NCLC step follow the population curve (A2 ≈ 180 h, B1 ≈ 340 h, NCLC 7 ≈ 600 h
 * from zero); PACE_SLACK lets fast learners go up to that many times quicker. The Level test is a real measurement and is
 * never capped; a practice exam may move further than one practice set. Falls are limited too, so one bad day doesn't
 * knock the bar back.
 */
export const PACE_SLACK = 2.5;
export const MAX_RISE = { practice: 0.15, mock: 0.5 } as const;
export const MAX_FALL = 0.3;

/** Hours of study one NCLC point takes around this level. */
export function hoursPerNclc(level: number) {
  if (level < 3) return 90; // A1 → A2: ~180 h for 2 points
  if (level < 5) return 80; // A2 → B1: ~160 h
  if (level < 7) return 130; // B1 → B2 / NCLC 7: ~260 h
  return 150;
}

export type EvidenceKind = "diagnostic" | "mock" | "practice";

/** The new level after `minutes` of practice, kept within what that time can honestly explain. */
export function paceLimit(prev: number, proposed: number, minutes: number, kind: EvidenceKind): number {
  if (kind === "diagnostic" || !Number.isFinite(prev)) return proposed;
  const byTime = (PACE_SLACK * Math.max(0, minutes)) / 60 / hoursPerNclc(prev);
  const up = Math.min(MAX_RISE[kind], kind === "mock" ? Math.max(byTime, 0.15) : byTime);
  return Math.max(prev - MAX_FALL, Math.min(prev + up, proposed));
}
