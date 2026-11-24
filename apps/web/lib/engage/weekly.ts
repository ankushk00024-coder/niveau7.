/**
 * PRD M7 — weekly reset ceremony: the Monday summary card (effort, meter movement, next week’s focus).
 */
import type { LevelPoint, PracticeDay, Skill } from "@/lib/types";
import { isoAdd } from "@/lib/plan/planner";
import { qualifies, weekStart } from "./streak";

export interface WeeklySummary {
  week_start: string; // Monday of the week being summarised
  effort_minutes: number;
  qualified_days: number;
  active_days: number;
  by_skill: Partial<Record<Skill, number>>;
  movement: { skill: Skill; from: number; to: number; delta: number }[];
  focus: Skill | null;
  best_day: string | null;
}

const SK: Skill[] = ["listening", "reading", "writing", "speaking"];

/** Summary of the last full week (Mon–Sun) before `today`. */
export function weeklySummary(ledger: Record<string, PracticeDay>, history: LevelPoint[], today: string, focus: Skill | null, weakestKnown: boolean): WeeklySummary {
  const thisMonday = weekStart(today);
  const start = isoAdd(thisMonday, -7);
  const end = isoAdd(thisMonday, -1);
  let effort = 0;
  let qualified = 0;
  let active = 0;
  let best: { day: string; m: number } | null = null;
  const by: Partial<Record<Skill, number>> = {};
  for (let d = start; d <= end; d = isoAdd(d, 1)) {
    const e = ledger[d];
    if (!e) continue;
    effort += e.effort_minutes;
    if (e.effort_minutes > 0) active++;
    if (qualifies(e, weakestKnown)) qualified++;
    if (!best || e.effort_minutes > best.m) best = { day: d, m: e.effort_minutes };
    for (const [k, v] of Object.entries(e.by_skill)) by[k as Skill] = (by[k as Skill] ?? 0) + (v ?? 0);
  }
  const startT = `${start}T00:00:00`;
  const endT = `${thisMonday}T00:00:00`;
  const movement = SK.flatMap((s) => {
    const pts = history.filter((p) => p.skill === s).sort((a, b) => a.at.localeCompare(b.at));
    const before = [...pts].reverse().find((p) => p.at < startT);
    const inWeek = pts.filter((p) => p.at >= startT && p.at < endT);
    if (!inWeek.length) return [];
    const from = (before ?? inWeek[0]).mean;
    const to = inWeek[inWeek.length - 1].mean;
    return [{ skill: s, from: round(from), to: round(to), delta: round(to - from) }];
  });
  return { week_start: start, effort_minutes: Math.round(effort), qualified_days: qualified, active_days: active, by_skill: by, movement, focus, best_day: best && best.m > 0 ? best.day : null };
}

const round = (x: number) => Math.round(x * 10) / 10;
