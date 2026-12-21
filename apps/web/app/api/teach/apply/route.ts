/**
 * POST /api/teach/apply — the public instructor application (no sign-in). Same-origin only, validated here and again by the
 * database (instructor_apply, service role), 5 per hour per network (hashed), one open application per e-mail. Sends the
 * receipt e-mail, or — when an application from that address is already open — a private "already with us" e-mail, so the
 * page never reveals whether an address applied before. No card, bank, ID or student records are asked.
 */
import { sameOrigin } from "@/lib/auth-keep";
import { readJson } from "@/lib/ai/auth";
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { validateApplication, type ApplicationInput } from "@/lib/instructors/apply";

export const dynamic = "force-dynamic";

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  const b = await readJson<Partial<ApplicationInput>>(req, 20_000);
  if (!b) return json({ error: "validation" }, 400);
  const v = validateApplication(b);
  if (!v.ok) return json({ error: "validation", fields: v.errors }, 400);
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  try {
    const r = await serviceRpc<{ duplicate: boolean; name: string; email: string; locale: string; status?: string }>("instructor_apply", {
      p: v.value,
      p_ip_hash: await sha(`teach-ip:${ip}`),
    });
    if (emailConfigured() && r) {
      const locale = r.locale === "fr" ? "fr" : "en";
      const mail = r.duplicate
        ? render("instructor_status", { locale, name: r.name, appUrl: appUrl(), status: "duplicate" })
        : render("instructor_received", { locale, name: r.name, appUrl: appUrl() });
      const sent = await sendEmail({ email: r.email, name: r.name }, mail, r.duplicate ? "instructor_status" : "instructor_received");
      if (!sent.ok) blog("warn", "instructor_receipt_failed", { error: sent.error ?? "" });
    }
    return json({ ok: true });
  } catch (e) {
    const msg = errText(e).toLowerCase();
    if (msg.includes("rate_limited")) return json({ error: "rate_limited" }, 429);
    if (msg.includes("check constraint") || msg.includes("violates")) return json({ error: "validation" }, 400);
    blog("error", "instructor_apply_failed", { error: errText(e) });
    return json({ error: "unavailable" }, 503);
  }
}
