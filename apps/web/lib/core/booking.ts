/**
 * PRD A6 Strategist — Booking Strategist (deterministic; the LLM only rewords later).
 * Inputs: readiness forecast, desired timeline, test validity, retake gaps → a suggested sitting window
 * and an "if you don't hit 7" fallback date. Informational only.
 */
import { addDays, addYears, EXAM_RULES } from "./rules";
import type { ConvExam } from "./nclc";

export interface BookingInput {
  today: string;
  exam: ConvExam;
  /** weeks until readiness ≥ 80% (null = not forecastable yet) */
  weeksTo80: number | null;
  /** date the learner needs results by (e.g. Express Entry profile), or null */
  deadline: string | null;
  /** typical delay between sitting and results — confirm with the test centre */
  resultsWeeks: number;
  /** how far ahead seats are usually booked at the learner’s centre */
  leadWeeks: number;
}
export type BookingStatus = "ok" | "tight" | "conflict" | "no_deadline" | "unknown";
export interface BookingAdvice {
  status: BookingStatus;
  earliestBookable: string;
  readyDate: string | null;
  latestSitting: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  fallbackSitting: string | null;
  fallbackResults: string | null;
  fallbackFits: boolean | null;
  validUntil: string | null;
  retakeGapDays: number;
}

const max = (a: string, b: string) => (a > b ? a : b);

export function bookingAdvice(i: BookingInput): BookingAdvice {
  const rules = EXAM_RULES[i.exam];
  const earliestBookable = addDays(i.today, Math.max(0, Math.round(i.leadWeeks * 7)));
  const readyDate = i.weeksTo80 != null ? addDays(i.today, Math.round(i.weeksTo80 * 7)) : null;
  const latestSitting = i.deadline ? addDays(i.deadline, -Math.round(i.resultsWeeks * 7)) : null;
  if (!readyDate) {
    return { status: "unknown", earliestBookable, readyDate, latestSitting, windowStart: null, windowEnd: latestSitting, fallbackSitting: null, fallbackResults: null, fallbackFits: null, validUntil: null, retakeGapDays: rules.retakeGapDays };
  }
  const windowStart = max(earliestBookable, readyDate);
  const windowEnd = latestSitting ?? addDays(windowStart, 28);
  const fallbackSitting = addDays(windowStart, rules.retakeGapDays);
  const fallbackResults = addDays(fallbackSitting, Math.round(i.resultsWeeks * 7));
  const fallbackFits = i.deadline ? fallbackResults <= i.deadline : null;
  let status: BookingStatus;
  if (!i.deadline) status = "no_deadline";
  else if (latestSitting! < windowStart) status = "conflict";
  else if (!fallbackFits) status = "tight";
  else status = "ok";
  return { status, earliestBookable, readyDate, latestSitting, windowStart, windowEnd, fallbackSitting, fallbackResults, fallbackFits, validUntil: addYears(windowStart, rules.validityYears), retakeGapDays: rules.retakeGapDays };
}
