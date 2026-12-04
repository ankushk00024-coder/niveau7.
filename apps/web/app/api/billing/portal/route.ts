/**
 * POST /api/billing/portal  { locale?: "en" | "fr" }  →  { url } | { no_customer: true }
 * Opens the Stripe customer portal for the signed-in learner's own Stripe customer only.
 */
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { createPortal } from "@/lib/billing/server/service";
import { paymentsOpen } from "@/lib/billing/server/stripe";
import { appOrigin, json, requireUser } from "@/lib/billing/server/user";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // production takes payments only with a live Stripe key (never the sandbox): see paymentsOpen()
  if (!paymentsOpen() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  let locale: "en" | "fr" = "en";
  try {
    const raw = await req.text();
    if (raw.length > 500) return json({ error: "bad_request" }, 400);
    if (raw && (JSON.parse(raw) as { locale?: string }).locale === "fr") locale = "fr";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  try {
    return json(await createPortal({ userId: user.id, origin: appOrigin(req), locale }));
  } catch (e) {
    blog("error", "portal_route_error", { user: user.id, error: errText(e) });
    return json({ error: "portal_unavailable" }, 502);
  }
}
