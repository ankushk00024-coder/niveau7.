/**
 * POST /api/admin/instructors — staff actions that need a secret or an e-mail (JWT; permission checked in the database).
 *   { action: "portal_send", instructor_id, email, locale } → new dashboard link e-mailed to the instructor
 *   { action: "portal_link", instructor_id }                → new dashboard link returned to copy (replaces the old one)
 *   { action: "portal_revoke", instructor_id }              → dashboard switched off
 *   { action: "decide", application_id, status, reason, notify } → in_review | needs_info | approved | declined (+ status e-mail)
 *   { action: "from_application", application_id }          → draft instructor profile prefilled from an application
 * Profile edits, publishing and uploads go straight to the database / storage from the browser (staff policies).
 */
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { blog } from "@/lib/billing/server/log";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { keyHash, newKey, teachDashboardUrl } from "@/lib/instructors/portal";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN = ["no_email", "locked", "not_found", "rate_limited", "reason_required", "validation", "forbidden"];
const known = (e: string) => KNOWN.find((k) => e.includes(k)) ?? (e.includes("permission") ? "forbidden" : "failed");

type Body = { action?: string; instructor_id?: string; application_id?: string; email?: string; locale?: string; status?: string; reason?: string; notify?: boolean };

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

  if (b.action === "from_application") {
    const id = String(b.application_id ?? "");
    if (!UUID.test(id)) return json({ error: "validation" }, 400);
    const r = await rpcAs<{ id: string }>(g.headers, "admin_instructor_from_application", { p_id: id });
    return r.ok ? json({ ok: true, id: r.data.id }) : json({ error: known(r.error) }, 400);
  }

  return json({ error: "validation" }, 400);
}
