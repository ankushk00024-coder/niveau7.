/**
 * POST /api/referral/sync — every 15 minutes (pg_cron `referral-sync`, Vault key in `x-p7-cron`): switches creator codes on
 * in Stripe when their start date comes, and off when they were paused, ended or expired.
 * Body {"verify": true}: compares every creator code with Stripe and opens (then cancels) a real Checkout per plan to read the discounted price.
 * Body {"offer": true}: the same proof for the $11 thank-you price; {"offer": "new_year"}: for the New Year price.
 * Body {"selftest": true}: checks that the Stripe key may create coupons and promotion codes (both are removed / switched off at once).
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { json } from "@/lib/billing/server/user";
import { auditOffer } from "@/lib/loyalty/server";
import { auditCodes, stripeSelfTest, syncCodes } from "@/lib/referral/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!billingDbConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  if (!stripeConfigured()) return json({ ok: true, skipped: "stripe_not_configured" });
  const body = (await req.json().catch(() => ({}))) as { selftest?: boolean; verify?: boolean; offer?: boolean | string };
  if (body.selftest) return json(await stripeSelfTest());
  if (body.offer) return json(await auditOffer(body.offer === "new_year" ? { price: 1500, full: 2900, months: 3, kind: "new_year" } : undefined));
  if (body.verify) return json(await auditCodes().catch((e) => ({ ok: false, error: errText(e).slice(0, 200) })));
  try {
    return json({ ok: true, ...(await syncCodes()) });
  } catch (e) {
    blog("error", "referral_sync_run_failed", { error: errText(e) });
    return json({ error: "failed" }, 500);
  }
}
