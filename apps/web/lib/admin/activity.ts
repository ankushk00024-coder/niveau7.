/**
 * Turns a learner's sessions + practice results into the admin views: per-day reports, the timeline, module breakdown,
 * streaks and a transparent engagement level. Pure and tested.
 */
import { EXAM_MODULES, MODULE_LABEL, STUDY_MODULES, type ModuleKey } from "./modules";
import type { ResultRow, SessionRow } from "./types";

export interface DayReport {
  day: string;
  seconds: number;
  sessions: SessionRow[];
  modules: { module: ModuleKey; seconds: number; sessions: number }[];
  results: ResultRow[];
  completed: number;
  exams: number;
}

export function dayReport(day: string, sessions: SessionRow[], results: ResultRow[]): DayReport {
  const ss = sessions.filter((s) => s.day === day).sort((a, b) => a.started_at.localeCompare(b.started_at));
  const rs = results.filter((r) => r.day === day).sort((a, b) => a.at.localeCompare(b.at));
  return {
    day,
    seconds: ss.reduce((a, s) => a + s.seconds, 0),
    sessions: ss,
    modules: byModule(ss),
    results: rs,
    completed: rs.filter((r) => r.completed).length,
    exams: rs.filter((r) => r.kind !== "practice").length,
  };
}

export function byModule(sessions: SessionRow[]): { module: ModuleKey; seconds: number; sessions: number }[] {
  const m = new Map<ModuleKey, { seconds: number; sessions: number }>();
  for (const s of sessions) {
    const v = m.get(s.module) ?? { seconds: 0, sessions: 0 };
    m.set(s.module, { seconds: v.seconds + s.seconds, sessions: v.sessions + 1 });
  }
  return [...m.entries()].map(([module, v]) => ({ module, ...v })).sort((a, b) => b.seconds - a.seconds);
}

/** Consecutive days with any activity, ending today (or yesterday, so today isn't "lost" before the learner opens the app). */
export function currentStreak(days: { day: string; seconds: number }[], today: string): number {
  const active = new Set(days.filter((d) => d.seconds > 0).map((d) => d.day));
  const shift = (iso: string, n: number) => {
    const [y, m, d] = iso.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return t.toISOString().slice(0, 10);
  };
  let cur = active.has(today) ? today : shift(today, -1);
  let n = 0;
  while (active.has(cur)) {
    n++;
    cur = shift(cur, -1);
  }
  return n;
}

export function sumSince(days: { day: string; seconds: number }[], fromDay: string): number {
  return days.filter((d) => d.day >= fromDay).reduce((a, d) => a + d.seconds, 0);
}

export interface Engagement {
  level: "high" | "moderate" | "low" | "inactive";
  label: string;
  reasons: string[];
}

/**
 * Transparent engagement level from three numbers the admin can see: active days in the last 14, minutes in the last 7
 * and days since the last activity.
 *   inactive: nothing for 14+ days (or never)
 *   high:     ≥ 8 active days of 14 and ≥ 150 min in 7 days
 *   moderate: ≥ 3 active days of 14 or ≥ 45 min in 7 days
 *   low:      anything else
 */
export function engagement(input: { activeDays14: number; minutes7: number; daysSinceLast: number | null }): Engagement {
  const { activeDays14, minutes7, daysSinceLast } = input;
  const facts = [`${activeDays14} active day${activeDays14 === 1 ? "" : "s"} in the last 14`, `${Math.round(minutes7)} min in the last 7 days`,
    daysSinceLast == null ? "no activity recorded yet" : daysSinceLast === 0 ? "active today" : `last active ${daysSinceLast} day${daysSinceLast === 1 ? "" : "s"} ago`];
  if (daysSinceLast == null || daysSinceLast >= 14) return { level: "inactive", label: "Inactive", reasons: [...facts, "Inactive = no activity for 14 days or more."] };
  if (activeDays14 >= 8 && minutes7 >= 150) return { level: "high", label: "Highly engaged", reasons: [...facts, "High = 8+ active days of 14 and 150+ min in 7 days."] };
  if (activeDays14 >= 3 || minutes7 >= 45) return { level: "moderate", label: "Moderately engaged", reasons: [...facts, "Moderate = 3+ active days of 14 or 45+ min in 7 days."] };
  return { level: "low", label: "Low engagement", reasons: [...facts, "Low = some activity in the last 14 days, below the moderate bar."] };
}

export function engagementFromDays(days: { day: string; seconds: number }[], today: string, lastActive: string | null, now = Date.now()): Engagement {
  const shift = (n: number) => {
    const [y, m, d] = today.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
  };
  const activeDays14 = days.filter((d) => d.day > shift(14) && d.seconds >= 60).length;
  const minutes7 = sumSince(days, shift(6)) / 60;
  const daysSinceLast = lastActive ? Math.floor((now - new Date(lastActive).getTime()) / 86_400_000) : null;
  return engagement({ activeDays14, minutes7, daysSinceLast });
}

/** Study vs navigation time and exam-prep time from sessions. */
export function splitTime(sessions: SessionRow[]): { study: number; exam: number; other: number } {
  let study = 0, exam = 0, other = 0;
  for (const s of sessions) {
    if (EXAM_MODULES.has(s.module)) exam += s.seconds;
    if (STUDY_MODULES.has(s.module)) study += s.seconds;
    else other += s.seconds;
  }
  return { study, exam, other };
}

/** Score progression points for one skill (or all exams) in time order. */
export function scoreSeries(results: ResultRow[], filter: (r: ResultRow) => boolean): { at: string; score: number }[] {
  return results.filter((r) => r.score != null && filter(r)).sort((a, b) => a.at.localeCompare(b.at)).map((r) => ({ at: r.at, score: Number(r.score) }));
}

export const moduleName = (m: string) => MODULE_LABEL[m as ModuleKey] ?? m;
