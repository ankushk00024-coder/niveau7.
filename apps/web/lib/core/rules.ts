/**
 * PRD §10.7 — exam rules. TODO(supabase): seed `exam_rules` with valid_from / valid_to.
 */
import type { ConvExam } from "./nclc";

export const EXAM_RULES: Record<ConvExam, { retakeGapDays: number; validityYears: number }> = {
  TEF_CANADA: { retakeGapDays: 20, validityYears: 2 },
  TCF_CANADA: { retakeGapDays: 30, validityYears: 2 },
};

/** TCF re-marking is suspended for sessions from this date (≈ 1 year). */
export const TCF_REMARK_SUSPENDED_FROM = "2026-09-01";
export const TCF_REMARK_SUSPENDED_TO = "2027-08-31";

/** Parses YYYY-MM-DD as a calendar date (UTC midnight) so time zones never shift the day. */
export function parseDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
  return d;
}

export function toIso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number) {
  const d = parseDate(iso);
  if (!d) throw new Error("invalid date");
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/** Adds whole years; 29 Feb rolls to 28 Feb in non-leap years. */
export function addYears(iso: string, years: number) {
  const d = parseDate(iso);
  if (!d) throw new Error("invalid date");
  const y = d.getUTCFullYear() + years;
  const m = d.getUTCMonth();
  const day = Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
  return toIso(new Date(Date.UTC(y, m, day)));
}

export function examDates(exam: ConvExam, testDate: string, today = toIso(new Date())) {
  const r = EXAM_RULES[exam];
  const expires = addYears(testDate, r.validityYears);
  const earliestRetake = addDays(testDate, r.retakeGapDays);
  const remarkSuspended = exam === "TCF_CANADA" && testDate >= TCF_REMARK_SUSPENDED_FROM && testDate <= TCF_REMARK_SUSPENDED_TO;
  return {
    expires,
    expired: expires <= today,
    earliestRetake,
    canRetakeNow: earliestRetake <= today,
    retakeGapDays: r.retakeGapDays,
    remarkSuspended,
  };
}
