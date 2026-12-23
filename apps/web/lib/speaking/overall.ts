/**
 * Overall speaking NCLC — anchored, never a plain average (team rule, 23 Dec).
 *
 * 1. The anchor is the LOWEST core competency: grammar, vocabulary (lexicon) or task achievement.
 * 2. The other criteria (coherence, fluency, pronunciation, and the two stronger core ones) can move the result
 *    by half the gap between their mean and the anchor:
 *      - upwards by at most +1.0 level (ceiling = anchor + 1), so grammar at NCLC 3.x can never end above NCLC 4.x,
 *        however natural the speaker sounds;
 *      - downwards with no floor (weak coherence or fluency still pulls the level down).
 * 3. Rounded to one decimal, kept on the NCLC 1–12 scale.
 */
export const CORE_KEYS = ["grammar", "lexicon", "task"] as const;
export const MAX_LIFT = 1;

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number) => Math.min(12, Math.max(1, n));

export interface AnchoredOverall {
  overall: number;
  /** Lowest core competency (the anchor) and which one it is. */
  anchor: number;
  anchorKey: (typeof CORE_KEYS)[number] | null;
  /** Highest the overall could reach: anchor + 1. */
  ceiling: number;
  /** True when the stronger criteria would have pushed it higher and the ceiling stopped them. */
  capped: boolean;
}

export function anchoredOverall(criteria: Record<string, number> | { key: string; nclc: number }[]): AnchoredOverall {
  const map: Record<string, number> = Array.isArray(criteria) ? Object.fromEntries(criteria.map((c) => [c.key, c.nclc])) : { ...criteria };
  const entries = Object.entries(map).filter(([, v]) => Number.isFinite(v));
  if (!entries.length) return { overall: 1, anchor: 1, anchorKey: null, ceiling: 2, capped: false };
  const core = CORE_KEYS.filter((k) => Number.isFinite(map[k])).map((k) => [k, map[k]] as const);
  // No core criterion scored (shouldn't happen): fall back to the lowest criterion as anchor.
  const [anchorKey, anchor] = core.length
    ? core.reduce((lo, c) => (c[1] < lo[1] ? c : lo))
    : ([null, Math.min(...entries.map(([, v]) => v))] as const);
  const rest = entries.filter(([k]) => k !== anchorKey).map(([, v]) => v);
  const restMean = rest.length ? rest.reduce((a, b) => a + b, 0) / rest.length : anchor;
  const wanted = anchor + (restMean - anchor) / 2;
  const ceiling = anchor + MAX_LIFT;
  const overall = r1(clamp(Math.min(wanted, ceiling)));
  return { overall, anchor: r1(anchor), anchorKey: (anchorKey as AnchoredOverall["anchorKey"]) ?? null, ceiling: r1(ceiling), capped: wanted > ceiling + 1e-9 };
}
