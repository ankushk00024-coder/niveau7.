/**
 * PRD §10.4 / §12 evaluation metrics. Pure functions, unit-tested.
 * TODO(packages/ml): move into the shared package when the monorepo grows.
 */

/** Quadratic weighted kappa on integer ratings in [min, max]. */
export function qwk(a: number[], b: number[], min = 1, max = 12): number {
  if (a.length !== b.length || a.length === 0) throw new Error("qwk: arrays must be the same non-zero length");
  const k = max - min + 1;
  const O = Array.from({ length: k }, () => new Array(k).fill(0));
  const ha = new Array(k).fill(0);
  const hb = new Array(k).fill(0);
  for (let i = 0; i < a.length; i++) {
    const x = Math.round(a[i]) - min;
    const y = Math.round(b[i]) - min;
    if (x < 0 || x >= k || y < 0 || y >= k) throw new Error("qwk: rating out of range");
    O[x][y]++;
    ha[x]++;
    hb[y]++;
  }
  const n = a.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const w = ((i - j) * (i - j)) / ((k - 1) * (k - 1));
      num += w * O[i][j];
      den += w * ((ha[i] * hb[j]) / n);
    }
  }
  return den === 0 ? 1 : 1 - num / den;
}

/** Share of pairs whose rounded levels differ by at most 1. */
export function withinOne(a: number[], b: number[]) {
  if (a.length !== b.length || a.length === 0) return 0;
  return a.filter((x, i) => Math.abs(Math.round(x) - Math.round(b[i])) <= 1).length / a.length;
}

export function mae(a: number[], b: number[]) {
  if (a.length !== b.length || a.length === 0) return 0;
  return a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
}

/** Expected calibration error for probabilities vs binary outcomes, equal-width bins. */
export function ece(p: number[], y: (0 | 1)[], bins = 10) {
  if (p.length !== y.length || p.length === 0) return 0;
  let total = 0;
  for (let b = 0; b < bins; b++) {
    const lo = b / bins;
    const hi = (b + 1) / bins;
    const idx = p.map((_, i) => i).filter((i) => p[i] >= lo && (b === bins - 1 ? p[i] <= hi : p[i] < hi));
    if (!idx.length) continue;
    const conf = idx.reduce((s, i) => s + p[i], 0) / idx.length;
    const acc = idx.reduce((s, i) => s + y[i], 0) / idx.length;
    total += (idx.length / p.length) * Math.abs(conf - acc);
  }
  return total;
}

/** Mean (predicted − truth) per group. Positive = we over-score that group. */
export function biasByGroup(pred: number[], truth: number[], groups: string[]) {
  const m = new Map<string, { n: number; sum: number }>();
  pred.forEach((p, i) => {
    const g = m.get(groups[i]) ?? { n: 0, sum: 0 };
    m.set(groups[i], { n: g.n + 1, sum: g.sum + (p - truth[i]) });
  });
  return [...m.entries()].map(([group, v]) => ({ group, n: v.n, bias: v.sum / v.n })).sort((a, b) => b.n - a.n);
}

/** Section 12 gates. `pass` is null when a gate can't be evaluated yet. */
export function writingGates(pred: number[], truth: number[], groups: string[]) {
  const q = pred.length ? qwk(pred, truth) : 0;
  const w = withinOne(pred, truth);
  const m = mae(pred, truth);
  const bias = biasByGroup(pred, truth, groups);
  const eligible = bias.filter((b) => b.n >= 20);
  return {
    qwk: q,
    within1: w,
    mae: m,
    bias,
    gates: [
      { name: "QWK vs examiner overall", value: q, threshold: "≥ 0.70", pass: pred.length ? q >= 0.7 : null },
      { name: "Within ±1 NCLC", value: w, threshold: "≥ 90%", pass: pred.length ? w >= 0.9 : null },
      { name: "MAE", value: m, threshold: "≤ 0.6", pass: pred.length ? m <= 0.6 : null },
      {
        name: "Per-L1 mean bias (n ≥ 20)",
        value: eligible.length ? Math.max(...eligible.map((b) => Math.abs(b.bias))) : 0,
        threshold: "|bias| ≤ 0.3",
        pass: eligible.length ? eligible.every((b) => Math.abs(b.bias) <= 0.3) : null,
      },
    ],
  };
}

/** Until the gold set reaches 150 samples per skill, scores are labelled "Beta estimate". */
export const GOLD_TARGET = 150;
