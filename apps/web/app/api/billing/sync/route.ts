/**
 * POST /api/billing/sync — the signed-in learner asks the server to re-read *their own* subscription from Stripe
 * (e.g. right after Checkout). Access still comes only from Stripe's state, through the same idempotent path as webhooks.
 */
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { syncCustomer } from "@/lib/billing/server/service";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { json, requireUser } from "@/lib/billing/server/user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!stripeConfigured() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  try {
    return json(await syncCustomer(user.id));
  } catch (e) {
    blog("error", "sync_route_error", { user: user.id, error: errText(e) });
    return json({ error: "sync_failed" }, 502);
  }
}
