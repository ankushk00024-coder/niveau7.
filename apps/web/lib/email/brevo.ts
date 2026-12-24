/**
 * Brevo transactional e-mail (server only). Web-standard fetch (Vercel + Cloudflare Workers).
 * Key: BREVO_API_KEY (Vercel, sensitive). Sender: EMAIL_FROM / EMAIL_FROM_NAME, default "Parlé 7 <hello@parle7.com>".
 * EMAIL_SANDBOX=1 makes Brevo validate and accept the message without delivering it (X-Sib-Sandbox: drop).
 */
if (typeof window !== "undefined") throw new Error("email is server-only");

import { dailyAllowance, reminderFits, reminderRoom } from "./budget";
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

/** The one-off "speaking is better" news is not a reminder: it must not use up the day's streak and come-back e-mails. */
export const SPEAKING_NEWS_TAG = "speaking_news";
/**
 * Sending budget. A paid plan reports the e-mails left this month, the free plan those left today. Brevo's free plan allows 300 a day; past that, mail is accepted but not delivered, so sign-in
 * codes requested late in the day never arrived (23 Dec). `emailCreditsLeft()` reads what is left today (cached for a minute,
 * counted down locally as we send); null = a paid plan with no daily cap, or unknown → no limit applied.
 * Bulk mail (reminders, nudges, alerts) asks `bulkAllowed(reserve)` first, so codes and payment e-mails always have room.
 */
let credits: { at: number; left: number | null; paid: boolean; sentToday: number; renewsAt: string | null } | null = null;
export async function emailCreditsLeft(): Promise<number | null> {
  if (!emailConfigured()) return null;
  if (credits && Date.now() - credits.at < 60_000) return credits.left;
  try {
    const headers = { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json" };
    const day = new Date().toISOString().slice(0, 10);
    const report = (tag = "") => fetch(`https://api.brevo.com/v3/smtp/statistics/aggregatedReport?startDate=${day}&endDate=${day}${tag && `&tag=${tag}`}`, { headers, signal: AbortSignal.timeout(6000) }).catch(() => null);
    const [r, st, news] = await Promise.all([
      fetch("https://api.brevo.com/v3/account", { headers, signal: AbortSignal.timeout(6000) }),
      report(),
      report(SPEAKING_NEWS_TAG),
    ]);
    if (!r.ok) return credits?.left ?? null;
    const j = (await r.json()) as { plan?: { type?: string; credits?: number; creditsType?: string; endDate?: string }[] };
    // an account can list several entries (the free allowance next to a bought package): what can be sent is their sum
    const caps = (j.plan ?? []).filter((p) => p.creditsType === "sendLimit" && typeof p.credits === "number");
    const stats = st?.ok ? ((await st.json().catch(() => null)) as { requests?: number } | null) : null;
    const oneOff = news?.ok ? ((await news.json().catch(() => null)) as { requests?: number } | null) : null;
    // the report can lag a few minutes behind what this server has just sent: never count backwards within a day
    const before = credits && new Date(credits.at).toISOString().slice(0, 10) === day ? credits.sentToday : 0;
    credits = {
      at: Date.now(),
      left: caps.length ? Math.max(0, caps.reduce((n, p) => n + p.credits!, 0)) : null,
      paid: (j.plan ?? []).some((p) => p.type && p.type !== "free" && p.type !== "sms"),
      sentToday: Math.max(before, (stats?.requests ?? 0) - (oneOff?.requests ?? 0)),
      renewsAt: caps.find((p) => p.endDate)?.endDate ?? null,
    };
    return credits.left;
  } catch {
    return credits?.left ?? null;
  }
}
/**
 * Reminders and other non-essential mail: only while more than `reserve` e-mails are left, so sign-in codes and payment e-mails
 * always have room. A monthly package must last until it renews: its last 1,000 are kept for codes and payments, and reminders are
 * spread over the days left (budget.ts). `paced: false` = more important than a reminder (sign-in alert, instructor digest): reserve only.
 */
export const BULK_RESERVE = 150;
export const MONTHLY_RESERVE = 1000;
export async function bulkAllowed(reserve = BULK_RESERVE, { paced = true }: { paced?: boolean } = {}): Promise<boolean> {
  const left = await emailCreditsLeft();
  if (left === null) return true;
  if (!credits?.paid) return left > reserve;
  const keep = Math.max(reserve, MONTHLY_RESERVE);
  return paced ? reminderFits({ left, sentToday: credits.sentToday, renewsAt: credits.renewsAt, reserve: keep }) : left > keep;
}
/** How many reminders may still go out now (`share`: part of the day's allowance this kind may use). No package = the reserve only. */
export async function bulkRoom(share = 1): Promise<number> {
  const left = await emailCreditsLeft();
  if (left === null) return 1000;
  if (!credits?.paid) return Math.max(0, left - BULK_RESERVE);
  return reminderRoom({ left, sentToday: credits.sentToday, renewsAt: credits.renewsAt, reserve: MONTHLY_RESERVE }, share);
}
/** Today's numbers for the status route; null on a plan without a monthly package. */
export async function reminderBudget() {
  const left = await emailCreditsLeft();
  if (left === null || !credits?.paid) return null;
  return { sent_today: credits.sentToday, reminders_stop_at: dailyAllowance({ left, sentToday: credits.sentToday, renewsAt: credits.renewsAt, reserve: MONTHLY_RESERVE }), kept_for_codes_and_payments: MONTHLY_RESERVE, renews: credits.renewsAt };
}

export interface SendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
  /** true = don't retry (bad address, rejected content) */
  permanent?: boolean;
}

export async function sendEmail(to: { email: string; name?: string | null }, mail: RenderedEmail, tag: string, opts: { sandbox?: boolean; stopUrl?: string | null } = {}): Promise<SendResult> {
  if (!emailConfigured()) return { ok: false, error: "email_not_configured" };
  const sandbox = opts.sandbox || process.env.EMAIL_SANDBOX === "1";
  const extra: Record<string, string> = {
    ...(sandbox ? { "X-Sib-Sandbox": "drop" } : {}),
    // reminders only: Gmail and Yahoo show their own "Unsubscribe" button (RFC 8058), which beats being marked as spam
    ...(opts.stopUrl ? { "List-Unsubscribe": `<${opts.stopUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}),
  };
  const body = {
    sender: SENDER(),
    replyTo: { email: SENDER().email, name: SENDER().name },
    to: [{ email: to.email, ...(to.name ? { name: to.name.slice(0, 70) } : {}) }],
    subject: mail.subject,
    htmlContent: mail.html,
    textContent: mail.text,
    tags: [tag],
    ...(Object.keys(extra).length ? { headers: extra } : {}),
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
  if (res.ok && !sandbox && credits && credits.left !== null) {
    credits.left = Math.max(0, credits.left - 1);
    if (tag !== SPEAKING_NEWS_TAG) credits.sentToday++;
  }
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
  // never lose a reminder over the unsubscribe header (the link is in the e-mail too)
  if (res.status === 400 && opts.stopUrl && /header/i.test(message)) return sendEmail(to, mail, tag, { ...opts, stopUrl: null });
  return { ok: false, error: `brevo ${res.status} ${code} ${message}`.trim().slice(0, 300), permanent };
}
