/** Which speaking topic to serve: at the learner's level, and one they haven't just done. */
import { MAX_STRETCH, orderByLevel } from "@/lib/core/level";
import type { SpeakingScenario } from "@/lib/types";

const KEY = "p7.speak.recent";
export function recentScenarios(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
/** Newest first, 12 kept. */
export function rememberScenario(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...recentScenarios().filter((x) => x !== id)].slice(0, 12)));
  } catch {}
}

/**
 * Index in `list`. Candidates are within 2 NCLC of the best fit (0.8 for a practice exam, whose level was chosen) and never more
 * than the usual stretch above the learner; among them an unseen topic, else the one done longest ago.
 */
export function pickNewScenario(list: SpeakingScenario[], level: number | null, recent: string[], o: { nearest?: boolean } = {}, rnd = Math.random): number {
  if (!list.length) return 0;
  const gap = (s: SpeakingScenario) => Math.abs(s.level_target - (level ?? 0));
  let near = list;
  if (level != null) {
    const ordered = o.nearest ? [...list].sort((a, b) => gap(a) - gap(b)) : orderByLevel(list, (s) => s.level_target, level);
    const best = ordered[0];
    near = ordered.filter((s) => s === best || (gap(s) - gap(best) <= (o.nearest ? 0.8 : 2) && (o.nearest || s.level_target <= level + MAX_STRETCH)));
  }
  const unseen = near.filter((s) => !recent.includes(s.id));
  const pick = unseen.length ? unseen[Math.floor(rnd() * unseen.length)] : [...near].sort((a, b) => recent.indexOf(b.id) - recent.indexOf(a.id))[0];
  return list.indexOf(pick);
}
