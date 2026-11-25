/**
 * PRD M9 Results Loop + Results Wall. Pure functions, unit-tested.
 * - Each certificate is linked to the predictions made in the 14 days before `test_date`
 *   (the latest level-history point per skill in that window) → `(prediction, actual)` pairs.
 * - A Results Wall story is the learner's own journey: first estimate → certified level, in weeks.
 */
import { pAtTarget } from "@/lib/core/readiness";
import { withinOne, mae } from "@/lib/ml/metrics";
import type { LevelPoint, Skill } from "@/lib/types";

export const LINK_WINDOW_DAYS = 14;
const DAY = 864e5;
const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export interface LinkedPrediction {
  skill: Skill;
  actual: number;
  predicted: number | null;
  predicted_sd: number | null;
  predicted_at: string | null;
  target: number | null;
  p_at_target: number | null;
  hit: 0 | 1 | null;
  abs_err: number | null;
}

function endOfDay(iso: string) {
  return new Date(`${iso}T23:59:59.999Z`).getTime();
}

/** Latest prediction per skill made in [test_date − 14 d, test_date]. */
export function linkPredictions(testDate: string, actual: Partial<Record<Skill, number>>, history: LevelPoint[], targets: Partial<Record<Skill, number>> = {}): LinkedPrediction[] {
  const end = endOfDay(testDate);
  const start = end - LINK_WINDOW_DAYS * DAY - DAY + 1;
  const out: LinkedPrediction[] = [];
  for (const skill of SKILLS) {
    const a = actual[skill];
    if (a == null) continue;
    const pts = history
      .filter((h) => h.skill === skill)
      .filter((h) => {
        const t = new Date(h.at).getTime();
        return t >= start && t <= end;
      })
      .sort((x, y) => (x.at < y.at ? 1 : -1));
    const p = pts[0];
    const target = targets[skill] ?? null;
    const pt = p && target != null ? pAtTarget(p.mean, p.sd, target) : null;
    out.push({
      skill,
      actual: a,
      predicted: p ? Math.round(p.mean * 10) / 10 : null,
      predicted_sd: p ? Math.round(p.sd * 100) / 100 : null,
      predicted_at: p?.at ?? null,
      target,
      p_at_target: pt == null ? null : Math.round(pt * 1000) / 1000,
      hit: target == null ? null : a >= target ? 1 : 0,
      abs_err: p ? Math.round(Math.abs(p.mean - a) * 10) / 10 : null,
    });
  }
  return out;
}

export interface WallStory {
  skill: Skill;
  from: number;
  to: number;
  weeks: number;
  others: { skill: Skill; nclc: number }[];
}

/** The learner's biggest certified gain since their first estimate (null without a starting point). */
export function wallStory(testDate: string, actual: Partial<Record<Skill, number>>, history: LevelPoint[]): WallStory | null {
  const end = endOfDay(testDate);
  const cands = SKILLS.filter((s) => actual[s] != null)
    .map((skill) => {
      const first = history.filter((h) => h.skill === skill && new Date(h.at).getTime() <= end).sort((a, b) => (a.at < b.at ? -1 : 1))[0];
      if (!first) return null;
      const weeks = Math.max(1, Math.round((end - new Date(first.at).getTime()) / (7 * DAY)));
      return { skill, from: Math.round(first.mean * 10) / 10, to: actual[skill]!, weeks };
    })
    .filter((x): x is { skill: Skill; from: number; to: number; weeks: number } => !!x);
  if (!cands.length) return null;
  const best = [...cands].sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  return { ...best, others: SKILLS.filter((s) => s !== best.skill && actual[s] != null).map((s) => ({ skill: s, nclc: actual[s]! })) };
}

/** Prediction accuracy per skill over linked pairs (what the public report shows). */
export function predictionAccuracy(pairs: { skill: Skill; predicted: number | null; actual: number }[]) {
  return SKILLS.map((skill) => {
    const ok = pairs.filter((p) => p.skill === skill && p.predicted != null);
    return { skill, n: ok.length, within1: withinOne(ok.map((p) => p.predicted!), ok.map((p) => p.actual)), mae: mae(ok.map((p) => p.predicted!), ok.map((p) => p.actual)) };
  });
}
