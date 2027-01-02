/** Shared by the /api/teach and /api/instructors routes: error codes the screens can translate, and request limits. */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";

const STATUS: Record<string, number> = { not_found: 404, rate_limited: 429, forbidden: 403, conflict: 409 };
const KNOWN = ["not_found", "rate_limited", "forbidden", "conflict", "link_expired", "profile_problem", "incomplete", "unsigned", "held", "bad_state", "empty", "not_available", "price_changed", "slot_taken", "demo_used", "demo_missed", "closed",
  "bad_meet", "bad_time", "bad_minutes", "bad_price", "too_long", "validation"];
/** A database or Stripe error → a stable code. Anything unexpected is logged and answered with "failed". */
export function refuse(e: unknown, where: string): Response {
  const text = errText(e);
  const k = KNOWN.find((x) => text.toLowerCase().includes(x));
  if (!k) blog("error", where, { error: text });
  return json({ error: k ?? "failed" }, k ? (STATUS[k] ?? 400) : 503);
}

export async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/** The caller's network as a fingerprint, never the address itself. */
export const network = (req: Request) => sha(`teach-ip:${(req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown"}`);
/** One more try? Counted in the database, so every server sees the same number. */
export const may = (what: string, who: string, max: number, minutes: number) => serviceRpc<boolean>("teacher_try", { p_what: what, p_who: who, p_max: max, p_minutes: minutes });
