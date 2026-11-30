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
