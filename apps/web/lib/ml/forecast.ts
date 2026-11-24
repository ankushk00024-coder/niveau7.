/**
 * PRD §10.5 — time-to-target forecaster. Per skill, fit nclc(t) = a + b·ln(1 + t_hours) on the
 * learner's history once there are ≥ 3 points; otherwise use population priors by starting level.
 */
export type HistoryPoint = { hours: number; nclc: number };

/** Population prior: typical NCLC gain per ln(1+hours), slower at higher levels (config, not learned yet). */
export function priorSlope(startLevel: number) {
  return startLevel < 5 ? 0.75 : startLevel < 6 ? 0.62 : startLevel < 7 ? 0.5 : 0.4;
}

export function fitLogCurve(points: HistoryPoint[]): { a: number; b: number } | null {
  if (points.length < 3) return null;
  const xs = points.map((p) => Math.log(1 + p.hours));
  const ys = points.map((p) => p.nclc);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  if (sxx < 1e-9) return null;
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / sxx;
  return { a: my - b * mx, b };
}

/**
 * Practice hours (from now) to reach `target`, given the current level and hours already logged.
 * Returns 0 if already there, Infinity if the fitted curve never gets there.
 */
export function hoursToTarget(current: number, target: number, hoursSoFar: number, history: HistoryPoint[]) {
  if (current >= target) return 0;
  const fit = fitLogCurve(history);
  // a negative or flat slope means no evidence of progress yet → fall back to the prior
  const b = fit && fit.b > 0.05 ? fit.b : priorSlope(current);
  const a = current - b * Math.log(1 + hoursSoFar);
  const tTotal = Math.exp((target - a) / b) - 1;
  return Math.max(0, tTotal - hoursSoFar);
}

/** Weeks to target for one skill, given weekly hours and this skill's share of practice. */
export function weeksToTarget(current: number, target: number, hoursPerWeek: number, share: number, hoursSoFar = 0, history: HistoryPoint[] = []) {
  const h = hoursToTarget(current, target, hoursSoFar, history);
  if (h === 0) return 0;
  const perWeek = Math.max(0.1, hoursPerWeek * share);
  return Math.ceil(h / perWeek);
}
