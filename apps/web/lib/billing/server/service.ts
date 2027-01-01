/**
 * The payment service (server only). Every Stripe call and every billing write in the app goes through here.
 *
 *   checkout  → createCheckout()  (auth'd learner, trusted plan, one live attempt per learner, idempotent Stripe calls)
 *   webhook   → processEvent()    (claim once → re-read the object from Stripe → apply atomically → mark processed)
 *   portal    → createPortal()
 *   recovery  → reconcile()       (retries failed events, re-syncs live subscriptions, replays missed events)
 *
 * Access is granted only by the database functions, from Stripe's own state — never from a browser redirect.
 */
import { couponFor, offerTag, openOffer, recordOffer } from "@/lib/loyalty/server";
import { applyCheckout, disputeSeen, isInstructorCheckout, refundSeen, sendInstructorRefunds } from "@/lib/instructors/server/pay";
import type Stripe from "stripe";
import { monthsOf, PLANS, savingOf, planRank, termLabel, type PlanId } from "../catalog";
import {
  checkoutSnapshot,
  disputeSnapshot,
  HANDLED_EVENTS,
  invoicePaymentRefs,
  invoicePaymentStatus,
  invoiceSnapshot,
  invoiceSubscriptionId,
  isHandled,
  planForPrice,
  refundSnapshot,
  subscriptionSnapshot,
} from "../normalize";
import { billingRpc, serviceRpc } from "./db";
import { blog, errText } from "./log";
import { livemode, modeEnv, stripe } from "./stripe";

if (typeof window !== "undefined") throw new Error("server-only");

// ── catalogue ───────────────────────────────────────────────────────────────────────────────────

const priceCache = new Map<PlanId, { id: string; at: number }>();

/** The Stripe Price for a plan, verified against the catalogue (amount, currency, interval, active). */
export async function priceFor(planId: PlanId): Promise<string> {
  const hit = priceCache.get(planId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.id;
  const plan = PLANS[planId];
  const s = stripe();
  const envId = modeEnv(plan.priceEnv); // sandbox ids in NAME, live ids in NAME_LIVE (else found by lookup key)
  let price = envId ? await s.prices.retrieve(envId) : (await s.prices.list({ lookup_keys: [plan.lookupKey], active: true, limit: 1 })).data[0];
  if (!price && !envId) price = await createPlanPrice(planId); // first use of a new plan (e.g. Pro): set it up in Stripe once
  if (!price) throw new Error(`price_missing:${planId}`);
  if (!price.active || price.unit_amount !== plan.amount || price.currency !== plan.currency || price.recurring?.interval !== plan.interval || (price.recurring?.interval_count ?? 1) !== plan.intervalCount) {
    blog("error", "price_mismatch", { plan: planId, price: price.id, amount: price.unit_amount ?? -1, currency: price.currency });
    throw new Error("price_mismatch");
  }
  priceCache.set(planId, { id: price.id, at: Date.now() });
  return price.id;
}

/**
 * Creates the Stripe Price for a catalogue plan (idempotent: same keys → same objects). Every term of a plan (1, 3, 6, 12 months)
 * sits under one Stripe Product per plan, so Stripe's reports group Premium and Pro together; the product is created only once.
 */
async function createPlanPrice(planId: PlanId) {
  const plan = PLANS[planId];
  const s = stripe();
  const mode = livemode() ? "live" : "test";
  const product = await productFor(plan.tier, mode);
  const term = plan.months === 1 ? "monthly" : plan.months === 12 ? "yearly" : `every ${plan.months} months`;
  const price = await s.prices.create(
    {
      product,
      unit_amount: plan.amount,
      currency: plan.currency,
      recurring: { interval: plan.interval, interval_count: plan.intervalCount },
      lookup_key: plan.lookupKey,
      nickname: `${plan.name.en} ${term}`,
      tax_behavior: "exclusive",
      metadata: { plan_id: planId, months: String(plan.months) },
    },
    { idempotencyKey: `parle7:price:${plan.lookupKey}:${mode}:v1` },
  );
  blog("info", "plan_price_created", { plan: planId, product, price: price.id, amount: plan.amount });
  return price;
}

/** The Stripe Product of a plan: the one its monthly price already uses, else created once. */
export async function productFor(tier: "premium" | "pro", mode: string): Promise<string> {
  const monthly = PLANS[tier === "pro" ? "pro_monthly" : "premium_monthly"];
  const existing = (await stripe().prices.list({ lookup_keys: [monthly.lookupKey], limit: 1 })).data[0];
  if (existing) return typeof existing.product === "string" ? existing.product : existing.product.id;
  const product = await stripe().products.create(
    {
      name: monthly.name.en,
      description:
        tier === "pro"
          ? "Everything in Parlé 7 Premium, plus full mock tests at your level, PDF question packs and early access to new features."
          : "Full access to Parlé 7: speaking with an AI examiner, reading, pronunciation, study with friends and more.",
      statement_descriptor: "PARLE 7",
      metadata: { plan_id: monthly.id },
    },
    { idempotencyKey: `parle7:product:${monthly.id}:${mode}:v1` },
  );
  return product.id;
}

// ── customers ───────────────────────────────────────────────────────────────────────────────────

export async function customerFor(userId: string, email: string | null): Promise<string> {
  const live = livemode();
  const existing = await billingRpc<string | null>("billing_customer_get", { p_user: userId, p_livemode: live });
  if (existing) return existing;
  // idempotency key per user: concurrent first purchases create one Stripe customer, not two
  const c = await stripe().customers.create(
    { email: email ?? undefined, metadata: { user_id: userId } },
    { idempotencyKey: `parle7:customer:${userId}:${live ? "live" : "test"}` },
  );
  const stored = await billingRpc<string>("billing_customer_put", { p_user: userId, p_customer: c.id, p_livemode: live });
  if (stored !== c.id) blog("warn", "customer_race_kept_existing", { user: userId, kept: stored, created: c.id });
  blog("info", "customer_created", { user: userId, customer: stored });
  return stored;
}

// ── checkout ────────────────────────────────────────────────────────────────────────────────────

export type CheckoutResult = { url: string } | { already_active: true } | { changed: true; plan: PlanId };

type Begin = {
  already_active: boolean;
  /** the learner already pays through Stripe: switch that subscription's plan instead of a second checkout */
  subscription_id?: string;
  current_plan?: string | null;
  attempt_id?: string;
  status?: "creating" | "open";
  url?: string | null;
  session_id?: string | null;
  claimed?: boolean;
  claim_no?: number;
  claimed_at?: number;
};

export class CheckoutBusyError extends Error {
  constructor() {
    super("checkout_busy");
  }
}

/**
 * One live checkout per learner. The request that claims the attempt creates the Stripe session (idempotency key and
 * every parameter fixed by the claim, so network retries can't diverge); concurrent clicks wait and reuse its URL.
 */
export async function createCheckout(opts: { userId: string; email: string | null; planId: PlanId; origin: string; locale: "en" | "fr" }): Promise<CheckoutResult> {
  const { userId, planId } = opts;
  const live = livemode();
  const begin = () => billingRpc<Begin>("billing_checkout_begin", { p_user: userId, p_plan: planId, p_livemode: live });
  let b = await begin();
  for (let i = 0; !b.already_active && !b.claimed && b.status === "creating" && i < 30; i++) {
    await new Promise((r) => setTimeout(r, 400)); // another request of this learner is creating the session
    b = await begin();
  }
  if (b.already_active) {
    blog("info", "checkout_skipped_already_active", { user: userId });
    return { already_active: true };
  }
  if (b.subscription_id) return changePlan({ userId, subscriptionId: b.subscription_id, planId });
  const attemptId = b.attempt_id!;
  // the learner's own low price ($11 thank-you, or the New Year price during its week): applied here, never typed
  const offer = await openOffer(userId, planId);
  if (b.status === "open" && b.session_id) {
    const s = await stripe().checkout.sessions.retrieve(b.session_id).catch(() => null);
    if (s?.status === "open" && offer && s.metadata?.offer !== offerTag(offer)) {
      await stripe().checkout.sessions.expire(s.id); // opened at the full price before the offer: start again at their price
    } else if (s?.status === "open" && s.url) {
      blog("info", "checkout_reused", { user: userId, attempt: attemptId, session: s.id });
      return { url: s.url };
    }
    if (s?.status === "complete") return { url: `${opts.origin}/app/checkout/success?session_id=${encodeURIComponent(s.id)}` }; // paid; webhook on its way
    await billingRpc("billing_checkout_failed", { p_attempt: attemptId }); // expired at Stripe: start a fresh attempt
    return createCheckout(opts);
  }
  if (!b.claimed) throw new CheckoutBusyError();
  try {
    const price = await priceFor(planId);
    const customer = await customerFor(userId, opts.email);
    const taxOn = process.env.STRIPE_TAX_ENABLED === "true";
    const coupon = offer ? await couponFor(offer) : null;
    // a learner who came through a creator's link gets that creator's code applied; everyone else may type a code. Discounts never add up,
    // so a plan that is already cheaper than paying monthly ($59 for 3 months, $99 a year) takes no code either.
    // During the New Year week creators' codes are closed on every plan (the database gives no creator code then).
    const low = savingOf(PLANS[planId]) > 0 || (!coupon && !!(await billingRpcSafe<object | null>("new_year_public", {})));
    const promo = coupon || low ? null : await billingRpcSafe<string | null>("referral_checkout_promo", { p_user: userId, p_plan: planId, p_livemode: live });
    const fr = opts.locale === "fr";
    const session = await stripe().checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        client_reference_id: userId,
        line_items: [{ price, quantity: 1 }],
        metadata: { user_id: userId, plan_id: planId, attempt_id: attemptId, ...(offer ? { offer: offerTag(offer) } : {}) },
        subscription_data: { metadata: { user_id: userId, plan_id: planId } },
        // Stripe fills {CHECKOUT_SESSION_ID}; the success page asks the server to confirm that exact session with Stripe
        success_url: `${opts.origin}/app/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${opts.origin}/app/billing?checkout=cancel`,
        billing_address_collection: "required",
        customer_update: { address: "auto", name: "auto" },
        automatic_tax: { enabled: taxOn },
        payment_method_collection: "always",
        ...(coupon ? { discounts: [{ coupon }] } : promo ? { discounts: [{ promotion_code: promo }] } : low ? {} : { allow_promotion_codes: true }),
        locale: fr ? "fr-CA" : "en",
        // fixed by the claim (not by this request's clock), so a retried call sends identical parameters
        expires_at: (b.claimed_at ?? Math.floor(Date.now() / 1000)) + 31 * 60,
        custom_text: {
          submit: {
            message: offer
              ? fr
                ? `${offer.price / 100} $ par mois pendant ${offer.months} mois, puis ${offer.full / 100} $ par mois. Renouvelé automatiquement ; annulable à tout moment depuis votre compte.`
                : `$${offer.price / 100} a month for ${offer.months} months, then $${offer.full / 100} a month. Renews automatically; cancel any time from your account.`
              : fr
              ? monthsOf(planId) > 1
                ? `Un paiement pour ${termLabel(monthsOf(planId), "fr")}, renouvelé automatiquement ${monthsOf(planId) === 12 ? "chaque année" : `tous les ${monthsOf(planId)} mois`}. Annulable à tout moment depuis votre compte ; l’accès reste ouvert jusqu’à la fin de la période payée.`
                : "Abonnement mensuel renouvelé automatiquement. Annulable à tout moment depuis votre compte ; l’accès reste ouvert jusqu’à la fin de la période payée."
              : monthsOf(planId) > 1
                ? `One payment for ${termLabel(monthsOf(planId), "en")}, renewed automatically ${monthsOf(planId) === 12 ? "every year" : `every ${monthsOf(planId)} months`}. Cancel any time from your account; access stays open until the end of the paid period.`
                : "Monthly subscription that renews automatically. Cancel any time from your account; access stays open until the end of the paid period.",
          },
        },
      },
      { idempotencyKey: `parle7:checkout:${attemptId}:${b.claim_no ?? 1}${promo ? `:${promo}` : ""}${coupon ? `:${coupon}` : ""}` },
    );
    await billingRpc("billing_checkout_opened", {
      p_attempt: attemptId,
      p_session: session.id,
      p_url: session.url,
      p_expires_at: new Date(session.expires_at * 1000).toISOString(),
    });
    blog("info", "checkout_created", { user: userId, attempt: attemptId, session: session.id, customer });
    return { url: session.url! };
  } catch (e) {
    blog("error", "checkout_failed", { user: userId, attempt: attemptId, error: errText(e) });
    await billingRpc("billing_checkout_failed", { p_attempt: attemptId }).catch(() => {});
    throw e;
  }
}

// ── plan change (Premium ↔ Pro) ──

/**
 * Moves the learner's Stripe subscription to another plan. Upgrades are charged now for the rest of the period
 * (prorated, one invoice); downgrades credit the unused part to the next invoice. The plan is applied from Stripe's
 * answer, the same way a webhook would.
 */
export async function changePlan(opts: { userId: string; subscriptionId: string; planId: PlanId }): Promise<CheckoutResult> {
  const s = stripe();
  const sub = await s.subscriptions.retrieve(opts.subscriptionId, { expand: ["discounts"] });
  const owner = await billingRpc<string | null>("billing_customer_get", { p_user: opts.userId, p_livemode: livemode() });
  if (!owner || String(sub.customer) !== owner) throw new Error("subscription_not_yours");
  if (!["active", "trialing", "past_due"].includes(sub.status)) throw new Error("subscription_not_active");
  const item = sub.items.data[0];
  const price = await priceFor(opts.planId);
  if (item.price.id === price) return { already_active: true };
  const was = planForPrice(item.price.id, item.price.lookup_key) ?? String(sub.metadata?.plan_id ?? "");
  // moving to Pro, or to a longer term of the same plan, is charged now (unused time is credited); anything else waits
  const up = planRank(opts.planId) > planRank(was) || (planRank(opts.planId) === planRank(was) && monthsOf(opts.planId) > monthsOf(was));
  // our own coupons ($11, New Year, two free months) are for monthly payments: they never come off a longer term's price
  const longer = monthsOf(opts.planId) > monthsOf(was);
  const now = longer ? sub.discounts.filter((d): d is Exclude<typeof d, string> => typeof d !== "string") : [];
  const couponOf = (d: (typeof now)[number]) => (typeof d.source?.coupon === "string" ? d.source.coupon : d.source?.coupon?.id) ?? "";
  if (now.some((d) => couponOf(d) === SORRY_COUPON)) throw new Error("free_months_running");
  // a plan that is already cheaper than paying monthly takes no creator code: one that was on the monthly plan ends here
  const drops = (d: (typeof now)[number]) => savingOf(PLANS[opts.planId]) > 0 || couponOf(d).startsWith("parle7_");
  const ours = now.some(drops);
  const kept = now.filter((d) => !drops(d)).map((d) => ({ discount: d.id }));
  await s.subscriptions.update(
    sub.id,
    {
      items: [{ id: item.id, price }],
      ...(ours ? { discounts: kept.length ? kept : ("" as const) } : {}),
      proration_behavior: up ? "always_invoice" : "create_prorations",
      payment_behavior: up ? "error_if_incomplete" : "allow_incomplete",
      cancel_at_period_end: false,
      metadata: { ...sub.metadata, user_id: opts.userId, plan_id: opts.planId },
    },
    { idempotencyKey: `parle7:plan:${sub.id}:${opts.planId}:${item.current_period_start}` },
  );
  blog("info", "plan_changed", { user: opts.userId, subscription: sub.id, plan: opts.planId, upgrade: up });
  const fresh = await s.subscriptions.retrieve(sub.id);
  const latest = typeof fresh.latest_invoice === "string" ? fresh.latest_invoice : fresh.latest_invoice?.id;
  if (latest) await syncInvoice(latest, "invoice.updated");
  else await syncSubscription(sub.id);
  if (up) {
    // an upgrade has no new checkout, so record it in the e-mail outbox (deduplicated per subscription, plan and period):
    // the learner gets the same "congratulations" e-mail + push as a first purchase
    await billingRpc("billing_notify", {
      p_user: opts.userId,
      p_kind: "plan_upgraded",
      p_ref: `${sub.id}:${opts.planId}:${item.current_period_start}`,
      p_data: { plan: opts.planId, subscription: sub.id },
    }).catch((e) => blog("warn", "plan_upgrade_notify_failed", { user: opts.userId, error: errText(e) }));
  }
  return { changed: true, plan: opts.planId };
}

const SORRY_COUPON = "parle7_sorry_2_months";

/** The next two monthly payments cost nothing (after a 1 or 2 star rating). Discounts already on the plan stay. Repeating it changes nothing. */
export async function giveTwoFreeMonths(userId: string, subscriptionId: string): Promise<{ until: string }> {
  const s = stripe();
  const id = SORRY_COUPON;
  const c = await s.coupons.retrieve(id).catch((e) => {
    if ((e as { code?: string }).code !== "resource_missing") throw e;
    return s.coupons.create({ id, name: "Two free months from Parlé 7", percent_off: 100, duration: "repeating", duration_in_months: 2 });
  });
  if (c.deleted || !c.valid || c.percent_off !== 100 || c.duration_in_months !== 2) throw new Error("sorry_coupon_mismatch");
  const sub = await s.subscriptions.retrieve(subscriptionId, { expand: ["discounts"] });
  const owner = await billingRpc<string | null>("billing_customer_get", { p_user: userId, p_livemode: livemode() });
  if (!owner || String(sub.customer) !== owner) throw new Error("subscription_not_yours");
  const item = sub.items.data[0];
  const every = item.price.recurring;
  if (sub.status !== "active" || sub.cancel_at_period_end || every?.interval !== "month" || every.interval_count !== 1) throw new Error("not_a_monthly_plan");
  const now = sub.discounts.filter((d): d is Exclude<typeof d, string> => typeof d !== "string");
  if (!now.some((d) => d.source?.coupon && (typeof d.source.coupon === "string" ? d.source.coupon : d.source.coupon.id) === id))
    await s.subscriptions.update(sub.id, { discounts: [...now.map((d) => ({ discount: d.id })), { coupon: id }], proration_behavior: "none" }, { idempotencyKey: `parle7:sorry:${sub.id}` });
  const end = new Date(item.current_period_end * 1000);
  end.setUTCMonth(end.getUTCMonth() + 2);
  blog("info", "two_free_months", { user: userId, subscription: sub.id });
  return { until: end.toISOString() };
}

// ── portal ──────────────────────────────────────────────────────────────────────────────────────

let portalCache: { id: string; live: boolean } | null = null;

/**
 * The customer-portal configuration for the current mode: STRIPE_PORTAL_CONFIGURATION(_LIVE) if set, else the one tagged
 * app=parle7, else created once (cards, invoices, address, cancel at period end; plan changes happen in the app).
 */
async function portalConfiguration(origin: string): Promise<string> {
  const live = livemode();
  if (portalCache?.live === live) return portalCache.id;
  const fromEnv = modeEnv("STRIPE_PORTAL_CONFIGURATION");
  if (fromEnv) return (portalCache = { id: fromEnv, live }).id;
  const s = stripe();
  const found = (await s.billingPortal.configurations.list({ active: true, limit: 50 })).data.find((c) => c.metadata?.app === "parle7");
  if (found) return (portalCache = { id: found.id, live }).id;
  const site = origin.startsWith("https://") ? origin : "https://www.parle7.com";
  const created = await s.billingPortal.configurations.create(
    {
      business_profile: { headline: "Parlé 7 — manage your subscription", privacy_policy_url: `${site}/privacy`, terms_of_service_url: `${site}/terms` },
      default_return_url: `${site}/app/billing`,
      features: {
        customer_update: { enabled: true, allowed_updates: ["address", "name", "phone", "tax_id"] },
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: {
          enabled: true,
          mode: "at_period_end",
          proration_behavior: "none",
          cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "other"] },
        },
        subscription_update: { enabled: false },
      },
      metadata: { app: "parle7" },
    },
    { idempotencyKey: `parle7:portal:${live ? "live" : "test"}:v1` },
  );
  blog("info", "portal_configuration_created", { id: created.id, live });
  return (portalCache = { id: created.id, live }).id;
}

export async function createPortal(opts: { userId: string; origin: string; locale: "en" | "fr" }): Promise<{ url: string } | { no_customer: true }> {
  const customer = await billingRpc<string | null>("billing_customer_get", { p_user: opts.userId, p_livemode: livemode() });
  if (!customer) return { no_customer: true };
  const s = await stripe().billingPortal.sessions.create({
    customer,
    return_url: `${opts.origin}/app/billing`,
    locale: opts.locale === "fr" ? "fr-CA" : "en",
    configuration: await portalConfiguration(opts.origin),
  });
  blog("info", "portal_created", { user: opts.userId, customer });
  return { url: s.url };
}

// ── webhook events ──────────────────────────────────────────────────────────────────────────────

export type ProcessOutcome = "processed" | "duplicate" | "busy" | "ignored" | "failed";

const objectId = (e: Stripe.Event) => (e.data.object as { id?: string }).id ?? null;

/**
 * Process one verified event exactly once. Effects are computed from objects re-fetched from Stripe (not the event
 * body), so retries, duplicates and out-of-order deliveries all converge on Stripe's current truth.
 */
export async function processEvent(event: Stripe.Event): Promise<ProcessOutcome> {
  const ids = { event: event.id, type: event.type, object: objectId(event) };
  if (event.livemode !== livemode()) {
    blog("warn", "event_wrong_mode", ids);
    return "ignored";
  }
  const claim = await billingRpc<string>("billing_event_claim", {
    p_event_id: event.id,
    p_type: event.type,
    p_object: objectId(event),
    p_livemode: event.livemode,
    p_api_version: event.api_version ?? null,
    p_created: event.created,
  });
  if (claim === "duplicate") {
    blog("info", "event_duplicate", ids);
    return "duplicate";
  }
  if (claim === "busy") {
    blog("info", "event_busy", ids);
    return "busy";
  }
  try {
    const handled = await apply(event);
    await billingRpc("billing_event_finish", { p_event_id: event.id, p_status: handled ? "processed" : "ignored", p_error: null });
    blog("info", handled ? "event_processed" : "event_ignored", ids);
    return handled ? "processed" : "ignored";
  } catch (e) {
    const msg = errText(e);
    if (msg.includes("billing_unknown_customer")) {
      // a Stripe object that belongs to no Parlé 7 learner (created by hand in the Dashboard, or a deleted account):
      // keep the event with its reason for review, but don't make Stripe retry it forever
      await billingRpc("billing_event_finish", { p_event_id: event.id, p_status: "ignored", p_error: msg }).catch(() => {});
      blog("warn", "event_not_ours", { ...ids, error: msg });
      return "ignored";
    }
    await billingRpc("billing_event_finish", { p_event_id: event.id, p_status: "failed", p_error: msg }).catch(() => {});
    blog("error", "event_failed", { ...ids, error: msg });
    return "failed";
  }
}

/**
 * Refunds and disputes point at a payment. Stripe can send them in the same second as the invoice that recorded that
 * payment, so if we don't know the payment yet, record its invoice first (from Stripe) and try once more.
 */
async function withPayment<T>(paymentIntent: string | null, apply: () => Promise<T>): Promise<T> {
  try {
    return await apply();
  } catch (e) {
    if (!paymentIntent || !errText(e).includes("billing_payment_not_found")) throw e;
    const ip = await stripe().invoicePayments.list({ payment: { type: "payment_intent", payment_intent: paymentIntent }, limit: 1 });
    const inv = ip.data[0]?.invoice;
    const invId = typeof inv === "string" ? inv : inv?.id;
    if (!invId) throw e;
    await syncInvoice(invId, "invoice.paid");
    return apply();
  }
}

/** Records a refund as Stripe has it now (webhook, or right after the admin panel sent it). Repeating it changes nothing. */
async function applyRefund(r: Stripe.Refund): Promise<true> {
  const chargeId = typeof r.charge === "string" ? r.charge : r.charge?.id;
  const charge = chargeId ? await stripe().charges.retrieve(chargeId) : null;
  const pi = typeof r.payment_intent === "string" ? r.payment_intent : (r.payment_intent?.id ?? null);
  await withPayment(pi, () => billingRpc("billing_apply_refund", { p: refundSnapshot(r, charge?.amount_refunded ?? 0) }));
  return true;
}

/** What admin_refund_start returned: checked, recorded and allowed by the database. */
export interface RefundRequest {
  status: "started" | "sent";
  refund: string | null;
  payment_intent: string | null;
  charge: string | null;
  livemode: boolean;
  reason: string;
  amount: number;
  user_id: string | null;
  subscription: string | null;
  /** the whole latest payment goes back: the plan it paid for ends now */
  ends_plan: boolean;
  stop_autopay: boolean;
}
export type RefundOutcome =
  | { ok: true; status: string; refund: string; plan: "ended" | "autopay_off" | "unchanged" | "check_stripe"; recorded: boolean }
  | { ok: false; error: string; unsure?: boolean };

const REFUND_ERRORS: Record<string, string> = {
  charge_already_refunded: "already_refunded",
  charge_disputed: "payment_disputed",
  balance_insufficient: "balance_low",
  insufficient_funds: "balance_low",
  resource_missing: "wrong_mode",
  refund_disputed_payment: "payment_disputed",
};

/**
 * Sends money back through Stripe to the card or account it came from. The request id is Stripe's idempotency key, so a
 * double click, a retry or a lost answer can never refund twice.
 */
export async function sendRefund(id: string, q: RefundRequest): Promise<RefundOutcome> {
  const refuse = async (error: string): Promise<RefundOutcome> => {
    await serviceRpc("billing_refund_refused", { p_id: id, p_error: error }).catch((e) => blog("error", "refund_refusal_not_saved", { request: id, error: errText(e) }));
    return { ok: false, error };
  };
  if (q.livemode !== livemode()) return refuse("wrong_mode");
  const s = stripe();
  let r: Stripe.Refund;
  try {
    r = q.refund
      ? await s.refunds.retrieve(q.refund)
      : await s.refunds.create(
          {
            ...(q.payment_intent ? { payment_intent: q.payment_intent } : { charge: q.charge! }),
            amount: q.amount,
            reason: q.reason === "duplicate" ? "duplicate" : "requested_by_customer",
            metadata: { refund_request: id },
          },
          { idempotencyKey: `parle7:refund:${id}` },
        );
  } catch (e) {
    const x = e as { type?: string; code?: string; statusCode?: number };
    blog("error", "refund_refused", { request: id, type: x.type, code: x.code, error: errText(e) });
    // Stripe gave a clear no: free the amount again. No clear answer (network, 5xx, 409): keep the request, the same id can be sent again.
    const clearNo = !!x.statusCode && x.statusCode >= 400 && x.statusCode < 500 && x.statusCode !== 409 && x.statusCode !== 429;
    if (!clearNo) return { ok: false, error: "stripe_unsure", unsure: true };
    return refuse(x.statusCode === 401 || x.statusCode === 403 ? "stripe_not_allowed" : (REFUND_ERRORS[x.code ?? ""] ?? "stripe_refused"));
  }
  // from here the money is on its way: nothing below may turn that into an error
  const recorded = await applyRefund(r).catch((e) => {
    blog("error", "refund_record_failed", { request: id, refund: r.id, error: errText(e) }); // the webhook records it
    return false;
  });
  const failed = r.status === "failed" || r.status === "canceled";
  let plan: "ended" | "autopay_off" | "unchanged" | "check_stripe" = "unchanged";
  if (q.subscription && !failed && (q.ends_plan || q.stop_autopay)) {
    try {
      if (q.ends_plan) await s.subscriptions.cancel(q.subscription, { invoice_now: false, prorate: false });
      else await s.subscriptions.update(q.subscription, { cancel_at_period_end: true });
      plan = q.ends_plan ? "ended" : "autopay_off";
      await syncSubscription(q.subscription).catch((e) => blog("warn", "refund_sync_failed", { subscription: q.subscription, error: errText(e) }));
    } catch (e) {
      plan = "check_stripe";
      blog("error", "refund_autopay_failed", { request: id, subscription: q.subscription, error: errText(e) });
    }
  }
  blog("info", "refund_sent", { request: id, refund: r.id, status: r.status, amount: r.amount, user: q.user_id, plan });
  return failed ? { ok: false, error: "refund_failed" } : { ok: true, status: r.status ?? "pending", refund: r.id, plan, recorded };
}

async function apply(event: Stripe.Event): Promise<boolean> {
  if (!isHandled(event.type)) return false;
  const s = stripe();
  const obj = event.data.object as { id: string };
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const session = await s.checkout.sessions.retrieve(obj.id);
      if (isInstructorCheckout(session)) {
        await applyCheckout(session); // a teacher's service, paid once: nothing to do with plans
        await sendInstructorRefunds(); // e.g. the session was cancelled while the learner was paying
        return true;
      }
      const r = await billingRpc<{ user_id?: string }>("billing_apply_checkout", { p: checkoutSnapshot(session) });
      if (session.mode === "subscription" && session.subscription) await syncSubscription(session.subscription as string);
      if (session.invoice) await syncInvoice(session.invoice as string, "invoice.paid");
      await recordOffer(session);
      if (event.type === "checkout.session.completed") await recordReferral(session);
      blog("info", "checkout_applied", { session: session.id, status: session.status ?? "", payment: session.payment_status, user: r?.user_id ?? null });
      return true;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await syncSubscription(obj.id);
      return true;
    case "invoice.paid":
    case "invoice.payment_failed":
    case "invoice.payment_action_required":
    case "invoice.finalization_failed":
    case "invoice.voided":
    case "invoice.marked_uncollectible":
      await syncInvoice(obj.id, event.type);
      return true;
    case "charge.refunded": {
      const charge = await s.charges.retrieve(obj.id, { expand: ["refunds"] });
      const pi = typeof charge.payment_intent === "string" ? charge.payment_intent : (charge.payment_intent?.id ?? null);
      for (const r of charge.refunds?.data ?? []) if (!(await refundSeen(r, pi))) await withPayment(pi, () => billingRpc("billing_apply_refund", { p: refundSnapshot(r, charge.amount_refunded) }));
      return true;
    }
    case "refund.updated":
    case "refund.failed": {
      const r = await s.refunds.retrieve(obj.id);
      if (await refundSeen(r, typeof r.payment_intent === "string" ? r.payment_intent : (r.payment_intent?.id ?? null))) return true;
      return applyRefund(r);
    }
    case "charge.dispute.created":
    case "charge.dispute.updated":
    case "charge.dispute.closed": {
      const d = await s.disputes.retrieve(obj.id);
      const pi = typeof d.payment_intent === "string" ? d.payment_intent : (d.payment_intent?.id ?? null);
      if (await disputeSeen(pi, d.status, event.type === "charge.dispute.created")) return true;
      await withPayment(pi, () => billingRpc("billing_apply_dispute", { p: disputeSnapshot(d) }));
      return true;
    }
  }
  return false;
}

/** A checkout that used one of our creator codes (applied from a link or typed): credit the creator. Never blocks billing. */
async function recordReferral(session: Stripe.Checkout.Session) {
  const promos = (session.discounts ?? []).map((d) => (typeof d.promotion_code === "string" ? d.promotion_code : d.promotion_code?.id)).filter(Boolean) as string[];
  if (!promos.length) return;
  const user = session.client_reference_id ?? (session.metadata?.user_id as string | undefined) ?? null;
  for (const promo of promos) {
    try {
      const hit = await serviceRpc<boolean>("referral_checkout_record", {
        p_user: user,
        p_promotion_code: promo,
        p_session: session.id,
        p_subscription: typeof session.subscription === "string" ? session.subscription : (session.subscription?.id ?? null),
        p_plan: (session.metadata?.plan_id as string | undefined) ?? null,
        p_amount_total: session.amount_total ?? 0,
        p_amount_discount: session.total_details?.amount_discount ?? 0,
        p_currency: session.currency ?? "cad",
        p_livemode: session.livemode,
      });
      if (hit) blog("info", "referral_redeemed", { session: session.id, promo, user });
    } catch (e) {
      blog("error", "referral_record_failed", { session: session.id, promo, error: errText(e) });
    }
  }
}

/** Referral lookups must never stop a payment: on any error, checkout simply goes ahead without the code. */
async function billingRpcSafe<T>(fn: string, args: Record<string, unknown>): Promise<T | null> {
  try {
    return await serviceRpc<T>(fn, args);
  } catch (e) {
    blog("warn", "referral_lookup_failed", { fn, error: errText(e) });
    return null;
  }
}

export async function syncSubscription(id: string) {
  const sub = await stripe().subscriptions.retrieve(id);
  const r = await billingRpc<{ user_id: string; status: string; previous?: string | null; has_access?: boolean; stale?: boolean }>("billing_apply_subscription", {
    p: subscriptionSnapshot(sub, Date.now()),
  });
  blog("info", "subscription_synced", { subscription: id, customer: String(sub.customer), user: r.user_id, status: r.status, previous: r.previous ?? null, access: r.has_access ?? null, stale: r.stale ?? false });
  return r;
}

export async function syncInvoice(id: string, eventType: string) {
  const s = stripe();
  const inv = await s.invoices.retrieve(id, { expand: ["payments"] });
  const refs = invoicePaymentRefs(inv);
  let failure: { code?: string | null; message?: string | null } | null = null;
  if ((eventType === "invoice.payment_failed" || eventType === "invoice.payment_action_required") && refs.payment_intent) {
    const pi = await s.paymentIntents.retrieve(refs.payment_intent).catch(() => null);
    const err = pi?.last_payment_error;
    if (err) failure = { code: err.decline_code ?? err.code ?? null, message: err.message ?? null };
  }
  const status = invoicePaymentStatus(eventType, inv);
  const r = await billingRpc<{ user_id: string; status: string; payment_status: string | null }>("billing_apply_invoice", { p: invoiceSnapshot(inv, status, refs, failure) });
  blog("info", "invoice_synced", { invoice: id, user: r.user_id, status: r.status, payment: r.payment_status ?? null, failure: failure?.code ?? null });
  const subId = invoiceSubscriptionId(inv);
  if (subId) await syncSubscription(subId); // keep the period dates in step with the invoice
  return r;
}

/**
 * Re-read one learner's subscriptions from Stripe and apply them (used when they come back from Checkout, so access
 * shows up even if a webhook is late). Reads Stripe only — the browser's word is never taken for a payment.
 */
export async function syncCustomer(userId: string): Promise<{ synced: number }> {
  const customer = await billingRpc<string | null>("billing_customer_get", { p_user: userId, p_livemode: livemode() });
  if (!customer) return { synced: 0 };
  const subs = await stripe().subscriptions.list({ customer, status: "all", limit: 5 });
  let n = 0;
  for (const sub of subs.data) {
    const latest = typeof sub.latest_invoice === "string" ? sub.latest_invoice : sub.latest_invoice?.id;
    if (latest) await syncInvoice(latest, "invoice.updated");
    else await syncSubscription(sub.id);
    n++;
  }
  blog("info", "customer_synced", { user: userId, customer, subscriptions: n });
  return { synced: n };
}

// ── checkout confirmation (success page) ────────────────────────────────────────────────────────

export type CheckoutConfirmation =
  | { state: "paid"; plan: PlanId; amount: number; currency: string; renews_at: string | null; receipt_url: string | null; invoice_number: string | null; has_access: boolean }
  | { state: "processing" }
  | { state: "not_paid" }
  | { state: "not_found" };

/**
 * The learner is back from Stripe Checkout with ?session_id=…. Read that session from Stripe (never trust the URL alone),
 * check it is theirs and in the current mode, apply the subscription through the same idempotent path as the webhook, and
 * return what the success page shows (plan, amount, next renewal, receipt). Access still comes only from Stripe's state.
 */
export async function confirmCheckout(userId: string, sessionId: string): Promise<CheckoutConfirmation> {
  if (!/^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(sessionId)) return { state: "not_found" };
  if (sessionId.startsWith("cs_live_") !== livemode()) return { state: "not_found" };
  const s = stripe();
  const session = await s.checkout.sessions.retrieve(sessionId, { expand: ["subscription", "invoice"] }).catch(() => null);
  if (!session) return { state: "not_found" };
  const owner = session.client_reference_id ?? session.metadata?.user_id ?? null;
  if (owner !== userId) {
    blog("warn", "confirm_wrong_owner", { user: userId, session: session.id });
    return { state: "not_found" };
  }
  if (session.status === "open") return { state: "not_paid" };
  if (session.status === "expired") return { state: "not_paid" };
  if (session.payment_status === "unpaid") return { state: "processing" }; // e.g. a bank debit still clearing
  const sub = typeof session.subscription === "string" ? await s.subscriptions.retrieve(session.subscription) : session.subscription;
  if (!sub) return { state: "processing" };
  const latest = typeof sub.latest_invoice === "string" ? sub.latest_invoice : sub.latest_invoice?.id;
  const applied = latest ? await syncInvoice(latest, "invoice.paid").then(() => syncSubscription(sub.id)) : await syncSubscription(sub.id);
  const invoice = latest ? await s.invoices.retrieve(latest).catch(() => null) : null;
  const item = sub.items.data[0];
  const plan = (planForPrice(item?.price.id, item?.price.lookup_key) ?? (sub.metadata?.plan_id as PlanId | undefined) ?? "premium_monthly") as PlanId;
  const periodEnd = item?.current_period_end ?? null;
  blog("info", "checkout_confirmed", { user: userId, session: session.id, subscription: sub.id, status: sub.status, access: applied.has_access ?? null });
  return {
    state: "paid",
    plan,
    amount: invoice?.amount_paid ?? session.amount_total ?? PLANS[plan].amount,
    currency: invoice?.currency ?? session.currency ?? PLANS[plan].currency,
    renews_at: periodEnd && !sub.cancel_at_period_end ? new Date(periodEnd * 1000).toISOString() : null,
    receipt_url: invoice?.hosted_invoice_url ?? null,
    invoice_number: invoice?.number ?? null,
    has_access: applied.has_access ?? (sub.status === "active" || sub.status === "trialing"),
  };
}

// ── reconciliation ──────────────────────────────────────────────────────────────────────────────

export interface ReconcileReport {
  retried: number;
  retried_ok: number;
  replayed: number;
  subscriptions: number;
  /** subscriptions Stripe doesn't know with this key (made in the other mode, e.g. the 4 Dec sandbox test) */
  skipped: number;
  errors: number;
}

/** Our webhook endpoint must listen to every event in HANDLED_EVENTS: adds what is missing (never removes, never creates an endpoint). */
export async function ensureWebhookEvents(): Promise<{ endpoints: number; added: string[] }> {
  const s = stripe();
  const out = { endpoints: 0, added: [] as string[] };
  for (const ep of (await s.webhookEndpoints.list({ limit: 100 })).data) {
    if (ep.status !== "enabled" || !/^https:\/\/(www\.)?parle7\.com\/api\/billing\/webhook\/?$/.test(ep.url)) continue;
    out.endpoints++;
    if (ep.enabled_events.includes("*")) continue;
    const missing = HANDLED_EVENTS.filter((e) => !ep.enabled_events.includes(e));
    if (!missing.length) continue;
    await s.webhookEndpoints.update(ep.id, { enabled_events: [...ep.enabled_events, ...missing] as Stripe.WebhookEndpointUpdateParams.EnabledEvent[] });
    out.added.push(...missing);
  }
  if (out.added.length) blog("info", "webhook_events_added", { events: out.added.join(",") });
  return out;
}

/**
 * Repairs local state from Stripe. Safe to run any number of times: it only reads Stripe and re-applies snapshots
 * through the same idempotent functions. It never creates a charge.
 */
export async function reconcile(opts: { lookbackHours?: number } = {}): Promise<ReconcileReport> {
  const s = stripe();
  const rep: ReconcileReport = { retried: 0, retried_ok: 0, replayed: 0, subscriptions: 0, skipped: 0, errors: 0 };
  const targets = await billingRpc<{ events: string[]; subscriptions: string[] }>("billing_reconcile_targets", {});

  for (const id of targets.events) {
    rep.retried++;
    try {
      const ev = await s.events.retrieve(id);
      if ((await processEvent(ev)) === "processed") rep.retried_ok++;
    } catch (e) {
      rep.errors++;
      blog("error", "reconcile_event_error", { event: id, error: errText(e) });
    }
  }

  // events Stripe sent while we were down (or that never reached us): Stripe keeps 30 days
  const since = Math.floor(Date.now() / 1000) - (opts.lookbackHours ?? 72) * 3600;
  // Stripe takes at most 20 types in one request; order doesn't matter, processEvent reads each object's current state
  for (let i = 0; i < HANDLED_EVENTS.length; i += 20) {
    for await (const ev of s.events.list({ created: { gte: since }, types: HANDLED_EVENTS.slice(i, i + 20), limit: 100 })) {
      const r = await processEvent(ev).catch((e) => {
        blog("error", "reconcile_replay_error", { event: ev.id, error: errText(e) });
        return "failed" as const;
      });
      if (r === "processed") rep.replayed++;
      if (r === "failed") rep.errors++;
    }
  }

  for (const id of targets.subscriptions) {
    try {
      await syncSubscription(id);
      rep.subscriptions++;
    } catch (e) {
      // made with the other Stripe mode (sandbox vs live): this key can't read it; its access still ends at its own end date
      if ((e as { code?: string } | null)?.code === "resource_missing") {
        rep.skipped++;
        blog("warn", "reconcile_subscription_not_in_this_mode", { subscription: id });
        continue;
      }
      rep.errors++;
      blog("error", "reconcile_subscription_error", { subscription: id, error: errText(e) });
    }
  }
  blog(rep.errors ? "warn" : "info", "reconcile_done", { ...rep });
  return rep;
}
