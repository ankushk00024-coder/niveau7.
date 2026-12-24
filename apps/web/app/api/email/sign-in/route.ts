/**
 * POST /api/email/sign-in — sends the learner a "New sign-in to Parlé 7" e-mail. Called by the app right after a sign-in.
 * Caller = the learner's own Supabase JWT; the recipient is always their own account e-mail (looked up in SQL, never from
 * the request). At most one per 10 minutes; suspended accounts get none.
 */
import { serviceRpc, userRpc } from "@/lib/billing/server/db";
import { blog, errText, redact } from "@/lib/billing/server/log";
import { json, requireUser } from "@/lib/billing/server/user";
import { appUrl, bulkAllowed, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { deviceLabel, render } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

function place(req: Request) {
  const h = (k: string) => {
    const v = req.headers.get(k);
    if (!v) return "";
    try {
      return decodeURIComponent(v).slice(0, 60);
    } catch {
      return v.slice(0, 60);
    }
  };
  const city = h("x-vercel-ip-city");
  const region = h("x-vercel-ip-country-region");
  const country = h("x-vercel-ip-country") || h("cf-ipcountry");
  return [city, region && region !== city ? region : "", country].filter(Boolean).join(", ");
}

export async function POST(req: Request) {
  const user = await requireUser(req); // authenticate first: anonymous callers learn nothing about the set-up (QA BUG-09)
  if (user instanceof Response) return user;
  if (!emailConfigured()) return json({ sent: false, reason: "email_not_configured" });
  // a nice-to-have alert: never at the expense of sign-in codes when the day's e-mail allowance runs low
  if (!(await bulkAllowed(100, { paced: false }))) return json({ sent: false, reason: "daily_limit" });
  const device = deviceLabel(req.headers.get("user-agent"));
  let claim: { id: string; email: string; name: string | null; locale: string | null; timezone: string | null } | null;
  try {
    claim = await userRpc(user.token, "email_sign_in_claim", { p_meta: { device } });
  } catch (e) {
    blog("warn", "sign_in_email_claim_failed", { user: user.id, error: errText(e) });
    return json({ sent: false, reason: "claim_failed" }, 500);
  }
  if (!claim) return json({ sent: false, reason: "recent_or_blocked" });
  const locale = claim.locale === "fr" ? "fr" : "en";
  const mail = render("sign_in", {
    locale,
    name: claim.name,
    timezone: claim.timezone,
    appUrl: appUrl(),
    date: new Date().toISOString(),
    device: deviceLabel(req.headers.get("user-agent"), locale),
    place: place(req),
  });
  const res = await sendEmail({ email: claim.email, name: claim.name }, mail, "sign_in");
  await serviceRpc("email_log_done", { p_id: claim.id, p_status: res.ok ? "sent" : "failed", p_message_id: res.messageId ?? null, p_error: res.ok ? null : redact(res.error ?? "") }).catch(
    (e) => blog("error", "sign_in_email_done_failed", { error: errText(e) }),
  );
  if (!res.ok) blog("warn", "sign_in_email_failed", { user: user.id, error: res.error ?? null });
  return json({ sent: res.ok });
}
