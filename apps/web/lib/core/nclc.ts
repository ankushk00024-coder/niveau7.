/**
 * PRD §10.7 — NCLC conversion tables for TEF Canada and TCF Canada.
 * Source: IRCC Express Entry language test results page. Verify before release.
 * TODO(supabase): move to the `exam_conversion_tables` seed with `valid_from` so updates need no code change.
 */
import type { Skill } from "@/lib/types";

export type ConvExam = "TEF_CANADA" | "TCF_CANADA";
type Band = { nclc: number; min: number; max: number };

/** Lowest NCLC returned when a score is under the NCLC 4 band. Shown as "below 4". */
export const BELOW_MIN = 3;

export const TABLES: Record<ConvExam, Record<Skill, Band[]>> = {
  // TEF Canada — "Équivalence ancien score" column
  TEF_CANADA: {
    speaking: [
      { nclc: 10, min: 393, max: 450 },
      { nclc: 9, min: 371, max: 392 },
      { nclc: 8, min: 349, max: 370 },
      { nclc: 7, min: 310, max: 348 },
      { nclc: 6, min: 271, max: 309 },
      { nclc: 5, min: 226, max: 270 },
      { nclc: 4, min: 181, max: 225 },
    ],
    listening: [
      { nclc: 10, min: 316, max: 360 },
      { nclc: 9, min: 298, max: 315 },
      { nclc: 8, min: 280, max: 297 },
      { nclc: 7, min: 249, max: 279 },
      { nclc: 6, min: 217, max: 248 },
      { nclc: 5, min: 181, max: 216 },
      { nclc: 4, min: 145, max: 180 },
    ],
    reading: [
      { nclc: 10, min: 263, max: 300 },
      { nclc: 9, min: 248, max: 262 },
      { nclc: 8, min: 233, max: 247 },
      { nclc: 7, min: 207, max: 232 },
      { nclc: 6, min: 181, max: 206 },
      { nclc: 5, min: 151, max: 180 },
      { nclc: 4, min: 121, max: 150 },
    ],
    writing: [
      { nclc: 10, min: 393, max: 450 },
      { nclc: 9, min: 371, max: 392 },
      { nclc: 8, min: 349, max: 370 },
      { nclc: 7, min: 310, max: 348 },
      { nclc: 6, min: 271, max: 309 },
      { nclc: 5, min: 226, max: 270 },
      { nclc: 4, min: 181, max: 225 },
    ],
  },
  TCF_CANADA: {
    speaking: [
      { nclc: 10, min: 16, max: 20 },
      { nclc: 9, min: 14, max: 15 },
      { nclc: 8, min: 12, max: 13 },
      { nclc: 7, min: 10, max: 11 },
      { nclc: 6, min: 7, max: 9 },
      { nclc: 5, min: 6, max: 6 },
      { nclc: 4, min: 4, max: 5 },
    ],
    listening: [
      { nclc: 10, min: 549, max: 699 },
      { nclc: 9, min: 523, max: 548 },
      { nclc: 8, min: 503, max: 522 },
      { nclc: 7, min: 458, max: 502 },
      { nclc: 6, min: 398, max: 457 },
      { nclc: 5, min: 369, max: 397 },
      { nclc: 4, min: 331, max: 368 },
    ],
    reading: [
      { nclc: 10, min: 549, max: 699 },
      { nclc: 9, min: 524, max: 548 },
      { nclc: 8, min: 499, max: 523 },
      { nclc: 7, min: 453, max: 498 },
      { nclc: 6, min: 406, max: 452 },
      { nclc: 5, min: 375, max: 405 },
      { nclc: 4, min: 342, max: 374 },
    ],
    writing: [
      { nclc: 10, min: 16, max: 20 },
      { nclc: 9, min: 14, max: 15 },
      { nclc: 8, min: 12, max: 13 },
      { nclc: 7, min: 10, max: 11 },
      { nclc: 6, min: 7, max: 9 },
      { nclc: 5, min: 6, max: 6 },
      { nclc: 4, min: 4, max: 5 },
    ],
  },
};

/** Valid input range per exam + skill (what the certificate can show). */
export const SCORE_RANGE: Record<ConvExam, Record<Skill, { min: number; max: number }>> = {
  TEF_CANADA: {
    speaking: { min: 0, max: 450 },
    listening: { min: 0, max: 360 },
    reading: { min: 0, max: 300 },
    writing: { min: 0, max: 450 },
  },
  TCF_CANADA: {
    speaking: { min: 0, max: 20 },
    listening: { min: 100, max: 699 },
    reading: { min: 100, max: 699 },
    writing: { min: 0, max: 20 },
  },
};

export const SKILLS: Skill[] = ["listening", "reading", "writing", "speaking"];

export type ScoreIssue = "not_a_number" | "not_integer" | "below_range" | "above_range" | "tef_new_scale";

export type SkillResult =
  | { ok: true; skill: Skill; score: number; nclc: number; belowMin: boolean }
  | { ok: false; skill: Skill; issue: ScoreIssue };

/** Converts one raw score to NCLC. Integers only, within the certificate range. */
export function toNclc(exam: ConvExam, skill: Skill, score: number): SkillResult {
  if (typeof score !== "number" || Number.isNaN(score)) return { ok: false, skill, issue: "not_a_number" };
  if (!Number.isInteger(score)) return { ok: false, skill, issue: "not_integer" };
  const range = SCORE_RANGE[exam][skill];
  if (score < range.min) return { ok: false, skill, issue: "below_range" };
  if (score > range.max) {
    // TEF results also show a newer 0–699 scale. A value above the "ancien score"
    // maximum but within 699 almost always means the wrong column was used.
    if (exam === "TEF_CANADA" && score <= 699) return { ok: false, skill, issue: "tef_new_scale" };
    return { ok: false, skill, issue: "above_range" };
  }
  const band = TABLES[exam][skill].find((b) => score >= b.min && score <= b.max);
  if (band) return { ok: true, skill, score, nclc: band.nclc, belowMin: false };
  return { ok: true, skill, score, nclc: BELOW_MIN, belowMin: true };
}

export function nclcLabel(n: number) {
  return n <= BELOW_MIN ? "<4" : n >= 10 ? "10+" : String(n);
}
