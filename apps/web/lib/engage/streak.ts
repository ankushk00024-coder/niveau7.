/**
 * PRD M5 Streak. A day qualifies at ≥ 15 effort minutes of which ≥ 8 on the weakest skill.
 * Two rest days per ISO week — chosen in advance, or applied automatically to missed past days —
 * never break the streak. Today never breaks it while still in progress. No streak-loss paywall, ever.
 */
import type { PracticeDay, Skill } from "@/lib/types";

/** The old quality-gated streak (kept for the weekly summary maths and its tests; the app shows lib/engage/duo-streak). */
export interface StreakInfo {
  current: number;
  best: number;
  today: { effort: number; weakest: number; qualified: boolean; rest: boolean };
  weakest_skill: Skill | null;
  days: { day: string; effort: number; weakest: number; qualified: boolean; rest: boolean; auto_rest: boolean; future: boolean; before?: boolean }[];
  rest_left_this_week: number;
}
import { isoAdd, weekday } from "@/lib/plan/planner";

export const QUALIFY_EFFORT = 15;
export const QUALIFY_WEAKEST = 8;
export const REST_PER_WEEK = 2;

export function qualifies(d: Pick<PracticeDay, "effort_minutes" | "weakest_skill_minutes">, weakestKnown: boolean) {
  return d.effort_minutes >= QUALIFY_EFFORT && (!weakestKnown || d.weakest_skill_minutes >= QUALIFY_WEAKEST);
}

/** Monday of the ISO week containing `iso`. */
export function weekStart(iso: string) {
  const wd = weekday(iso); // 0 = Sun
  return isoAdd(iso, -((wd + 6) % 7));
}

/** `bonusRest` = extra rest days granted per ISO week (e.g. a Draw-Day fresh-start boost), keyed by Monday. */
export function computeStreak(ledger: Record<string, PracticeDay>, today: string, weakest: Skill | null, windowDays = 28, bonusRest: Record<string, number> = {}): StreakInfo {
  const allowance = (wk: string) => REST_PER_WEEK + (bonusRest[wk] ?? 0);
  const known = !!weakest;
  const empty = (day: string): PracticeDay => ({ day, effort_minutes: 0, weakest_skill_minutes: 0, by_skill: {}, rest_day: false });
  // decide rest days per week: chosen first, then auto-applied to missed past days (max 2 per week)
  const restUsed = new Map<string, number>();
  const status = new Map<string, { qualified: boolean; rest: boolean; auto: boolean; before?: boolean }>();
  // the streak starts on the learner’s first practice day — earlier days are neither missed nor rest
  const firstDay = Object.values(ledger).filter((e) => e.effort_minutes > 0 || e.rest_day).map((e) => e.day).sort()[0] ?? today;
  const start = isoAdd(today, -(windowDays + 7));
  for (let d = start; d <= today; d = isoAdd(d, 1)) {
    if (d < firstDay) {
      status.set(d, { qualified: false, rest: false, auto: false, before: true });
      continue;
    }
    const e = ledger[d] ?? empty(d);
    const q = qualifies(e, known);
    const wk = weekStart(d);
    let rest = false;
    let auto = false;
    if (!q && e.rest_day && (restUsed.get(wk) ?? 0) < allowance(wk)) rest = true;
    else if (!q && d < today && (restUsed.get(wk) ?? 0) < allowance(wk)) (rest = true), (auto = true);
    if (rest) restUsed.set(wk, (restUsed.get(wk) ?? 0) + 1);
    status.set(d, { qualified: q, rest, auto });
  }
  // current streak: walk back from today; qualified days count, rest days bridge, a missed day stops it
  let current = 0;
  for (let d = today; d >= start; d = isoAdd(d, -1)) {
    const s = status.get(d)!;
    if (s.before) break;
    if (s.qualified) current++;
    else if (s.rest || d === today) continue;
    else break;
  }
  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = isoAdd(d, 1)) {
    const s = status.get(d)!;
    if (s.before) continue;
    if (s.qualified) best = Math.max(best, ++run);
    else if (!s.rest && d !== today) run = 0;
  }
  const t = ledger[today] ?? empty(today);
  const wk = weekStart(today);
  const days = [];
  for (let i = 13; i >= -6; i--) {
    const d = isoAdd(today, -i);
    const e = ledger[d] ?? empty(d);
    const s = status.get(d) ?? { qualified: false, rest: e.rest_day, auto: false };
    days.push({ day: d, effort: Math.round(e.effort_minutes), weakest: Math.round(e.weakest_skill_minutes), qualified: s.qualified, rest: s.rest || (d > today && e.rest_day), auto_rest: s.auto, future: d > today, before: !!(s as { before?: boolean }).before });
  }
  return {
    current,
    best: Math.max(best, current),
    today: { effort: Math.round(t.effort_minutes), weakest: Math.round(t.weakest_skill_minutes), qualified: qualifies(t, known), rest: t.rest_day },
    weakest_skill: weakest,
    days,
    rest_left_this_week: Math.max(0, allowance(wk) - (restUsed.get(wk) ?? 0) - Object.values(ledger).filter((e) => e.day > today && weekStart(e.day) === wk && e.rest_day).length),
  };
}
