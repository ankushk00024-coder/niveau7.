/** Which speaking topic to serve: at the learner's level, and one they haven't just done. */
import { pickFreshTopic } from "@/lib/core/topic-pick";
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
/** Newest first, 200 kept: more than all topics of every task together. */
export function rememberScenario(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...recentScenarios().filter((x) => x !== id)].slice(0, 200)));
  } catch {}
}

/** Index in `list` (rules in lib/core/topic-pick.ts). */
export function pickNewScenario(list: SpeakingScenario[], level: number | null, recent: string[], o: { nearest?: boolean } = {}, rnd = Math.random): number {
  return pickFreshTopic(list, level, recent, o, rnd);
}
