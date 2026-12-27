/**
 * Learners pay for instructors' services into Parlé 7's own Stripe account (one-time Checkout, server only). The database fixes the
 * price before Checkout opens and applies a payment exactly once when Stripe says it is paid (webhook or the return page). Refunds
 * are written down first (instructor_refunds) and sent from here with the row's id as idempotency key, so none is sent twice.
 */
import type Stripe from "stripe";
import { DbError, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { livemode, stripe } from "@/lib/billing/server/stripe";

if (typeof window !== "undefined") throw new Error("server-only");

const KIND = "instructor";
export interface PayStart { id: string; amount: number; title: string | null; instructor: string; slug: string; email: string | null; thread: string | null }

export async function openCheckout(p: PayStart, o: { origin: string; locale: "en" | "fr"; user?: string; customer?: string; email?: string | null; success: string; cancel: string }): Promise<{ url: string }> {
  const fr = o.locale === "fr";
  const name = p.title ? `${p.title} (${p.instructor})` : fr ? "Parlé 7 : hébergement du profil, 1 mois" : "Parlé 7: profile hosting, 1 month";
  const s = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      ...(o.customer ? { customer: o.customer } : o.email ? { customer_email: o.email } : {}),
      ...(o.user ? { client_reference_id: o.user } : {}),
      line_items: [{ quantity: 1, price_data: { currency: "cad", unit_amount: p.amount, product_data: { name: name.slice(0, 250) } } }],
      metadata: { kind: KIND, payment: p.id },
      payment_intent_data: { description: name.slice(0, 250), metadata: { kind: KIND, payment: p.id } },
      success_url: `${o.origin}${o.success}`,
      cancel_url: `${o.origin}${o.cancel}`,
      locale: fr ? "fr-CA" : "en",
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      ...(p.title ? { custom_text: { submit: { message: fr ? "Paiement unique à Parlé 7. Annulation gratuite jusqu’à 24 heures avant une séance." : "One-time payment to Parlé 7. Free cancellation up to 24 hours before a session." } } } : {}),
    },
    { idempotencyKey: `parle7:${KIND}:${p.id}` },
  );
  await serviceRpc("instructor_pay_opened", { p_id: p.id, p_checkout: s.id, p_livemode: s.livemode });
  blog("info", "instructor_checkout_created", { payment: p.id, session: s.id, amount: p.amount });
  return { url: s.url! };
}

export const isInstructorCheckout = (s: { metadata?: Record<string, string> | null }) => s.metadata?.kind === KIND;

/** Applies what Stripe says about one of our Checkouts. Safe to call any number of times. */
export async function applyCheckout(s: Stripe.Checkout.Session): Promise<{ fresh: boolean; kind: string; learner: string | null; thread: string | null } | null> {
  if (s.payment_status === "paid") {
    const intent = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
    const r = await serviceRpc<{ fresh: boolean; kind: string; learner: string | null; thread: string | null }>("instructor_pay_done", {
      p_id: s.metadata!.payment, p_checkout: s.id, p_intent: intent, p_amount: s.amount_total ?? 0, p_currency: s.currency ?? "", p_livemode: s.livemode,
    });
    if (r.fresh) blog("info", "instructor_paid", { payment: s.metadata!.payment, session: s.id, kind: r.kind, amount: s.amount_total ?? 0 });
    return r;
  }
  if (s.status === "expired") await serviceRpc("instructor_pay_expired", { p_checkout: s.id });
  return null;
}

/** Sends every refund that is waiting. What Stripe refuses for good is marked failed and the team is told; the rest is tried again. */
export async function sendInstructorRefunds(): Promise<number> {
  let n = 0;
  type R = { id: string; amount: number; intent: string; livemode: boolean };
  for (const r of (await serviceRpc<R[]>("instructor_refunds_claim", { p_limit: 20 })) ?? []) {
    if (r.livemode !== livemode()) continue; // a payment of the other Stripe mode
    const seen = (refund: string | null, status: string, error: string | null) => serviceRpc("instructor_refund_seen", { p_intent: r.intent, p_refund: refund, p_amount: r.amount, p_status: status, p_ours: r.id, p_error: error });
    try {
      const x = await stripe().refunds.create({ payment_intent: r.intent, amount: r.amount, metadata: { kind: KIND, request: r.id } }, { idempotencyKey: `parle7:${KIND}-refund:${r.id}` });
      await seen(x.id, x.status ?? "pending", x.failure_reason ?? null);
      n++;
      blog("info", "instructor_refund_sent", { request: r.id, refund: x.id, amount: r.amount });
    } catch (e) {
      const forGood = (e as { type?: string }).type === "StripeInvalidRequestError";
      blog("error", "instructor_refund_failed", { request: r.id, forGood, error: errText(e) });
      if (forGood) await seen(null, "failed", errText(e)).catch(() => {});
    }
  }
  return n;
}

/** Is this refund or dispute about an instructor's service? (A database without the marketplace payments answers no.) */
const ours = (fn: string, args: Record<string, unknown>) =>
  serviceRpc<boolean>(fn, args).catch((e) => {
    if (e instanceof DbError && e.code === "PGRST202") return false;
    throw e;
  });
export const refundSeen = (r: Stripe.Refund, intent: string | null) =>
  intent ? ours("instructor_refund_seen", { p_intent: intent, p_refund: r.id, p_amount: r.amount, p_status: r.status ?? "pending", p_ours: r.metadata?.kind === KIND ? (r.metadata.request ?? null) : null, p_error: r.failure_reason ?? null }) : Promise.resolve(false);
export const disputeSeen = (intent: string | null, status: string, isNew: boolean) => (intent ? ours("instructor_dispute_seen", { p_intent: intent, p_status: status, p_new: isNew }) : Promise.resolve(false));
