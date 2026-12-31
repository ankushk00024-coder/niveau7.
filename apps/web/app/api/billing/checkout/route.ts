/**
 * POST /api/billing/checkout  { plan: "premium_monthly", locale?: "en" | "fr" }  →  { url } | { already_active: true }
 * The learner must be signed in. Only a plan id is accepted; price and amount come from the server catalogue.
 */
import { after } from "next/server";
import { dispatchBillingEmails } from "@/lib/email/dispatch";
import { DEFAULT_PLAN, isPlanId } from "@/lib/billing/catalog";
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { CheckoutBusyError, createCheckout } from "@/lib/billing/server/service";
import { paymentsOpen } from "@/lib/billing/server/stripe";
import { appOrigin, json, requireUser } from "@/lib/billing/server/user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // production takes payments only with a live Stripe key (never the sandbox): see paymentsOpen()
  if (!paymentsOpen() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  let body: { plan?: unknown; locale?: unknown } = {};
  try {
    const raw = await req.text();
    if (raw.length > 2000) return json({ error: "bad_request" }, 400);
    body = raw ? JSON.parse(raw) : {};
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const plan = body.plan ?? DEFAULT_PLAN;
  if (!isPlanId(plan)) return json({ error: "unknown_plan" }, 400);
  const locale = body.locale === "fr" ? "fr" : "en";
  try {
    const r = await createCheckout({ userId: user.id, email: user.email, planId: plan, origin: appOrigin(req), locale });
    // a plan upgrade happens in place: send its "congratulations" e-mail + push right after the answer
    if ("changed" in r && r.changed) after(() => dispatchBillingEmails().then(() => undefined));
    return json(r);
  } catch (e) {
    if (e instanceof CheckoutBusyError) return json({ error: "checkout_busy" }, 409);
    if ((e as Error).message === "free_months_running") return json({ error: "free_months_running" }, 409);
    blog("error", "checkout_route_error", { user: user.id, error: errText(e) });
    return json({ error: "checkout_unavailable" }, 502);
  }
}
