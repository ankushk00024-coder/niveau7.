/**
 * POST /api/billing/confirm  { session_id: "cs_live_…" }  →  CheckoutConfirmation
 * Called by the payment-success page. The session is read from Stripe and must belong to the signed-in learner;
 * access is applied from Stripe's subscription state (the same idempotent path as the webhook), never from the URL.
 */
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { confirmCheckout } from "@/lib/billing/server/service";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { json, requireUser } from "@/lib/billing/server/user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!stripeConfigured() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  let sessionId = "";
  try {
    const raw = await req.text();
    if (raw.length > 500) return json({ error: "bad_request" }, 400);
    sessionId = String((JSON.parse(raw || "{}") as { session_id?: unknown }).session_id ?? "");
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    return json(await confirmCheckout(user.id, sessionId));
  } catch (e) {
    blog("error", "confirm_route_error", { user: user.id, error: errText(e) });
    return json({ error: "confirm_failed" }, 502);
  }
}
