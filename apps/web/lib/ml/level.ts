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
