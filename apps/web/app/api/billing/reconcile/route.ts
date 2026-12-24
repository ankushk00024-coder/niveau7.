/**
 * GET /api/billing/reconcile — daily repair job (Vercel Cron sends `Authorization: Bearer $CRON_SECRET`).
 * Re-applies Stripe's truth to local records; never creates a charge. Safe to run repeatedly.
 */
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { ensureWebhookEvents, reconcile } from "@/lib/billing/server/service";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { json } from "@/lib/billing/server/user";
import { dispatchBillingEmails } from "@/lib/email/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = req.headers.get("authorization") ?? "";
  if (secret.length < 32 || got.length !== secret.length + 7) return false;
  // constant-time compare
  const a = new TextEncoder().encode(got);
  const b = new TextEncoder().encode(`Bearer ${secret}`);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function GET(req: Request) {
  if (!authorised(req)) return json({ error: "unauthorised" }, 401);
  if (!stripeConfigured() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  try {
    const webhook = await ensureWebhookEvents().catch((e) => ({ error: errText(e) }));
    const report = await reconcile();
    const emails = await dispatchBillingEmails(50);
    return json({ ...(report as object), emails, webhook });
  } catch (e) {
    blog("error", "reconcile_route_error", { error: errText(e) });
    return json({ error: "reconcile_failed" }, 500);
  }
}
