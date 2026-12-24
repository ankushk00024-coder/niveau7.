/**
 * POST /api/auth/email-code { email, locale } — sends the sign-in code from Parlé 7 <hello@parle7.com> (Brevo, branded EN/FR)
 * instead of Supabase's default mailer (unbranded, a few e-mails an hour for the whole app).
 * The code is made by Supabase Auth (admin generate_link → email_otp + hashed_token), so the browser verifies it exactly as
 * before (verifyOtp type "email"); the button in the e-mail opens /auth/callback?token_hash=…
 * Limits (SQL, hashes only): per e-mail 1 per 45 s and 6 per hour, per IP 25 per hour. Same-origin only.
 * Any failure returns { fallback: true } so the browser can still use Supabase's own e-mail.
 */
import { sameOrigin } from "@/lib/auth-keep";
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { adminServerConfigured, serverHeaders } from "@/lib/admin/server";
import { appUrl, emailConfigured, emailCreditsLeft, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

const SB = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/;

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Props = { email_otp?: string; hashed_token?: string; verification_type?: string };

async function generate(email: string): Promise<{ status: number; props?: Props; text?: string }> {
  const r = await fetch(`${SB()}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: { ...serverHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ type: "magiclink", email }),
  });
  const text = await r.text();
  if (!r.ok) return { status: r.status, text };
  try {
    const j = JSON.parse(text) as Props & { properties?: Props };
    return { status: r.status, props: j.properties ?? j };
  } catch {
    return { status: 500, text };
  }
}

async function createUser(email: string) {
  const r = await fetch(`${SB()}/auth/v1/admin/users`, {
    method: "POST",
    headers: { ...serverHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ email, email_confirm: false }),
  });
  return r.ok || r.status === 422; // 422 = already exists (race)
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply({ error: "forbidden" }, 403);
  if (!adminServerConfigured() || !emailConfigured()) return reply({ fallback: true, reason: "not_configured" }, 503);
  const body = (await req.json().catch(() => null)) as { email?: unknown; locale?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const locale = body?.locale === "fr" ? "fr" : "en";
  if (!EMAIL.test(email) || email.length > 254) return reply({ error: "invalid_email" }, 400);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  try {
    const ok = await serviceRpc<string>("sign_in_code_take", { p_email_hash: await sha(`email:${email}`), p_ip_hash: await sha(`ip:${ip}`) });
    if (ok !== "ok") return reply({ error: "rate_limited" }, 429);
  } catch (e) {
    blog("error", "sign_in_code_take_failed", { error: errText(e) });
    return reply({ fallback: true, reason: "limit_check_failed" }, 503);
  }

  // Brevo has no e-mails left today: it would accept the code and never deliver it. Let Supabase's own mailer send it instead.
  if ((await emailCreditsLeft()) === 0) {
    blog("error", "sign_in_code_no_credits", {});
    return reply({ fallback: true, reason: "daily_limit" }, 503);
  }

  let g = await generate(email);
  if (!g.props?.email_otp && (g.status === 404 || g.status === 422 || /not.?found/i.test(g.text ?? ""))) {
    if (await createUser(email)) g = await generate(email);
  }
  const p = g.props;
  if (!p?.email_otp || !p.hashed_token) {
    blog("error", "sign_in_code_generate_failed", { status: g.status, error: (g.text ?? "").slice(0, 200) });
    return reply({ fallback: true, reason: "generate_failed" }, 502);
  }

  const type = p.verification_type === "signup" ? "signup" : "magiclink";
  const url = `${appUrl()}/auth/callback?token_hash=${encodeURIComponent(p.hashed_token)}&type=${type}&next=%2Fapp`;
  const mail = render("sign_in_code", { locale, appUrl: appUrl(), code: p.email_otp, url });
  // never give up on a code after one hiccup: try Brevo twice, then the browser falls back to Supabase's own mailer
  let res = await sendEmail({ email }, mail, "sign_in_code");
  if (!res.ok && !res.permanent) {
    await new Promise((r) => setTimeout(r, 600));
    res = await sendEmail({ email }, mail, "sign_in_code");
  }
  if (!res.ok) {
    blog("error", "sign_in_code_send_failed", { error: res.error ?? null });
    return reply(res.permanent ? { error: "invalid_email" } : { fallback: true, reason: "send_failed" }, res.permanent ? 400 : 502);
  }
  return reply({ sent: true, length: p.email_otp.length });
}
