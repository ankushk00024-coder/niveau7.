/**
 * Our own low prices in Stripe (server only): the $11 thank-you price for regular free learners and the New Year price ($15). The database
 * decides who has an open offer (`loyalty_checkout`); here it becomes one shared Stripe coupon that only our checkout applies. There is no
 * code to type, so the price can't be passed on. If the coupon can't be used, checkout stops: nobody is sent to pay the full price instead.
 */
if (typeof window !== "undefined") throw new Error("server-only");

import type Stripe from "stripe";
import { DbError, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { priceFor, productFor } from "@/lib/billing/server/service";
import { livemode, stripe } from "@/lib/billing/server/stripe";

export type OfferTerms = { price: number; full: number; months: number; kind?: "thanks" | "new_year" };
/** Marks our checkout session, so the webhook knows the offer was used: the $11 thank-you price or the New Year price. */
export const offerTag = (o: OfferTerms) => (o.kind === "new_year" ? "new_year" : "thank_you");
const TAGS = ["thank_you", "new_year"];

/** This learner's open offer for this plan, or null. */
export async function openOffer(userId: string, planId: string): Promise<OfferTerms | null> {
  try {
    return (await serviceRpc<OfferTerms | null>("loyalty_checkout", { p_user: userId, p_plan: planId })) ?? null;
  } catch (e) {
    if (e instanceof DbError && e.code === "PGRST202") return null; // a database without the offer yet
    throw e;
  }
}

/** The coupon for these terms. Coupons can't be edited in Stripe, so its id says exactly what it gives; other terms get another coupon. */
export async function couponFor(o: OfferTerms): Promise<string> {
  const off = o.full - o.price;
  const ny = o.kind === "new_year";
  const id = `parle7_${ny ? "newyear" : "thanks"}_${off}_${o.months}m`;
  const s = stripe();
  let c: Stripe.Coupon | null = await s.coupons.retrieve(id).then((x) => (x.deleted ? null : x), (e) => {
    if ((e as { code?: string }).code === "resource_missing") return null;
    throw e;
  });
  c ??= await s.coupons
    .create({
      id,
      name: ny ? "New Year price" : "Thank you for practising",
      amount_off: off,
      currency: "cad",
      duration: "repeating",
      duration_in_months: o.months,
      applies_to: { products: [await productFor("premium", livemode() ? "live" : "test")] },
      metadata: { offer: offerTag(o) },
    })
    .catch((e) => {
      if ((e as { code?: string }).code === "resource_already_exists") return s.coupons.retrieve(id) as Promise<Stripe.Coupon>; // two at once
      throw e;
    });
  if (!c.valid || c.amount_off !== off || c.currency !== "cad" || c.duration_in_months !== o.months) throw new Error("offer_coupon_mismatch");
  return id;
}

/** After a paid checkout: the offer is used. Repeating it changes nothing. */
export async function recordOffer(session: Stripe.Checkout.Session): Promise<void> {
  if (!TAGS.includes(session.metadata?.offer ?? "") || session.payment_status === "unpaid") return;
  const user = session.client_reference_id ?? session.metadata?.user_id;
  const sub = typeof session.subscription === "string" ? session.subscription : (session.subscription?.id ?? null);
  if (await serviceRpc<boolean>("loyalty_paid", { p_user: user, p_subscription: sub })) blog("info", "offer_used", { user, session: session.id });
}

/** Live proof without charging: opens a real Checkout with the coupon, reads what Stripe would take today, and cancels it at once. */
export async function auditOffer(o: OfferTerms = { price: 1100, full: 2900, months: 3 }) {
  const s = stripe();
  try {
    const coupon = await couponFor(o);
    const sess = await s.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: await priceFor("premium_monthly"), quantity: 1 }],
      discounts: [{ coupon }],
      success_url: "https://www.parle7.com/app",
      cancel_url: "https://www.parle7.com/app",
      metadata: { parle7_audit: "1" },
    });
    await s.checkout.sessions.expire(sess.id).catch(() => {});
    return { ok: sess.amount_total === o.price && sess.amount_subtotal === o.full, live: livemode(), normal_cents: sess.amount_subtotal, pays_cents: sess.amount_total, months: o.months };
  } catch (e) {
    return { ok: false, live: livemode(), error: errText(e).slice(0, 200) };
  }
}
