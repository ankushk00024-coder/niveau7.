/**
 * PRD §10.5 — time-to-target forecaster. Per skill, fit nclc(t) = a + b·ln(1 + t_hours) on the
 * learner's history once there are ≥ 3 points; otherwise use the population study-hours curve below.
 *
 * Population prior (config, not learned yet): cumulative study hours to reach a level, shaped on the usual
 * CEFR guidance — A1 ≈ 60 h, A2/NCLC 4 ≈ 180 h, B1/NCLC 5–6 ≈ 340 h, B2/NCLC 7 ≈ 600 h. Each extra level costs
 * more than the last, so a learner at 6.5 is not "2 hours from 7" (the old log prior started every learner
 * at the steep start of the curve, which made near-target skills look done in a few weeks).
 */
const C = 60;
const K = Math.log(600 / C + 1) / 7;

/** Cumulative study hours a typical learner needs to reach `nclc`. */
export function studyHoursAt(nclc: number) {
  return C * (Math.exp(K * Math.max(0, nclc)) - 1);
}

/** Level reached after `hours` more study from `nclc`, on the population curve. */
export function levelAfterHours(nclc: number, hours: number) {
  return Math.log((studyHoursAt(nclc) + Math.max(0, hours)) / C + 1) / K;
}

/**
 * Hours a week that move one skill: practice in one skill also lifts the others a little, so a skill gets
 * half the weekly time "for free" plus twice its own share (share 0.25 → the full weekly hours). Targeted exam
 * practice counts 1.5× a general class hour (the curve above is built from general-course hours).
 */
export const EXAM_PRACTICE_FACTOR = 1.5;
export function effectiveHours(hoursPerWeek: number, share: number) {
  return Math.max(0.1, hoursPerWeek * (0.5 + 2 * Math.max(0, share)) * EXAM_PRACTICE_FACTOR);
}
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
  // a negative or flat slope means no evidence of progress yet → fall back to the population curve
  if (!fit || fit.b <= 0.05) return Math.max(0, studyHoursAt(target) - studyHoursAt(current));
  const a = current - fit.b * Math.log(1 + hoursSoFar);
  const tTotal = Math.exp((target - a) / fit.b) - 1;
  return Math.max(0, tTotal - hoursSoFar);
}

/** Weeks to target for one skill, given weekly hours and this skill's share of practice. */
export function weeksToTarget(current: number, target: number, hoursPerWeek: number, share: number, hoursSoFar = 0, history: HistoryPoint[] = []) {
  const h = hoursToTarget(current, target, hoursSoFar, history);
  if (h === 0) return 0;
  return Math.ceil(h / effectiveHours(hoursPerWeek, share));
}
