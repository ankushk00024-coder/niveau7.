/**
 * POST /api/billing/prices — makes sure every plan and term (Premium and Pro × 1, 3, 6, 12 months) has its Stripe Price in the
 * current mode, creating missing ones (idempotent). Called from Supabase with the Vault cron key (`x-p7-cron`); returns the
 * price ids and amounts, never keys.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { priceFor } from "@/lib/billing/server/service";
import { livemode, paymentsOpen } from "@/lib/billing/server/stripe";
import { PLANS, type PlanId } from "@/lib/billing/catalog";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!billingDbConfigured() || !paymentsOpen()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch (e) {
    blog("error", "prices_auth_failed", { error: errText(e) });
    return json({ error: "unavailable" }, 503);
  }
  const out: Record<string, string> = {};
  for (const id of Object.keys(PLANS) as PlanId[]) {
    try {
      out[id] = `${await priceFor(id)} · ${PLANS[id].amount}`;
    } catch (e) {
      out[id] = `error: ${errText(e).slice(0, 120)}`;
    }
  }
  blog("info", "prices_checked", { live: livemode(), ...out });
  return json({ live: livemode(), prices: out });
}
