/**
 * GET /api/platform/stats — this platform's summary numbers ("parle7-stats/1": users, active, paying, revenue, learning, daily)
 * for the main Parlé 7 admin (Admin → Clients). Every client platform built from this code serves it once its deployment has
 * PLATFORM_STATS_KEY (16+ characters); the main admin sends that key as "Authorization: Bearer <key>". Counts only — no names,
 * e-mails or ids. Without the env variable the endpoint doesn't exist (404).
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";

export const dynamic = "force-dynamic";

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });

/** Constant-time comparison of two strings (no early exit on the first different character). */
function same(a: string, b: string) {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export async function GET(req: Request) {
  const key = process.env.PLATFORM_STATS_KEY ?? "";
  if (key.length < 16 || !billingDbConfigured()) return reply({ error: "not_found" }, 404);
  const auth = req.headers.get("authorization") ?? "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!given || !same(given, key)) return reply({ error: "unauthorized" }, 401);
  try {
    return reply(await serviceRpc("platform_stats", {}));
  } catch (e) {
    blog("error", "platform_stats_failed", { error: errText(e) });
    return reply({ error: "unavailable" }, 503);
  }
}
