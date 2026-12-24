/**
 * Pure mappers: Stripe objects (API 2026-11-18.endive) → the flat snapshots the database functions take.
 * No I/O here, so every mapping rule is unit-tested (billing.test.ts).
 *
 * Shape notes for this API version: a subscription's billing period lives on its items
 * (`items.data[].current_period_*`), and an invoice points at its subscription through
 * `parent.subscription_details.subscription`, with payments under `invoice.payments`.
 */
import type Stripe from "stripe";
import { PLANS, type PlanId } from "./catalog";

const idOf = (x: string | { id: string } | null | undefined) => (x == null ? null : typeof x === "string" ? x : x.id);

export function planForPrice(priceId: string | null | undefined, lookupKey?: string | null): PlanId | null {
  for (const p of Object.values(PLANS)) {
    // any price of the plan, including one made before a discount changed (same base key, older amount)
    if (lookupKey && (lookupKey === p.lookupKey || lookupKey === p.lookupBase || lookupKey.startsWith(`${p.lookupBase}_`))) return p.id;
    if (priceId && typeof process !== "undefined" && process.env[p.priceEnv] === priceId) return p.id;
  }
  return null;
}

export interface SubscriptionSnapshot {
  id: string;
  customer: string;
  user_id: string | null;
  status: Stripe.Subscription.Status;
  price_id: string | null;
  plan_id: string | null;
  currency: string;
  interval: string | null;
  current_period_start: number | null;
  current_period_end: number | null;
  cancel_at_period_end: boolean;
  cancel_at: number | null;
  canceled_at: number | null;
  ended_at: number | null;
  trial_start: number | null;
  trial_end: number | null;
  collection_paused: boolean;
  latest_invoice: string | null;
  livemode: boolean;
  synced_at: number; // ms, server clock when the snapshot was fetched
}

export function subscriptionSnapshot(s: Stripe.Subscription, syncedAtMs: number): SubscriptionSnapshot {
  const items = s.items?.data ?? [];
  const item = items[0];
  const price = item?.price;
  // the period of the subscription = the latest-ending item (all items share it for a single-price plan)
  const cps = items.length ? Math.min(...items.map((i) => i.current_period_start)) : null;
  const cpe = items.length ? Math.max(...items.map((i) => i.current_period_end)) : null;
  return {
    id: s.id,
    customer: idOf(s.customer)!,
    user_id: (s.metadata?.user_id as string | undefined) ?? null,
    status: s.status,
    price_id: price?.id ?? null,
    // the price decides the plan (it changes when a learner moves between Premium and Pro); metadata is the fallback
    plan_id: planForPrice(price?.id, price?.lookup_key) || (s.metadata?.plan_id as string | undefined) || null,
    currency: s.currency,
    // "month", "3 months", "6 months", "year": how long one payment covers
    interval: price?.recurring ? ((price.recurring.interval_count ?? 1) > 1 ? `${price.recurring.interval_count} ${price.recurring.interval}s` : price.recurring.interval) : null,
    current_period_start: cps,
    current_period_end: cpe,
    // newer Stripe API versions schedule a portal cancellation with `cancel_at` (a date) and leave `cancel_at_period_end`
    // false — both mean "won't renew", so access ends at that date and nothing more is charged
    cancel_at_period_end: !!s.cancel_at_period_end || (s.cancel_at != null && s.ended_at == null),
    cancel_at: s.cancel_at ?? null,
    canceled_at: s.canceled_at ?? null,
    ended_at: s.ended_at ?? null,
    trial_start: s.trial_start ?? null,
    trial_end: s.trial_end ?? null,
    collection_paused: !!s.pause_collection,
    latest_invoice: idOf(s.latest_invoice as string | { id: string } | null),
    livemode: s.livemode,
    synced_at: syncedAtMs,
  };
}

export type PaymentStatus = "processing" | "requires_action" | "succeeded" | "failed" | "canceled";

/** What happened to the money for this invoice, from the event that told us plus the invoice itself. */
export function invoicePaymentStatus(eventType: string, inv: Pick<Stripe.Invoice, "status" | "amount_remaining">): PaymentStatus | null {
  if (inv.status === "paid") return "succeeded";
  if (inv.status === "void") return "canceled";
  if (inv.status === "uncollectible") return "failed";
  switch (eventType) {
    case "invoice.paid":
    case "invoice.payment_succeeded":
      return inv.amount_remaining === 0 ? "succeeded" : "processing";
    case "invoice.payment_failed":
      return "failed";
    case "invoice.payment_action_required":
      return "requires_action";
    case "invoice.voided":
      return "canceled";
    case "invoice.marked_uncollectible":
      return "failed";
    default:
      return inv.status === "open" ? "processing" : null;
  }
}

export interface InvoicePaymentRefs {
  payment_intent: string | null;
  charge: string | null;
}

/** The payment intent / charge behind an invoice, from its (expanded) `payments` list. Prefers the paid one. */
export function invoicePaymentRefs(inv: Stripe.Invoice): InvoicePaymentRefs {
  const list = inv.payments?.data ?? [];
  const pick = list.find((p) => p.status === "paid") ?? list[list.length - 1];
  const pay = pick?.payment as { payment_intent?: string | { id: string } | null; charge?: string | { id: string } | null } | undefined;
  return { payment_intent: idOf(pay?.payment_intent ?? null), charge: idOf(pay?.charge ?? null) };
}

export function invoiceSubscriptionId(inv: Stripe.Invoice): string | null {
  return idOf(inv.parent?.subscription_details?.subscription ?? null);
}

export function invoiceSnapshot(
  inv: Stripe.Invoice,
  paymentStatus: PaymentStatus | null,
  refs: InvoicePaymentRefs,
  failure?: { code?: string | null; message?: string | null } | null,
) {
  const subMeta = inv.parent?.subscription_details?.metadata ?? {};
  const tax = (inv.total_taxes ?? []).reduce((s, t) => s + (t.amount ?? 0), 0);
  return {
    id: inv.id!,
    customer: idOf(inv.customer)!,
    user_id: (subMeta.user_id as string | undefined) ?? (inv.metadata?.user_id as string | undefined) ?? null,
    subscription: invoiceSubscriptionId(inv),
    plan_id: (subMeta.plan_id as string | undefined) ?? null,
    number: inv.number,
    status: inv.status,
    billing_reason: inv.billing_reason,
    currency: inv.currency,
    subtotal: inv.subtotal,
    tax,
    total: inv.total,
    amount_due: inv.amount_due,
    amount_paid: inv.amount_paid,
    amount_remaining: inv.amount_remaining,
    hosted_invoice_url: inv.hosted_invoice_url ?? null,
    invoice_pdf: inv.invoice_pdf ?? null,
    period_start: inv.period_start,
    period_end: inv.period_end,
    due_date: inv.due_date,
    paid_at: inv.status_transitions?.paid_at ?? null,
    created: inv.created,
    attempt_count: inv.attempt_count,
    payment_status: paymentStatus,
    payment_intent: refs.payment_intent,
    charge: refs.charge,
    failure_code: failure?.code ?? null,
    // decline messages from Stripe are safe to keep (no card data); cap the length anyway
    failure_reason: failure?.message ? failure.message.slice(0, 300) : null,
    livemode: inv.livemode,
  };
}

export function checkoutSnapshot(s: Stripe.Checkout.Session, accessDays: number | null = null) {
  return {
    id: s.id,
    mode: s.mode,
    status: s.status,
    payment_status: s.payment_status,
    customer: idOf(s.customer),
    user_id: s.client_reference_id ?? (s.metadata?.user_id as string | undefined) ?? null,
    attempt_id: (s.metadata?.attempt_id as string | undefined) ?? null,
    plan_id: (s.metadata?.plan_id as string | undefined) ?? null,
    subscription: idOf(s.subscription as string | { id: string } | null),
    invoice: idOf(s.invoice as string | { id: string } | null),
    payment_intent: idOf(s.payment_intent as string | { id: string } | null),
    amount_total: s.amount_total,
    currency: s.currency,
    access_days: accessDays,
    livemode: s.livemode,
  };
}

/** `request` / `failure_reason`: our admin panel's request id and why the bank sent the money back (live or test comes from the payment). */
export function refundSnapshot(r: Stripe.Refund, chargeAmountRefunded: number) {
  return {
    id: r.id,
    charge: idOf(r.charge as string | { id: string } | null),
    payment_intent: idOf(r.payment_intent as string | { id: string } | null),
    amount: r.amount,
    currency: r.currency,
    status: r.status,
    reason: r.reason,
    charge_amount_refunded: chargeAmountRefunded,
    failure_reason: r.failure_reason ?? null,
    request: r.metadata?.refund_request ?? null,
  };
}

export function disputeSnapshot(d: Stripe.Dispute) {
  return {
    id: d.id,
    charge: idOf(d.charge),
    payment_intent: idOf(d.payment_intent),
    amount: d.amount,
    currency: d.currency,
    status: d.status,
    reason: d.reason,
    livemode: d.livemode,
  };
}

/** Events this integration subscribes to (registered on the webhook endpoint). */
export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "invoice.finalization_failed",
  "invoice.voided",
  "invoice.marked_uncollectible",
  "charge.refunded",
  "refund.updated",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
] as const;

export type HandledEvent = (typeof HANDLED_EVENTS)[number];

export function isHandled(t: string): t is HandledEvent {
  return (HANDLED_EVENTS as readonly string[]).includes(t);
}
