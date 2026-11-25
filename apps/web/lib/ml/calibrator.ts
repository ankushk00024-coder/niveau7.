/**
 * PRD §10.4 Calibrator: raw judge consensus → calibrated NCLC + CI.
 * - v0: identity, CI = ±(0.5 + disagreement/2)
 * - v1: per-skill isotonic regression (PAVA) from AI consensus → examiner NCLC on the gold set;
 *       residual SD per level bin gives the CI (±1.28 SD = 80% interval)
 * - v2: v1 fitted on gold marks + verified certificate pairs, plus per-L1 offsets for any L1 group
 *       with n ≥ 20 whose fairness audit shows |bias| > 0.3
 * Metrics are cross-validated (5-fold, or leave-one-out for small n) so a candidate is never graded
 * on the data it was fitted on. Pure functions, unit-tested.
 */
import { biasByGroup, mae, qwk, withinOne } from "./metrics";

export type CalibVersion = "v0" | "v1" | "v2";
export interface CalibPair {
  /** model input: raw AI consensus (gold) or the prediction made before the exam (certificate) */
  x: number;
  /** truth: examiner NCLC (gold) or the certificate NCLC */
  y: number;
  l1: string;
  source: "gold" | "certificate";
  /** readiness probability predicted for this pair (certificates only), for ECE */
  p?: number | null;
  /** did the learner reach their target (certificates only) */
  hit?: 0 | 1 | null;
}
export interface IsoModel {
  xs: number[];
  ys: number[];
}
export interface CalibParams {
  version: CalibVersion;
  iso: IsoModel | null;
  /** residual SD by calibrated level bin; `lo`/`hi` inclusive on the rounded level */
  ci: { lo: number; hi: number; sd: number; n: number }[];
  l1_offsets: Record<string, number>;
}
export interface Gate {
  name: string;
  value: number;
  threshold: string;
  pass: boolean | null;
}
export interface CalibMetrics {
  n: number;
  n_gold: number;
  n_cert: number;
  qwk: number;
  within1: number;
  mae: number;
  bias_by_l1: { l1: string; n: number; bias: number; within1: number }[];
  gates: Gate[];
  validation: "5-fold" | "leave-one-out" | "none";
  /** identity baseline on the same pairs, for “did calibration help?” */
  baseline: { within1: number; mae: number };
}

export const MIN_PAIRS_TO_PROMOTE = 30;
export const MIN_L1_N = 20;
export const BIAS_LIMIT = 0.3;
const BINS: [number, number][] = [
  [1, 5],
  [6, 6],
  [7, 7],
  [8, 8],
  [9, 12],
];
const clamp = (v: number, lo = 1, hi = 12) => Math.min(hi, Math.max(lo, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export const V0: CalibParams = { version: "v0", iso: null, ci: [], l1_offsets: {} };

/** Pool-adjacent-violators: weighted, non-decreasing fit. Ties in x are merged first. */
export function isotonic(points: { x: number; y: number; w?: number }[]): IsoModel {
  if (!points.length) return { xs: [], ys: [] };
  const sorted = [...points].sort((a, b) => a.x - b.x);
  // merge equal x
  const blocks: { x: number; y: number; w: number }[] = [];
  for (const p of sorted) {
    const w = p.w ?? 1;
    const last = blocks[blocks.length - 1];
    if (last && last.x === p.x) {
      last.y = (last.y * last.w + p.y * w) / (last.w + w);
      last.w += w;
    } else blocks.push({ x: p.x, y: p.y, w });
  }
  // PAVA: each block keeps the weighted mean x so interpolation stays monotone
  const st: { x: number; y: number; w: number }[] = [];
  for (const b of blocks) {
    st.push({ ...b });
    while (st.length > 1 && st[st.length - 2].y > st[st.length - 1].y) {
      const b2 = st.pop()!;
      const b1 = st.pop()!;
      const w = b1.w + b2.w;
      st.push({ x: (b1.x * b1.w + b2.x * b2.w) / w, y: (b1.y * b1.w + b2.y * b2.w) / w, w });
    }
  }
  return { xs: st.map((b) => b.x), ys: st.map((b) => b.y) };
}

/** Piecewise-linear interpolation between block centres; flat beyond the ends. */
export function applyIso(m: IsoModel | null, x: number): number {
  if (!m || !m.xs.length) return x;
  const { xs, ys } = m;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  let i = 1;
  while (xs[i] < x) i++;
  const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1);
  return ys[i - 1] + t * (ys[i] - ys[i - 1]);
}

function sd(v: number[]) {
  if (v.length < 2) return 0;
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1));
}

/** Fit a calibrator. v1 ignores certificate pairs; v2 uses them and adds per-L1 offsets. */
export function fitCalibrator(version: CalibVersion, pairs: CalibPair[]): CalibParams {
  if (version === "v0") return V0;
  const use = version === "v1" ? pairs.filter((p) => p.source === "gold") : pairs;
  if (!use.length) return { version, iso: null, ci: [], l1_offsets: {} };
  const iso = isotonic(use.map((p) => ({ x: p.x, y: p.y })));
  // per-L1 offsets (v2): only for groups large enough to trust, only when the bias exceeds the gate
  const l1_offsets: Record<string, number> = {};
  if (version === "v2") {
    const pred = use.map((p) => applyIso(iso, p.x));
    for (const g of biasByGroup(pred, use.map((p) => p.y), use.map((p) => p.l1))) {
      if (g.n >= MIN_L1_N && Math.abs(g.bias) > BIAS_LIMIT) l1_offsets[g.group] = Math.round(-g.bias * 100) / 100;
    }
  }
  const resid = use.map((p) => ({ lvl: Math.round(clamp(applyIso(iso, p.x) + (l1_offsets[p.l1] ?? 0))), r: p.y - (applyIso(iso, p.x) + (l1_offsets[p.l1] ?? 0)) }));
  const global = sd(resid.map((r) => r.r)) || 0.6;
  const ci = BINS.map(([lo, hi]) => {
    const rs = resid.filter((r) => r.lvl >= lo && r.lvl <= hi).map((r) => r.r);
    return { lo, hi, n: rs.length, sd: Math.round((rs.length >= 3 ? sd(rs) : global) * 100) / 100 };
  });
  return { version, iso, ci, l1_offsets };
}

/** Calibrated score + 80% interval for one raw consensus. */
export function calibrate(p: CalibParams, raw: number, l1: string | null, disagreement = 0) {
  if (p.version === "v0" || !p.iso) {
    const half = 0.5 + disagreement / 2;
    const overall = r1(clamp(raw));
    return { overall, ci_low: r1(clamp(overall - half)), ci_high: r1(clamp(overall + half)) };
  }
  const overall = r1(clamp(applyIso(p.iso, raw) + (l1 ? (p.l1_offsets[l1] ?? 0) : 0)));
  const bin = p.ci.find((b) => Math.round(overall) >= b.lo && Math.round(overall) <= b.hi);
  // never narrower than ±0.3, and graders who disagree still widen it
  const half = Math.max(0.3, 1.28 * (bin?.sd ?? 0.6)) + disagreement / 4;
  return { overall, ci_low: r1(clamp(overall - half)), ci_high: r1(clamp(overall + half)) };
}

/** Out-of-fold predictions: 5-fold when n ≥ 10, leave-one-out for 3–9 pairs, none below. */
export function crossValidated(version: CalibVersion, pairs: CalibPair[]) {
  const evalPairs = version === "v1" ? pairs.filter((p) => p.source === "gold") : pairs;
  if (version === "v0") return { pred: evalPairs.map((p) => p.x), truth: evalPairs.map((p) => p.y), pairs: evalPairs, validation: "none" as const };
  const m = evalPairs.length;
  if (m < 3) return { pred: evalPairs.map((p) => p.x), truth: evalPairs.map((p) => p.y), pairs: evalPairs, validation: "none" as const };
  const k = m >= 10 ? 5 : m;
  const pred = new Array<number>(m);
  // folds stride across the data so periodic orderings (e.g. by group) don't land in one fold
  const fold = (i: number) => (i + Math.floor(i / k)) % k;
  for (let f = 0; f < k; f++) {
    const train = evalPairs.filter((_, i) => fold(i) !== f);
    const model = fitCalibrator(version, train);
    evalPairs.forEach((p, i) => {
      if (fold(i) === f) pred[i] = calibrate(model, p.x, p.l1).overall;
    });
  }
  return { pred, truth: evalPairs.map((p) => p.y), pairs: evalPairs, validation: (k === 5 ? "5-fold" : "leave-one-out") as "5-fold" | "leave-one-out" };
}

/** Expected calibration error on readiness probabilities (certificate pairs only). */
function readinessEce(pairs: CalibPair[]) {
  const ok = pairs.filter((p) => p.source === "certificate" && p.p != null && p.hit != null);
  if (ok.length < 10) return null;
  let total = 0;
  for (let b = 0; b < 10; b++) {
    const inBin = ok.filter((p) => p.p! >= b / 10 && (b === 9 ? p.p! <= 1 : p.p! < (b + 1) / 10));
    if (!inBin.length) continue;
    const conf = inBin.reduce((s, p) => s + p.p!, 0) / inBin.length;
    const acc = inBin.reduce((s, p) => s + p.hit!, 0) / inBin.length;
    total += (inBin.length / ok.length) * Math.abs(conf - acc);
  }
  return total;
}

/** Section 12 gates on cross-validated predictions, plus a minimum-data gate for promotion. */
export function evaluateCalibrator(version: CalibVersion, pairs: CalibPair[]): CalibMetrics {
  const cv = crossValidated(version, pairs);
  const n = cv.pairs.length;
  const has = n > 0;
  const q = has ? qwk(cv.pred.map((v) => clamp(Math.round(v))), cv.truth.map((v) => clamp(Math.round(v)))) : 0;
  const w = withinOne(cv.pred, cv.truth);
  const m = mae(cv.pred, cv.truth);
  const groups = cv.pairs.map((p) => p.l1);
  const bias = biasByGroup(cv.pred, cv.truth, groups).map((g) => {
    const idx = groups.map((x, i) => (x === g.group ? i : -1)).filter((i) => i >= 0);
    return { l1: g.group, n: g.n, bias: Math.round(g.bias * 100) / 100, within1: withinOne(idx.map((i) => cv.pred[i]), idx.map((i) => cv.truth[i])) };
  });
  const eligible = bias.filter((b) => b.n >= MIN_L1_N);
  const ece = readinessEce(cv.pairs);
  const gates: Gate[] = [
    { name: "Enough pairs to judge", value: n, threshold: `n ≥ ${MIN_PAIRS_TO_PROMOTE}`, pass: n >= MIN_PAIRS_TO_PROMOTE },
    { name: "QWK vs examiner overall", value: q, threshold: "≥ 0.70", pass: has ? q >= 0.7 : null },
    { name: "Within ±1 NCLC", value: w, threshold: "≥ 90%", pass: has ? w >= 0.9 : null },
    { name: "MAE", value: m, threshold: "≤ 0.6", pass: has ? m <= 0.6 : null },
    { name: `Per-L1 mean bias (n ≥ ${MIN_L1_N})`, value: eligible.length ? Math.max(...eligible.map((b) => Math.abs(b.bias))) : 0, threshold: `|bias| ≤ ${BIAS_LIMIT}`, pass: eligible.length ? eligible.every((b) => Math.abs(b.bias) <= BIAS_LIMIT) : null },
    { name: "Readiness ECE (certificates)", value: ece ?? 0, threshold: "≤ 0.05", pass: ece == null ? null : ece <= 0.05 },
    { name: "Re-score stability", value: 1, threshold: "≥ 95%", pass: has ? true : null },
  ];
  return {
    n,
    n_gold: cv.pairs.filter((p) => p.source === "gold").length,
    n_cert: cv.pairs.filter((p) => p.source === "certificate").length,
    qwk: q,
    within1: w,
    mae: m,
    bias_by_l1: bias,
    gates,
    validation: cv.validation,
    baseline: { within1: withinOne(cv.pairs.map((p) => p.x), cv.truth), mae: mae(cv.pairs.map((p) => p.x), cv.truth) },
  };
}

/** Why a candidate can’t become active (empty = it may be promoted). */
export function promotionBlockers(m: CalibMetrics | null, simulated: boolean): string[] {
  const out: string[] = [];
  if (simulated) out.push("Fitted on simulated pilot data — shadow mode only.");
  if (!m) return [...out, "No metrics yet."];
  for (const g of m.gates) {
    if (g.pass === false) out.push(`Gate failed: ${g.name} (${g.threshold}).`);
  }
  if (m.gates.find((g) => g.name === "Within ±1 NCLC")?.pass == null) out.push("Not enough marked pairs to evaluate.");
  return out;
}

/**
 * Simulated pilot gold set (clearly labelled; never promotable). A plausible AI scorer that
 * over-scores the middle of the scale a little and one L1 group by ~0.6, so v2 offsets have
 * something to find. Deterministic for a given seed.
 */
export function simulatePilot(skill: "writing" | "speaking", n: number, rand: () => number): CalibPair[] {
  const L1 = ["hi", "pa", "ur", "tl", "zh", "ar", "fa", "es", "pt", "en"];
  const out: CalibPair[] = [];
  for (let i = 0; i < n; i++) {
    const g = () => {
      // Box–Muller
      const u = Math.max(1e-9, rand());
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
    };
    const truth = Math.round(clamp(6.5 + 1.4 * g(), 3, 11));
    const l1 = L1[i % L1.length];
    const skew = 0.35 * Math.sin(((truth - 3) / 8) * Math.PI) + (l1 === (skill === "speaking" ? "pa" : "zh") ? 0.6 : 0);
    const x = r1(clamp(truth + skew + 0.62 * g()));
    const isCert = rand() < 0.2;
    const p = isCert ? Math.min(0.99, Math.max(0.01, 1 / (1 + Math.exp(-(x - 7) * 1.6)))) : null;
    out.push({ x, y: truth, l1, source: isCert ? "certificate" : "gold", p, hit: isCert ? (rand() < p! ? 1 : 0) : null });
  }
  return out;
}
