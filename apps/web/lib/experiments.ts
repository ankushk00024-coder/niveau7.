/**
 * Deterministic experiment assignment (mirrors the PostHog feature flag so the variant is stable
 * across devices once the user id is known). M7 DoD: A/B "squad vs solo" — flag key `squad_vs_solo`.
 */
export const EXPERIMENTS = {
  squad_vs_solo: { variants: ["squad", "solo"] as const, description: "Squad matching offered vs solo plan only" },
} as const;
export type ExperimentKey = keyof typeof EXPERIMENTS;

/** FNV-1a 32-bit hash → [0, 1). */
export function hashUnit(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 4294967296;
}

export function assign<K extends ExperimentKey>(key: K, userId: string): (typeof EXPERIMENTS)[K]["variants"][number] {
  const v = EXPERIMENTS[key].variants;
  return v[Math.floor(hashUnit(`${key}:${userId}`) * v.length) % v.length];
}
