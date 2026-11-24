/**
 * PRD §10.6 — Motivation bandit. Thompson sampling with Beta(α, β) per (arm, context bucket).
 * Buckets = days_to_exam {<14, 14–60, >60} × streak {active, broken} × anxiety {y, n}.
 * Rewards in [0, 1] are fractional successes. Exploration floor 10%: with p = 0.1 an arm is chosen
 * uniformly at random so no arm is starved. Parameters live in a `bandit_state` table (mocked here).
 */

export type BanditState = Record<string, { a: number; b: number; n: number }>; // key = `${bucket}|${arm}`
export const EXPLORATION_FLOOR = 0.1;

export function bucketOf(ctx: { daysToExam: number | null; streakActive: boolean; anxiety: boolean }) {
  const d = ctx.daysToExam == null ? ">60" : ctx.daysToExam < 14 ? "<14" : ctx.daysToExam <= 60 ? "14-60" : ">60";
  return `${d}|${ctx.streakActive ? "active" : "broken"}|${ctx.anxiety ? "anx" : "calm"}`;
}

export const ALL_BUCKETS = ["<14", "14-60", ">60"].flatMap((d) => ["active", "broken"].flatMap((s) => ["anx", "calm"].map((a) => `${d}|${s}|${a}`)));

const key = (bucket: string, arm: string) => `${bucket}|${arm}`;
export function params(state: BanditState, bucket: string, arm: string) {
  return state[key(bucket, arm)] ?? { a: 1, b: 1, n: 0 };
}

// ── Beta sampling via two Gamma draws (Marsaglia–Tsang) ──
function gaussian(rand: () => number) {
  const u = Math.max(1e-12, rand());
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function gamma(shape: number, rand: () => number): number {
  if (shape < 1) return gamma(shape + 1, rand) * Math.pow(Math.max(1e-12, rand()), 1 / shape);
  const d = shape - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number;
    let v: number;
    do {
      x = gaussian(rand);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rand();
    if (u < 1 - 0.0331 * x ** 4) return d * v;
    if (Math.log(Math.max(1e-12, u)) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
export function sampleBeta(a: number, b: number, rand: () => number = Math.random) {
  const x = gamma(a, rand);
  const y = gamma(b, rand);
  return x / (x + y);
}

/** Picks an arm for a bucket; `explored` says whether the exploration floor made the choice. */
export function choose(state: BanditState, bucket: string, arms: string[], rand: () => number = Math.random): { arm: string; explored: boolean } {
  if (!arms.length) throw new Error("no arms");
  if (rand() < EXPLORATION_FLOOR) return { arm: arms[Math.floor(rand() * arms.length) % arms.length], explored: true };
  let best = arms[0];
  let bestV = -1;
  for (const arm of arms) {
    const p = params(state, bucket, arm);
    const v = sampleBeta(p.a, p.b, rand);
    if (v > bestV) (bestV = v), (best = arm);
  }
  return { arm: best, explored: false };
}

/** Fractional-success update: α += r, β += 1 − r (r clamped to [0, 1]). Returns a new state. */
export function update(state: BanditState, bucket: string, arm: string, reward: number): BanditState {
  const r = Math.min(1, Math.max(0, reward));
  const p = params(state, bucket, arm);
  return { ...state, [key(bucket, arm)]: { a: p.a + r, b: p.b + (1 - r), n: p.n + 1 } };
}

export function posteriorMean(state: BanditState, bucket: string, arm: string) {
  const p = params(state, bucket, arm);
  return p.a / (p.a + p.b);
}
