/** Labels for the engagement engine in the staff console (English only, like the rest of the admin). Pure. */
import type { EngageSegment } from "./types";

export const SEGMENT_LABEL: Record<EngageSegment, string> = {
  power: "Power (heavy free use)",
  heavy: "Heavy",
  regular: "Regular",
  light: "Light",
  dormant: "Dormant (14+ days away)",
  paying: "Paying",
};
export const SEGMENT_TONE: Record<EngageSegment, "maple" | "gold" | "navy" | "slate" | "mint"> = {
  power: "maple",
  heavy: "gold",
  regular: "navy",
  light: "slate",
  dormant: "slate",
  paying: "mint",
};
export const SEGMENT_ORDER: EngageSegment[] = ["power", "heavy", "regular", "light", "dormant", "paying"];

export const EVENT_LABEL: Record<string, string> = {
  nudge: "Pop-up shown: free practice about to pause",
  nudge_upgrade: "Tapped “See Premium” in the pop-up",
  nudge_dismiss: "Kept practising for free",
  cap: "30-minute free-practice pause",
  msg_install: "Reminder: add the app to the home screen",
  msg_upgrade: "Message: you use Parlé 7 a lot → Premium",
  msg_winback: "Message: come back (inactive)",
  msg_daily: "Morning notification",
  msg_push: "Turn-on-notifications e-mail",
  msg_offer: "Message: $11 or New Year price",
  msg_checkout: "Message: unfinished payment",
  msg_teacher: "Message: meet a teacher",
  msg_sorry: "Message: 2 free months after a low rating",
  msg_cancel: "Message: why did you cancel?",
  cancel_ask: "Closed the cancellation question",
};

export const REASON_LABEL: Record<string, string> = {
  too_expensive: "Too expensive",
  not_using: "Doesn’t use it enough",
  exam_done: "Exam is done",
  missing_feature: "Something missing",
  quality: "Scores/feedback not good enough",
  technical: "Technical problems",
  switching: "Using something else",
  other: "Other",
};

/** "Email + push" / "Push" / "Email" and the delivery result, for one message event. */
export function channelText(d: Record<string, unknown>): string {
  const ch = [d.email ? "e-mail" : null, d.push ? "push" : null].filter(Boolean).join(" + ");
  const r = d.result as { email?: string | null; push_ok?: number; push_failed?: number } | undefined;
  if (!r) return ch || "—";
  const bits = [r.email ? `e-mail ${r.email}` : null, r.push_ok || r.push_failed ? `push ${r.push_ok ?? 0} ok${r.push_failed ? `, ${r.push_failed} failed` : ""}` : null].filter(Boolean);
  return bits.length ? bits.join(" · ") : ch;
}

/** What the score means, in one short line. */
export function scoreBand(score: number): { label: string; tone: "maple" | "gold" | "slate" } {
  if (score >= 60) return { label: "Hot", tone: "maple" };
  if (score >= 35) return { label: "Warm", tone: "gold" };
  return { label: "Cold", tone: "slate" };
}
