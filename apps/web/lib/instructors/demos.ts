/** The team's list of free demo calls (Admin → Instructors → Demos): one plain state per demo. Pure, tested. */
import type { DemoOutcome, SessionStatus } from "./shared";

export interface AdminDemo {
  id: string;
  starts_at: string;
  booked_at: string;
  confirmed: boolean;
  status: SessionStatus;
  outcome: DemoOutcome | null;
  outcome_at: string | null;
  final: boolean;
  instructor_id: string;
  instructor: string;
  photo_path: string | null;
  learner_id: string;
  learner: string;
  sent: string[];
}
export type DemoStateKey = "waiting" | "booked" | "no_answer" | "came" | "missed" | "unconfirmed" | "cancelled";
export const DEMO_STATE: Record<DemoStateKey, { label: string; tone: "mint" | "gold" | "slate" | "navy" | "maple" }> = {
  waiting: { label: "Waiting for the teacher to confirm", tone: "gold" },
  booked: { label: "Confirmed", tone: "navy" },
  no_answer: { label: "Teacher hasn’t said if they came", tone: "gold" },
  came: { label: "Took place", tone: "mint" },
  missed: { label: "Learner didn’t show up", tone: "maple" },
  unconfirmed: { label: "Teacher never confirmed", tone: "maple" },
  cancelled: { label: "Cancelled", tone: "slate" },
};
export function demoState(d: Pick<AdminDemo, "starts_at" | "confirmed" | "status" | "outcome">, now = Date.now()): DemoStateKey {
  if (d.outcome === "came" || d.outcome === "missed" || d.outcome === "unconfirmed") return d.outcome;
  if (d.status === "cancelled") return "cancelled";
  if (d.status === "done") return "came";
  const begun = new Date(d.starts_at).getTime() + 5 * 60_000 < now;
  return d.confirmed ? (begun ? "no_answer" : "booked") : begun ? "unconfirmed" : "waiting";
}
/** Open ones counted whole, finished ones over the last 30 days. */
export function demoCounts(rows: AdminDemo[], now = Date.now()) {
  const n: Record<DemoStateKey, number> = { waiting: 0, booked: 0, no_answer: 0, came: 0, missed: 0, unconfirmed: 0, cancelled: 0 };
  for (const d of rows) {
    const st = demoState(d, now);
    if (["waiting", "booked", "no_answer"].includes(st) || now - new Date(d.starts_at).getTime() < 30 * 864e5) n[st]++;
  }
  return n;
}
export const SENT_LABEL: Record<string, string> = {
  confirmed: "confirmation", day: "day before", hours: "3 hours before", soon: "30 minutes before", missed: "“we missed you”", dropped: "not confirmed in time", off: "teacher cancelled",
  t_confirm: "teacher: please confirm", t_last: "teacher: please confirm (last)", t_soon: "teacher: starts soon", t_tell: "teacher: did they come?",
};
