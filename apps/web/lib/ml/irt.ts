/**
 * PRD M6 — Rasch IRT for reading & listening (packages/ml/irt.ts in the target layout).
 * - item difficulty b on the logit scale; v0 prior b comes from the item's level_target (linear map)
 * - learner ability θ by EAP on a grid, with a Normal prior centred on the current estimate
 * - adaptive selection: maximum Fisher information at the current θ
 * - JMLE refit of b from pilot responses, only for items with n ≥ 30 responses
 */

/** NCLC points per logit in the v0 linear θ → NCLC map (calibrate on mocks later). */
export const NCLC_PER_LOGIT = 1.25;
export const NCLC_CENTRE = 7;
export const MIN_N_FOR_REFIT = 30;

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function bFromLevel(level: number) {
  return (level - NCLC_CENTRE) / NCLC_PER_LOGIT;
}
export function thetaFromNclc(nclc: number) {
  return (nclc - NCLC_CENTRE) / NCLC_PER_LOGIT;
}
export function nclcFromTheta(theta: number) {
  return clamp(NCLC_CENTRE + NCLC_PER_LOGIT * theta, 2, 12);
}
export function nclcSdFromSe(se: number) {
  return se * NCLC_PER_LOGIT;
}

export function pCorrect(theta: number, b: number, a = 1) {
  return 1 / (1 + Math.exp(-a * (theta - b)));
}
export function information(theta: number, b: number, a = 1) {
  const p = pCorrect(theta, b, a);
  return a * a * p * (1 - p);
}

export type Resp = { b: number; correct: boolean; a?: number };

/** Expected-a-posteriori θ with posterior SD (grid quadrature, −5…5). */
export function eap(responses: Resp[], priorMean = 0, priorSd = 1): { theta: number; se: number } {
  let sw = 0;
  let s1 = 0;
  let s2 = 0;
  for (let t = -5; t <= 5.0001; t += 0.05) {
    let logL = -((t - priorMean) ** 2) / (2 * priorSd * priorSd);
    for (const r of responses) {
      const p = pCorrect(t, r.b, r.a ?? 1);
      logL += Math.log(r.correct ? p : 1 - p);
    }
    const w = Math.exp(logL);
    sw += w;
    s1 += w * t;
    s2 += w * t * t;
  }
  const theta = s1 / sw;
  const v = Math.max(1e-6, s2 / sw - theta * theta);
  return { theta, se: Math.sqrt(v) };
}

/**
 * Next item: the candidate with the most information at θ, minus an exposure penalty
 * (e.g. seen recently). Ties keep the earlier candidate so callers can order by preference.
 */
export function selectNext<T extends { id: string; b: number; penalty?: number }>(theta: number, candidates: T[]): T | null {
  let best: T | null = null;
  let bestScore = -Infinity;
  for (const c of candidates) {
    const s = information(theta, c.b) - (c.penalty ?? 0);
    if (s > bestScore + 1e-12) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

export type PilotResponse = { person: string; item: string; correct: boolean };

/**
 * Joint maximum likelihood (JMLE) for the Rasch model. Persons/items with perfect or zero scores are
 * left out of the estimation (their parameters are infinite in JMLE). Item difficulties are anchored
 * so their mean equals the mean of `anchor` (the v0 level-based b) — that keeps the scale meaningful.
 * Applies the usual (L − 1)/L bias correction.
 */
export function fitRasch(responses: PilotResponse[], anchor: Record<string, number>, iterations = 60): { b: Record<string, number>; theta: Record<string, number>; n: Record<string, number> } {
  const byItem = new Map<string, PilotResponse[]>();
  const byPerson = new Map<string, PilotResponse[]>();
  for (const r of responses) {
    (byItem.get(r.item) ?? byItem.set(r.item, []).get(r.item)!).push(r);
    (byPerson.get(r.person) ?? byPerson.set(r.person, []).get(r.person)!).push(r);
  }
  const n: Record<string, number> = {};
  for (const [i, rs] of byItem) n[i] = rs.length;
  const extreme = (rs: PilotResponse[]) => {
    const k = rs.filter((r) => r.correct).length;
    return k === 0 || k === rs.length;
  };
  const items = [...byItem.keys()].filter((i) => !extreme(byItem.get(i)!));
  const persons = [...byPerson.keys()].filter((p) => !extreme(byPerson.get(p)!));
  const itemSet = new Set(items);
  const personSet = new Set(persons);
  const b: Record<string, number> = Object.fromEntries(items.map((i) => [i, anchor[i] ?? 0]));
  const theta: Record<string, number> = Object.fromEntries(persons.map((p) => [p, 0]));
  const anchorMean = items.length ? items.reduce((s, i) => s + (anchor[i] ?? 0), 0) / items.length : 0;

  for (let it = 0; it < iterations; it++) {
    for (const p of persons) {
      let g = 0;
      let h = 0;
      for (const r of byPerson.get(p)!) {
        if (!itemSet.has(r.item)) continue;
        const pr = pCorrect(theta[p], b[r.item]);
        g += (r.correct ? 1 : 0) - pr;
        h += pr * (1 - pr);
      }
      if (h > 1e-9) theta[p] = clamp(theta[p] + clamp(g / h, -1, 1), -6, 6);
    }
    for (const i of items) {
      let g = 0;
      let h = 0;
      for (const r of byItem.get(i)!) {
        if (!personSet.has(r.person)) continue;
        const pr = pCorrect(theta[r.person], b[i]);
        g += pr - (r.correct ? 1 : 0);
        h += pr * (1 - pr);
      }
      if (h > 1e-9) b[i] = clamp(b[i] + clamp(g / h, -1, 1), -6, 6);
    }
    // anchor the item mean
    const m = items.reduce((s, i) => s + b[i], 0) / Math.max(1, items.length);
    for (const i of items) b[i] += anchorMean - m;
  }
  const L = items.length;
  if (L > 1) {
    const corr = (L - 1) / L;
    for (const i of items) b[i] = anchorMean + (b[i] - anchorMean) * corr;
  }
  return { b, theta, n };
}

/** Pearson correlation (used by the IRT recovery check and the admin calibration panel). */
export function pearson(xs: number[], ys: number[]) {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return NaN;
  const mx = xs.slice(0, n).reduce((a, b) => a + b, 0) / n;
  const my = ys.slice(0, n).reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** Deterministic PRNG + standard normal, for simulations (tests and the admin pilot simulator). */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function normal(rand: () => number) {
  const u = Math.max(1e-12, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Simulates a pilot: `persons` virtual learners θ ~ N(0,1) answering every item with true difficulty. */
export function simulatePilot(trueB: Record<string, number>, persons: number, seed = 7): PilotResponse[] {
  const rand = mulberry32(seed);
  const out: PilotResponse[] = [];
  for (let p = 0; p < persons; p++) {
    const th = normal(rand);
    for (const [item, b] of Object.entries(trueB)) out.push({ person: `sim${p}`, item, correct: rand() < pCorrect(th, b) });
  }
  return out;
}
