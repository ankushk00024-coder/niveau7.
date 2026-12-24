/**
 * Brevo transactional e-mail (server only). Web-standard fetch (Vercel + Cloudflare Workers).
 * Key: BREVO_API_KEY (Vercel, sensitive). Sender: EMAIL_FROM / EMAIL_FROM_NAME, default "Parlé 7 <hello@parle7.com>".
 * EMAIL_SANDBOX=1 makes Brevo validate and accept the message without delivering it (X-Sib-Sandbox: drop).
 */
if (typeof window !== "undefined") throw new Error("email is server-only");

import type { RenderedEmail } from "./templates";

export const SENDER = () => ({
  email: process.env.EMAIL_FROM || "hello@parle7.com",
  name: process.env.EMAIL_FROM_NAME || "Parlé 7",
});

export function emailConfigured() {
  return (process.env.BREVO_API_KEY ?? "").length > 20;
}

export function appUrl() {
  return (process.env.APP_URL || "https://www.parle7.com").replace(/\/+$/, "");
}

/**
 * Sending budget. A paid plan reports the e-mails left this month, the free plan those left today. Brevo's free plan allows 300 a day; past that, mail is accepted but not delivered, so sign-in
 * codes requested late in the day never arrived (23 Dec). `emailCreditsLeft()` reads what is left today (cached for a minute,
 * counted down locally as we send); null = a paid plan with no daily cap, or unknown → no limit applied.
 * Bulk mail (reminders, nudges, alerts) asks `bulkAllowed(reserve)` first, so codes and payment e-mails always have room.
 */
let credits: { at: number; left: number | null; paid: boolean } | null = null;
export async function emailCreditsLeft(): Promise<number | null> {
  if (!emailConfigured()) return null;
  if (credits && Date.now() - credits.at < 60_000) return credits.left;
  try {
    const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return credits?.left ?? null;
    const j = (await r.json()) as { plan?: { type?: string; credits?: number; creditsType?: string }[] };
    // an account can list several entries (the free allowance next to a bought package): what can be sent is their sum
    const caps = (j.plan ?? []).filter((p) => p.creditsType === "sendLimit" && typeof p.credits === "number");
    credits = { at: Date.now(), left: caps.length ? Math.max(0, caps.reduce((n, p) => n + p.credits!, 0)) : null, paid: (j.plan ?? []).some((p) => p.type && p.type !== "free" && p.type !== "sms") };
    return credits.left;
  } catch {
    return credits?.left ?? null;
  }
}
/**
 * Reminders and other non-essential mail: only while more than `reserve` e-mails are left, so sign-in codes and payment e-mails
 * always have room. A monthly package must last until it renews: its last 1,000 are kept for codes and payments.
 */
export const BULK_RESERVE = 150;
export const MONTHLY_RESERVE = 1000;
export async function bulkAllowed(reserve = BULK_RESERVE): Promise<boolean> {
  const left = await emailCreditsLeft();
  return left === null || left > (credits?.paid ? Math.max(reserve, MONTHLY_RESERVE) : reserve);
}

export interface SendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
  /** true = don't retry (bad address, rejected content) */
  permanent?: boolean;
}

export async function sendEmail(to: { email: string; name?: string | null }, mail: RenderedEmail, tag: string, opts: { sandbox?: boolean } = {}): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, error: "email_not_configured" };
  const sandbox = opts.sandbox || process.env.EMAIL_SANDBOX === "1";
  const body = {
    sender: SENDER(),
    replyTo: { email: SENDER().email, name: SENDER().name },
    to: [{ email: to.email, ...(to.name ? { name: to.name.slice(0, 70) } : {}) }],
    subject: mail.subject,
    htmlContent: mail.html,
    textContent: mail.text,
    tags: [tag],
    ...(sandbox ? { headers: { "X-Sib-Sandbox": "drop" } } : {}),
  };
  let res: Response;
  try {
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY ?? "", "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    return { ok: false, error: `network: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300) };
  }
  const text = await res.text();
  if (res.ok && !sandbox && credits && credits.left !== null) credits.left = Math.max(0, credits.left - 1);
  if (res.ok) {
    let id: string | undefined;
    try {
      id = (JSON.parse(text) as { messageId?: string }).messageId;
    } catch {}
    return { ok: true, messageId: id };
  }
  let code = "";
  let message = text;
  try {
    const j = JSON.parse(text) as { code?: string; message?: string };
    code = j.code ?? "";
    message = j.message ?? text;
  } catch {}
  // 400 invalid_parameter / missing_parameter = this message will never be accepted; 401/403/429/5xx = try again later
  const permanent = res.status === 400 && /invalid_parameter|missing_parameter|duplicate_parameter/.test(code);
  return { ok: false, error: `brevo ${res.status} ${code} ${message}`.trim().slice(0, 300), permanent };
}
