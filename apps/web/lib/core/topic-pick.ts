/** Which writing or speaking topic to serve: at the learner's level, and one they haven't done yet. */
import { MAX_STRETCH, orderByLevel } from "./level";

/**
 * Index in `list`. `done` = topic ids, newest first.
 * 1. a new topic within 2 NCLC of the best fit (1 for a practice exam, whose level was chosen), never above the usual stretch;
 * 2. with `widen` (the learner asked for another one): else the closest new topic they can still manage;
 * 3. else the one done longest ago.
 */
export function pickFreshTopic<T extends { id: string; level_target: number }>(list: T[], level: number | null, done: string[], o: { nearest?: boolean; widen?: boolean } = {}, rnd = Math.random): number {
  if (!list.length) return 0;
  if (level != null && !Number.isFinite(level)) level = null; // unknown
  const gap = (s: T) => Math.abs(s.level_target - (level ?? 0));
  let near = list;
  let reach = list;
  if (level != null) {
    const ordered = o.nearest ? [...list].sort((a, b) => gap(a) - gap(b)) : orderByLevel(list, (s) => s.level_target, level);
    const best = ordered[0];
    near = ordered.filter((s) => s === best || (gap(s) - gap(best) <= (o.nearest ? 0.8 : 2) && (o.nearest || s.level_target <= level + MAX_STRETCH)));
    reach = !o.widen ? near : ordered.filter((s) => s === best || s.level_target <= level + MAX_STRETCH);
  }
  const fresh = near.filter((s) => !done.includes(s.id));
  const pick = fresh.length ? fresh[Math.floor(rnd() * fresh.length)] : (reach.find((s) => !done.includes(s.id)) ?? [...reach].sort((a, b) => done.indexOf(b.id) - done.indexOf(a.id))[0]);
  return list.indexOf(pick);
}
