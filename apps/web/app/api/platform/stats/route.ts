/**
 * GET /api/platform/stats — this platform's summary numbers ("parle7-stats/1": users, active, paying, revenue, learning, daily)
 * for the main Parlé 7 admin (Admin → Clients). Counts only — no names, e-mails or ids.
 * Accepted callers: a request signed by the main Parlé 7 server (header x-p7-stats-sig, checked against the public key served by
 * www.parle7.com, for this host, within 5 minutes) — nothing to set up on a client platform; or, optionally,
 * "Authorization: Bearer <PLATFORM_STATS_KEY>" when that variable is set on this deployment.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { SIG_HEADER, verifySig } from "@/lib/clients/signature";
import { mainPublicKey } from "@/lib/clients/signer";

export const dynamic = "force-dynamic";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });

/** Constant-time comparison of two strings. */
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function allowed(req: Request): Promise<boolean> {
  const key = process.env.PLATFORM_STATS_KEY ?? "";
  const auth = req.headers.get("authorization") ?? "";
  if (key.length >= 16 && auth.startsWith("Bearer ") && same(auth.slice(7).trim(), key)) return true;
  const sig = req.headers.get(SIG_HEADER);
  if (!sig) return false;
  const host = (req.headers.get("x-forwarded-host") ?? new URL(req.url).host).split(",")[0].trim();
  const pub = await mainPublicKey();
  if (pub && (await verifySig(sig, host, pub))) return true;
  const fresh = await mainPublicKey(true); // the main key may have just been created
  return !!fresh && fresh.x !== pub?.x && (await verifySig(sig, host, fresh));
}

export async function GET(req: Request) {
  if (!billingDbConfigured()) return reply({ error: "not_configured" }, 503);
  if (!(await allowed(req))) return reply({ error: "unauthorized" }, 401);
  try {
    return reply(await serviceRpc("platform_stats", {}));
  } catch (e) {
    blog("error", "platform_stats_failed", { error: errText(e) });
    return reply({ error: "unavailable" }, 503);
  }
}
