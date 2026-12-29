/**
 * POST /api/admin/instructors — staff actions that need a secret or an e-mail (JWT; permission checked in the database).
 *   { action: "portal_send", instructor_id, email, locale } → new dashboard link e-mailed to the instructor
 *   { action: "portal_link", instructor_id }                → new dashboard link returned to copy (replaces the old one)
 *   { action: "portal_revoke", instructor_id }              → dashboard switched off
 *   { action: "decide", application_id, status, reason, notify } → in_review | needs_info | approved | declined (+ status e-mail)
 *   { action: "from_application", application_id }          → draft instructor profile prefilled from an application
 *   { action: "invite", instructor_id }                     → "create your account" e-mail (link works 14 days)
 *   { action: "review", instructor_id, ok, text, seen }     → a new profile: approved (live) or changes asked (+ e-mail)
 *   { action: "answer", request_id, text }                  → answers a teacher's request (+ e-mail)
 *   { action: "settle", session_id, how: refund|release }   → a reported problem; a refund goes to Stripe right away
 *   { action: "payout", instructor_id, amount, reference }  → the team paid the teacher itself: marks what is due as paid (+ e-mail)
 *   { action: "marketing_send", instructor_id }             → the welcome script goes to the teacher (dashboard + e-mail)
 *   { action: "marketing_answer", instructor_id, ok, text }  → their video: accepted or changes asked (+ e-mail)
 * Profile edits, publishing and uploads go straight to the database / storage from the browser (staff policies).
 */
import { after } from "next/server";
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { blog } from "@/lib/billing/server/log";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { keyHash, newKey, teachDashboardUrl } from "@/lib/instructors/portal";
import { accountUrl, flushTeacherMail, sendTeacher } from "@/lib/instructors/server/mail";
import { sendInstructorRefunds } from "@/lib/instructors/server/pay";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN = ["conflict", "incomplete", "no_email", "email_taken", "no_payout_details", "amount_changed", "bad_state", "locked", "not_found", "rate_limited", "reason_required", "validation", "forbidden"];
const known = (e: string) => KNOWN.find((k) => e.includes(k)) ?? (e.includes("permission") ? "forbidden" : "failed");

type Body = { action?: string; instructor_id?: string; application_id?: string; email?: string; locale?: string; status?: string; reason?: string; notify?: boolean; request_id?: string; text?: string; session_id?: string; how?: string; reference?: string; amount?: number; ok?: boolean; seen?: string };

export async function POST(req: Request) {
  const g = await requirePerm(req, "users.manage");
  if (g instanceof Response) return g;
  const b = await readJson<Body>(req, 8000);
  if (!b?.action) return json({ error: "validation" }, 400);

  if (b.action === "portal_send" || b.action === "portal_link" || b.action === "portal_revoke") {
    const id = String(b.instructor_id ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    if (b.action === "portal_revoke") {
      const r = await rpcAs(g.headers, "admin_instructor_portal_revoke", { p_id: id });
      return r.ok ? json({ ok: true }) : json({ error: known(r.error) }, 400);
    }
    const send = b.action === "portal_send";
    const to = send ? String(b.email ?? "").trim().toLowerCase() : null;
    if (send && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to ?? "")) return json({ error: "no_email" }, 400);
    if (send && !emailConfigured()) return json({ error: "email_not_configured" }, 503);
    const key = newKey();
    const r = await rpcAs<{ name: string; email: string | null }>(g.headers, "admin_instructor_portal_issue", { p_id: id, p_hash: await keyHash(key), p_sent_to: to });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    const link = teachDashboardUrl(appUrl(), key);
    if (!send) return json({ ok: true, link });
    const mail = render("instructor_dashboard", { locale: b.locale === "fr" ? "fr" : "en", name: r.data.name, appUrl: appUrl(), url: link });
    const sent = await sendEmail({ email: to!, name: r.data.name }, mail, "instructor_dashboard");
    if (!sent.ok) {
      blog("error", "instructor_dashboard_email_failed", { instructor: id, error: sent.error ?? "" });
      return json({ error: "email_failed", link }, 502);
    }
    return json({ ok: true, sent_to: to });
  }

  if (b.action === "decide") {
    const id = String(b.application_id ?? "");
    const status = String(b.status ?? "");
    if (!UUID.test(id) || !["in_review", "needs_info", "approved", "declined"].includes(status)) return json({ error: "validation" }, 400);
    const reason = String(b.reason ?? "").trim().slice(0, 1000);
    const r = await rpcAs<{ name: string; email: string; locale: string }>(g.headers, "admin_instructor_application_decide", { p_id: id, p_status: status, p_reason: reason || null });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    let emailed = false;
    if (b.notify !== false && status !== "in_review" && emailConfigured()) {
      const mail = render("instructor_status", {
        locale: r.data.locale === "fr" ? "fr" : "en",
        name: r.data.name,
        appUrl: appUrl(),
        status: status as "needs_info" | "approved" | "declined",
        reason: reason || null,
      });
      const sent = await sendEmail({ email: r.data.email, name: r.data.name }, mail, "instructor_status");
      emailed = sent.ok;
      if (!sent.ok) blog("warn", "instructor_status_email_failed", { application: id, error: sent.error ?? "" });
    }
    return json({ ok: true, emailed });
  }

  if (b.action === "invite") {
    const id = String(b.instructor_id ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    if (!emailConfigured()) return json({ error: "email_not_configured" }, 503);
    const token = newKey();
    const r = await rpcAs<{ name: string; email: string; locale: string }>(g.headers, "admin_teacher_invite", { p_id: id, p_token: await keyHash(token) });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    const sent = await sendTeacher(r.data, { kind: "account", url: accountUrl("i", token) });
    if (!sent.ok) {
      blog("error", "teacher_invite_email_failed", { instructor: id, error: sent.error ?? "" });
      return json({ error: "email_failed" }, 502);
    }
    return json({ sent_to: r.data.email });
  }

  if (b.action === "review") {
    const id = String(b.instructor_id ?? "");
    const seen = String(b.seen ?? "");
    if (!UUID.test(id) || typeof b.ok !== "boolean" || (b.ok && Number.isNaN(Date.parse(seen)))) return json({ error: "validation" }, 400);
    const r = await rpcAs(g.headers, "admin_teacher_review", { p_id: id, p_ok: b.ok, p_note: String(b.text ?? "").slice(0, 2000), p_seen: b.ok ? seen : null });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    after(() => flushTeacherMail());
    return json({ ok: true });
  }

  if (b.action === "answer" || b.action === "settle" || b.action === "payout") {
    const id = String((b.action === "answer" ? b.request_id : b.action === "settle" ? b.session_id : b.instructor_id) ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    const r =
      b.action === "answer"
        ? await rpcAs(g.headers, "admin_teacher_answer", { p_request: id, p_text: String(b.text ?? "").slice(0, 2000) })
        : b.action === "settle"
          ? await rpcAs(g.headers, "admin_instructor_settle", { p_session: id, p_how: String(b.how ?? "") })
          : await rpcAs(g.headers, "admin_instructor_payout", { p_id: id, p_reference: String(b.reference ?? "").slice(0, 120), p_amount: Math.round(Number(b.amount)) || 0 });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    after(async () => {
      if (b.action === "settle") await sendInstructorRefunds();
      await flushTeacherMail();
    });
    return json({ ok: true });
  }

  if (b.action === "marketing_send" || b.action === "marketing_answer") {
    const id = String(b.instructor_id ?? "");
    const send = b.action === "marketing_send";
    if (!UUID.test(id) || (!send && typeof b.ok !== "boolean")) return json({ error: "validation" }, 400);
    if (!emailConfigured()) return json({ error: "email_not_configured" }, 503);
    const r = send ? await rpcAs(g.headers, "admin_teacher_marketing_send", { p_id: id }) : await rpcAs(g.headers, "admin_teacher_marketing_answer", { p_id: id, p_ok: b.ok, p_note: String(b.text ?? "").slice(0, 2000) });
    if (!r.ok) return json({ error: known(r.error) }, 400);
    after(() => flushTeacherMail());
    return json({ ok: true });
  }

  if (b.action === "from_application") {
    const id = String(b.application_id ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    const r = await rpcAs<{ id: string }>(g.headers, "admin_instructor_from_application", { p_id: id });
    return r.ok ? json({ ok: true, id: r.data.id }) : json({ error: known(r.error) }, 400);
  }

  return json({ error: "validation" }, 400);
}
