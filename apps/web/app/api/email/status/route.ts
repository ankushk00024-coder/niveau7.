/**
 * GET /api/email/status — is transactional e-mail ready? Booleans only (never the key, never account details).
 * Checks the Brevo key, that the sender address is an active Brevo sender or on an authenticated domain, and does one
 * sandbox send (X-Sib-Sandbox: drop) to the sender's own address: Brevo validates it but delivers nothing.
 * POST (Vault cron key) — adds the sender's domain to the Brevo account if it is missing, asks Brevo to authenticate the sender's domain now (its DNS records must already be in place) and
 * returns what Brevo sees, record by record.
 */
import { json } from "@/lib/billing/server/user";
import { serviceRpc } from "@/lib/billing/server/db";
import { emailConfigured, reminderBudget, SENDER, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

let last = 0;

export async function GET(req: Request) {
  if (!emailConfigured()) return json({ configured: false });
  if (Date.now() - last < 30_000) return json({ error: "try_again_shortly" }, 429);
  last = Date.now();
  const s = SENDER();
  const domain = s.email.split("@")[1]?.toLowerCase() ?? "";
  const h = { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json" };
  const get = async (path: string) => {
    const r = await fetch(`https://api.brevo.com/v3${path}`, { headers: h, signal: AbortSignal.timeout(8000) }).catch(() => null);
    return r && r.ok ? ((await r.json().catch(() => null)) as Record<string, unknown> | null) : r ? { __status: r.status } : null;
  };
  const today = new Date().toISOString().slice(0, 10);
  const [senders, domains, account, stats] = await Promise.all([
    get("/senders"),
    get("/senders/domains"),
    get("/account"),
    get(`/smtp/statistics/aggregatedReport?startDate=${today}&endDate=${today}`),
  ]);
  // Sign-in codes over the last 7 days, by outcome (counts only, for a caller holding the Vault cron key).
  const owner = await ownerAllowed(req);
  const week = new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10);
  const codes = owner ? await get(`/smtp/statistics/aggregatedReport?startDate=${week}&endDate=${today}&tag=sign_in_code`) : null;
  // Plan and credits (counts only) + today's delivery numbers: the free plan caps sending per day and holds the rest.
  const plans = ((account?.plan as { type?: string; credits?: number; creditsType?: string }[] | undefined) ?? []).map((p) => ({ type: p.type ?? null, credits: p.credits ?? null, credits_type: p.creditsType ?? null }));
  const pick = (k: string) => (stats && typeof stats[k] === "number" ? (stats[k] as number) : null);
  const today_stats = stats && !("__status" in stats)
    ? { requests: pick("requests"), delivered: pick("delivered"), hard_bounces: pick("hardBounces"), soft_bounces: pick("softBounces"), blocked: pick("blocked"), deferred: pick("deferred"), invalid: pick("invalid"), errors: pick("error") }
    : null;
  const keyValid = !!senders && !("__status" in senders && (senders.__status === 401 || senders.__status === 403));
  const list = (senders?.senders as { email?: string; active?: boolean }[] | undefined) ?? [];
  const sender = list.find((x) => x.email?.toLowerCase() === s.email.toLowerCase());
  const doms = (domains?.domains as { domain_name?: string; authenticated?: boolean; verified?: boolean }[] | undefined) ?? [];
  const dom = doms.find((d) => d.domain_name?.toLowerCase() === domain);
  const budget = owner ? await reminderBudget() : null;
  const probe = await sendEmail({ email: s.email, name: s.name }, render("sign_in", { locale: "en", appUrl: "https://www.parle7.com", date: new Date().toISOString(), device: "Status check" }), "status_check", { sandbox: true });
  return json({
    configured: true,
    key_valid: keyValid,
    sender: s.email,
    sender_name: s.name,
    sender_listed: !!sender,
    sender_active: sender?.active === true,
    domain_listed: !!dom,
    domain_authenticated: dom?.authenticated === true,
    domain_verified: dom?.verified === true,
    sandbox_send_ok: probe.ok,
    plan: plans,
    // which Brevo login owns the key: only for a caller holding the Vault cron key (never shown publicly)
    ...(owner && account && !("__status" in account)
      ? { account: { email: account.email ?? null, first_name: account.firstName ?? null, last_name: account.lastName ?? null, company: account.companyName ?? null } }
      : {}),
    ...(budget ? { budget } : {}),
    today: today_stats,
    ...(codes && !("__status" in codes) ? { codes_7_days: { sent: codes.requests ?? null, delivered: codes.delivered ?? null, opened: codes.uniqueOpens ?? null, clicked: codes.uniqueClicks ?? null, blocked: codes.blocked ?? null, hard_bounces: codes.hardBounces ?? null, soft_bounces: codes.softBounces ?? null } } : {}),
    sandbox_error: probe.ok ? null : (probe.error ?? "").replace(/xkeysib-[A-Za-z0-9-]+/g, "[redacted]").slice(0, 160),
  });
}

export async function POST(req: Request) {
  if (!(await ownerAllowed(req))) return json({ error: "not_allowed" }, 403);
  if (!emailConfigured()) return json({ configured: false });
  const domain = SENDER().email.split("@")[1]?.toLowerCase() ?? "";
  const call = async (method: string, path: string, body?: unknown) => {
    const r = await fetch(`https://api.brevo.com/v3/senders/domains${path}`, {
      method,
      headers: { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    return { status: r?.status ?? 0, body: r ? await r.json().catch(() => null) : null };
  };
  const one = `/${encodeURIComponent(domain)}`;
  // a new Brevo account knows the sender address but not its domain: add it, which also returns the DNS records it needs
  const added = (await call("GET", one)).status === 404 ? await call("POST", "", { name: domain }) : null;
  const authenticate = await call("PUT", `${one}/authenticate`);
  return json({ domain, added, authenticate, now: await call("GET", one) });
}

async function ownerAllowed(req: Request) {
  const key = req.headers.get("x-p7-cron") ?? "";
  if (key.length < 20) return false;
  return (await serviceRpc<boolean>("cron_key_ok", { k: key }).catch(() => false)) === true;
}
