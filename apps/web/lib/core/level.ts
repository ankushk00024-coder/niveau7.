/**
 * Level matching (team decision 26 Nov): every feature serves content at the learner's own level — no jump up.
 * A beginner never gets content more than one NCLC level above where they are; a strong learner gets the hard stuff.
 */
export const MAX_STRETCH = 1; // NCLC levels above the learner we allow

/** Overall level: mean of measured skills, else the level check / self-estimate, else null (unknown). */
export function overallLevel(estimates: { nclc_mean: number }[] | null | undefined, frenchEstimate?: number | null): number | null {
  if (estimates?.length) return estimates.reduce((a, e) => a + e.nclc_mean, 0) / estimates.length;
  return typeof frenchEstimate === "number" ? frenchEstimate : null;
}

/** Items ordered best-fit first: within reach (≤ level + stretch) by closeness, then the rest from easiest up. */
export function orderByLevel<T>(items: T[], levelOf: (t: T) => number, level: number | null): T[] {
  if (level == null) return items;
  const within = items.filter((i) => levelOf(i) <= level + MAX_STRETCH).sort((a, b) => Math.abs(levelOf(a) - level) - Math.abs(levelOf(b) - level));
  const above = items.filter((i) => levelOf(i) > level + MAX_STRETCH).sort((a, b) => levelOf(a) - levelOf(b));
  return [...within, ...above];
}

/** Index of the item to serve: a random pick among the 2 best fits (variety without a level hike). */
export function pickIndexForLevel<T>(items: T[], levelOf: (t: T) => number, level: number | null, rnd = Math.random): number {
  if (!items.length) return 0;
  if (level == null) return Math.floor(rnd() * items.length);
  const ordered = orderByLevel(items, levelOf, level);
  const best = ordered.slice(0, Math.min(2, ordered.length)).filter((i, k) => k === 0 || levelOf(i) <= level + MAX_STRETCH);
  return items.indexOf(best[Math.floor(rnd() * best.length)]);
}

/** Examiner pressure that suits the level (1 gentle … 5 demanding). */
export function pressureForLevel(level: number | null) {
  if (level == null) return 3;
  return level < 3 ? 1 : level < 4.5 ? 2 : level < 6.5 ? 3 : 4;
}
