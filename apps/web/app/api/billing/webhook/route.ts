/**
 * POST /api/billing/webhook — Stripe events.
 * The raw body is verified with the endpoint's signing secret before anything else (SubtleCrypto, 5-minute tolerance).
 * Responses: 200 processed / duplicate / ignored · 400 bad signature · 409 another worker has it (Stripe retries) ·
 * 500 processing failed (Stripe retries; the event stays "failed" for reconciliation).
 */
import type Stripe from "stripe";
import { billingDbConfigured } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { processEvent } from "@/lib/billing/server/service";
import { cryptoProvider, stripe, stripeConfigured, webhookSecrets } from "@/lib/billing/server/stripe";
import { json } from "@/lib/billing/server/user";
import { after } from "next/server";
import { dispatchBillingEmails } from "@/lib/email/dispatch";
import { flushTeacherMail } from "@/lib/instructors/server/mail";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!stripeConfigured() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const sig = req.headers.get("stripe-signature");
  if (!sig) return json({ error: "missing_signature" }, 400);
  const raw = await req.text(); // the exact bytes Stripe signed — never parsed or re-serialised before the check
  if (raw.length > 512_000) return json({ error: "too_large" }, 413);
  let event: Stripe.Event | null = null;
  let lastErr: unknown = null;
  for (const secret of webhookSecrets()) {
    try {
      event = await stripe().webhooks.constructEventAsync(raw, sig, secret, undefined, cryptoProvider);
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!event) {
    blog("warn", "webhook_bad_signature", { error: errText(lastErr) });
    return json({ error: "bad_signature" }, 400);
  }
  const outcome = await processEvent(event);
  // e-mails for whatever this event put in the outbox; after the response so Stripe never waits on Brevo
  if (outcome !== "busy") after(async () => {
      await dispatchBillingEmails();
      if (event.type.startsWith("checkout.") || event.type.includes("refund") || event.type.includes("dispute")) await flushTeacherMail();
    });
  if (outcome === "failed") return json({ received: true, outcome }, 500);
  if (outcome === "busy") return json({ received: true, outcome }, 409);
  return json({ received: true, outcome });
}
