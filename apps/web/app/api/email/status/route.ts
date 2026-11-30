/**
 * GET /api/email/status — is transactional e-mail ready? Booleans only (never the key, never account details).
 * Checks the Brevo key, that the sender address is an active Brevo sender or on an authenticated domain, and does one
 * sandbox send (X-Sib-Sandbox: drop) to the sender's own address: Brevo validates it but delivers nothing.
 */
import { json } from "@/lib/billing/server/user";
import { emailConfigured, SENDER, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";

export const dynamic = "force-dynamic";

let last = 0;

export async function GET() {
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
  const [senders, domains] = await Promise.all([get("/senders"), get("/senders/domains")]);
  const keyValid = !!senders && !("__status" in senders && (senders.__status === 401 || senders.__status === 403));
  const list = (senders?.senders as { email?: string; active?: boolean }[] | undefined) ?? [];
  const sender = list.find((x) => x.email?.toLowerCase() === s.email.toLowerCase());
  const doms = (domains?.domains as { domain_name?: string; authenticated?: boolean; verified?: boolean }[] | undefined) ?? [];
  const dom = doms.find((d) => d.domain_name?.toLowerCase() === domain);
  const probe = await sendEmail({ email: s.email, name: s.name }, render("sign_in", { locale: "en", appUrl: "https://www.parle7.com", date: new Date().toISOString(), device: "Status check" }), "status_check", { sandbox: true });
  return json({
    configured: true,
    key_valid: keyValid,
    sender: s.email,
    sender_name: s.name,
    sender_listed: !!sender,
    sender_active: sender?.active === true,
    domain_authenticated: dom?.authenticated === true,
    domain_verified: dom?.verified === true,
    sandbox_send_ok: probe.ok,
    sandbox_error: probe.ok ? null : (probe.error ?? "").replace(/xkeysib-[A-Za-z0-9-]+/g, "[redacted]").slice(0, 160),
  });
}
