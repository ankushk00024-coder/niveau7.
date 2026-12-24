import { describe, expect, it } from "vitest";
import Stripe from "stripe";
import { DEFAULT_PLAN, formatPrice, isPlanId, planForTier, planRank, PLANS } from "./catalog";
import { dailyUse, featureForPath, featureForSetSkill, FREE_FEATURES, FREE_TRY_MINUTES, isFree, isProOnly, PRO_FEATURES } from "./features";
import { checkoutSnapshot, HANDLED_EVENTS, invoicePaymentRefs, invoicePaymentStatus, invoiceSnapshot, invoiceSubscriptionId, isHandled, refundSnapshot, subscriptionSnapshot } from "./normalize";
import { redact } from "./server/log";

const sub = (over: Partial<Stripe.Subscription> = {}) =>
  ({
    id: "sub_1",
    object: "subscription",
    customer: "cus_1",
    status: "active",
    currency: "cad",
    livemode: false,
    metadata: { user_id: "u-1", plan_id: "premium_monthly" },
    cancel_at_period_end: false,
    cancel_at: null,
    canceled_at: null,
    ended_at: null,
    trial_start: null,
    trial_end: null,
    pause_collection: null,
    latest_invoice: "in_1",
    items: {
      object: "list",
      data: [{ id: "si_1", current_period_start: 1_800_000_000, current_period_end: 1_802_592_000, price: { id: "price_1", lookup_key: "parle7_premium_monthly_cad", recurring: { interval: "month" } } }],
    },
    ...over,
  }) as unknown as Stripe.Subscription;

const inv = (over: Partial<Stripe.Invoice> = {}) =>
  ({
    id: "in_1",
    object: "invoice",
    customer: "cus_1",
    status: "paid",
    currency: "cad",
    livemode: false,
    number: "P7-0001",
    billing_reason: "subscription_create",
    subtotal: 2900,
    total: 3277,
    total_taxes: [{ amount: 377 }],
    amount_due: 3277,
    amount_paid: 3277,
    amount_remaining: 0,
    attempt_count: 1,
    hosted_invoice_url: "https://invoice.stripe.com/i/x",
    invoice_pdf: "https://pay.stripe.com/invoice/x/pdf",
    period_start: 1_800_000_000,
    period_end: 1_800_000_000,
    due_date: null,
    created: 1_800_000_000,
    status_transitions: { paid_at: 1_800_000_100 },
    metadata: {},
    parent: { type: "subscription_details", subscription_details: { subscription: "sub_1", metadata: { user_id: "u-1", plan_id: "premium_monthly" } } },
    payments: { object: "list", data: [{ status: "paid", payment: { type: "payment_intent", payment_intent: "pi_1" } }] },
    ...over,
  }) as unknown as Stripe.Invoice;

describe("catalogue", () => {
  it("has one $29 CAD monthly plan in cents", () => {
    const p = PLANS[DEFAULT_PLAN];
    expect(p.amount).toBe(2900);
    expect(Number.isInteger(p.amount)).toBe(true);
    expect(p.currency).toBe("cad");
    expect(p.interval).toBe("month");
  });
  it("accepts only known plan ids (no arbitrary prices from the browser)", () => {
    expect(isPlanId("premium_monthly")).toBe(true);
    expect(isPlanId("price_123")).toBe(false);
    expect(isPlanId("__proto__")).toBe(false);
    expect(isPlanId(2900)).toBe(false);
  });
  it("formats prices for both languages", () => {
    expect(formatPrice(2900, "cad", "en")).toBe("$29");
    expect(formatPrice(2900, "cad", "fr").replace(/\s/g, " ")).toBe("29 $");
    expect(formatPrice(2950, "cad", "en")).toBe("$29.50");
  });
});

describe("free vs Premium", () => {
  it("keeps writing, listening, the score tools and vocabulary free", () => {
    expect([...FREE_FEATURES].sort()).toEqual(["listening", "tools", "vocab", "writing"]);
    expect(featureForPath("/app/vocab/food")).toBe("vocab");
    expect(featureForPath("/app/write")).toBe("writing");
    expect(featureForPath("/app/attempts/abc")).toBe("writing");
    expect(featureForPath("/app/listen")).toBe("listening");
    expect(featureForPath("/app/tools/crs")).toBe("tools");
    expect(featureForPath("/app/tools/score-translator")).toBe("tools");
  });
  it("squad page gates itself (free learners see a labelled example + invite links still work)", () => {
    expect(featureForPath("/app/squad")).toBeNull();
    expect(isFree("squad")).toBe(false);
  });
  it("puts every other feature behind Premium", () => {
    for (const [path, f] of [
      ["/app/speak/exam", "speaking"],
      ["/app/speak/TCF_EO_T1", "speaking"],
      ["/app/speak/guided/introduction", "pronunciation"],
      ["/app/speak/session/1", "speaking"],
      ["/app/read", "reading"],
      ["/app/mock/1", "mock"],
      ["/app/diagnostic", "diagnostic"],
      ["/app/diagnostic/writing", "diagnostic"],
      ["/app/streak", "streak"],
      ["/app/shadow", "pronunciation"],
      ["/app/tools/booking", "strategy"],
    ] as const) {
      expect(featureForPath(path)).toBe(f);
      expect(isFree(f)).toBe(false);
    }
  });
  it("leaves the shell open (home, plan, practice list, profile, billing)", () => {
    for (const p of ["/app", "/app/plan", "/app/train", "/app/me", "/app/billing", "/app/notifications", "/app/speak", "/app/speak/guided"]) expect(featureForPath(p)).toBeNull();
  });
  it("does not match look-alike prefixes", () => {
    expect(featureForPath("/app/writer")).toBeNull();
    expect(featureForPath("/app/readme")).toBeNull();
  });
  it("gates practice sets by skill and context", () => {
    expect(featureForSetSkill("listening")).toBe("listening");
    expect(featureForSetSkill("reading")).toBe("reading");
    expect(featureForSetSkill("listening", "diagnostic")).toBe("diagnostic");
    expect(featureForSetSkill("listening", "mock")).toBe("mock");
  });
});

describe("subscription snapshot (API 2026-11-18.endive)", () => {
  it("reads the period from the subscription items and the user from metadata", () => {
    const s = subscriptionSnapshot(sub(), 123);
    expect(s).toMatchObject({ id: "sub_1", customer: "cus_1", user_id: "u-1", plan_id: "premium_monthly", status: "active", price_id: "price_1", interval: "month" });
    expect(s.current_period_start).toBe(1_800_000_000);
    expect(s.current_period_end).toBe(1_802_592_000);
    expect(s.synced_at).toBe(123);
    expect(s.latest_invoice).toBe("in_1");
  });
  it("maps the plan from the price lookup key when metadata is missing", () => {
    expect(subscriptionSnapshot(sub({ metadata: {} }), 1).plan_id).toBe("premium_monthly");
  });
  it("flags scheduled cancellation and paused collection", () => {
    const s = subscriptionSnapshot(sub({ cancel_at_period_end: true, pause_collection: { behavior: "void", resumes_at: null } as Stripe.Subscription.PauseCollection }), 1);
    expect(s.cancel_at_period_end).toBe(true);
    expect(s.collection_paused).toBe(true);
  });
  it("treats a portal cancellation scheduled with cancel_at (newer API) as not renewing", () => {
    const s = subscriptionSnapshot(sub({ cancel_at_period_end: false, cancel_at: 1_802_592_000 }), 1);
    expect(s.cancel_at_period_end).toBe(true);
    expect(s.cancel_at).toBe(1_802_592_000);
    expect(subscriptionSnapshot(sub({ cancel_at_period_end: false, cancel_at: null }), 1).cancel_at_period_end).toBe(false);
  });
  it("accepts an expanded customer object", () => {
    expect(subscriptionSnapshot(sub({ customer: { id: "cus_9" } as Stripe.Customer }), 1).customer).toBe("cus_9");
  });
});

describe("invoice snapshot + payment status", () => {
  it("records amounts in cents with tax summed from total_taxes", () => {
    const i = inv();
    const s = invoiceSnapshot(i, invoicePaymentStatus("invoice.paid", i), invoicePaymentRefs(i));
    expect(s).toMatchObject({ id: "in_1", subscription: "sub_1", user_id: "u-1", subtotal: 2900, tax: 377, total: 3277, payment_status: "succeeded", payment_intent: "pi_1", paid_at: 1_800_000_100 });
    expect(Number.isInteger(s.total)).toBe(true);
  });
  it("finds the subscription through invoice.parent", () => {
    expect(invoiceSubscriptionId(inv())).toBe("sub_1");
    expect(invoiceSubscriptionId(inv({ parent: null }))).toBeNull();
  });
  it("derives payment status from the invoice first, the event second", () => {
    expect(invoicePaymentStatus("invoice.payment_failed", { status: "paid", amount_remaining: 0 })).toBe("succeeded"); // late failure event after a successful retry
    expect(invoicePaymentStatus("invoice.payment_failed", { status: "open", amount_remaining: 2900 })).toBe("failed");
    expect(invoicePaymentStatus("invoice.payment_action_required", { status: "open", amount_remaining: 2900 })).toBe("requires_action");
    expect(invoicePaymentStatus("invoice.voided", { status: "void", amount_remaining: 0 })).toBe("canceled");
    expect(invoicePaymentStatus("invoice.marked_uncollectible", { status: "uncollectible", amount_remaining: 2900 })).toBe("failed");
    expect(invoicePaymentStatus("invoice.finalization_failed", { status: "draft", amount_remaining: 2900 })).toBeNull();
  });
  it("keeps a short decline reason, never more", () => {
    const i = inv({ status: "open" });
    const s = invoiceSnapshot(i, "failed", invoicePaymentRefs(i), { code: "card_declined", message: "x".repeat(900) });
    expect(s.failure_code).toBe("card_declined");
    expect(s.failure_reason!.length).toBe(300);
  });
  it("prefers the paid payment when an invoice had several attempts", () => {
    const i = inv({ payments: { object: "list", data: [{ status: "failed", payment: { payment_intent: "pi_a" } }, { status: "paid", payment: { payment_intent: "pi_b" } }] } as unknown as Stripe.Invoice["payments"] });
    expect(invoicePaymentRefs(i).payment_intent).toBe("pi_b");
  });
});

describe("checkout + refund snapshots", () => {
  it("carries the user, attempt and plan from the session", () => {
    const s = checkoutSnapshot({ id: "cs_1", mode: "subscription", status: "complete", payment_status: "paid", customer: "cus_1", client_reference_id: "u-1", metadata: { attempt_id: "a-1", plan_id: "premium_monthly" }, subscription: "sub_1", invoice: "in_1", payment_intent: null, amount_total: 2900, currency: "cad", livemode: false } as unknown as Stripe.Checkout.Session);
    expect(s).toMatchObject({ user_id: "u-1", attempt_id: "a-1", plan_id: "premium_monthly", subscription: "sub_1", amount_total: 2900 });
  });
  it("passes the charge's total refunded so partial vs full is decided in one place", () => {
    const r = refundSnapshot({ id: "re_1", charge: "ch_1", payment_intent: "pi_1", amount: 1000, currency: "cad", status: "succeeded", reason: null } as unknown as Stripe.Refund, 1000);
    expect(r).toMatchObject({ id: "re_1", charge: "ch_1", amount: 1000, charge_amount_refunded: 1000 });
  });
});

describe("webhook events", () => {
  it("subscribes only to the events the integration handles", () => {
    expect(new Set(HANDLED_EVENTS).size).toBe(HANDLED_EVENTS.length);
    expect(isHandled("invoice.paid")).toBe(true);
    expect(isHandled("customer.subscription.deleted")).toBe(true);
    expect(isHandled("payment_intent.succeeded")).toBe(false); // covered by invoice / checkout events, never processed twice
    expect(isHandled("customer.created")).toBe(false);
  });

  const stripe = new Stripe("sk_test_unit", { apiVersion: "2026-11-18.endive", httpClient: Stripe.createFetchHttpClient() });
  const crypto = Stripe.createSubtleCryptoProvider();
  const secret = "whsec_unit_test_secret";
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "invoice.paid", livemode: false, created: 1, data: { object: { id: "in_1" } } });

  it("accepts a correctly signed event (SubtleCrypto, Workers-compatible)", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    const ev = await stripe.webhooks.constructEventAsync(payload, header, secret, undefined, crypto);
    expect(ev.id).toBe("evt_1");
  });
  it("rejects a forged signature", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_attacker" });
    await expect(stripe.webhooks.constructEventAsync(payload, header, secret, undefined, crypto)).rejects.toThrow();
  });
  it("rejects a body changed after signing (e.g. amount edited)", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
    await expect(stripe.webhooks.constructEventAsync(payload.replace("in_1", "in_2"), header, secret, undefined, crypto)).rejects.toThrow();
  });
  it("rejects a replay older than the tolerance", async () => {
    const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, timestamp: Math.floor(Date.now() / 1000) - 3600 });
    await expect(stripe.webhooks.constructEventAsync(payload, header, secret, 300, crypto)).rejects.toThrow();
  });
});

describe("logs", () => {
  it("redacts keys, webhook secrets and emails", () => {
    expect(redact("key sk_test_abc123 and whsec_xyz9 and rk_live_Q1 and sb_secret_Ab_9 for jo@example.com")).toBe("key [redacted] and [redacted] and [redacted] and [redacted] for [redacted]");
    expect(redact("event evt_1 for sub_1 / cus_1")).toBe("event evt_1 for sub_1 / cus_1"); // ids stay readable
  });
});

describe("two plans (Premium $29, Pro $59)", () => {
  it("catalogue: Premium 29 CAD, Pro 59 CAD a month, ranked", () => {
    expect(PLANS.premium_monthly.amount).toBe(2900);
    expect(PLANS.pro_monthly.amount).toBe(5900);
    expect(PLANS.pro_monthly.currency).toBe("cad");
    expect(PLANS.pro_monthly.lookupKey).not.toBe(PLANS.premium_monthly.lookupKey);
    expect(isPlanId("pro_monthly")).toBe(true);
    expect(planRank("pro_monthly")).toBe(2);
    expect(planRank("pro_complimentary")).toBe(2);
    expect(planRank("premium_monthly")).toBe(1);
    expect(planRank("free")).toBe(0);
    expect(planForTier("pro")).toBe("pro_monthly");
  });
  it("full mock tests and PDF packs are Pro only", () => {
    expect([...PRO_FEATURES].sort()).toEqual(["mock", "pdfs"]);
    expect(isProOnly("speaking")).toBe(false);
    expect(featureForPath("/app/pdfs")).toBe("pdfs");
    expect(featureForPath("/app/mock/abc")).toBe("mock");
  });
  it("the plan follows the subscription's price, not stale metadata (after a switch to Pro)", () => {
    const sub = { id: "sub_1", customer: "cus_1", status: "active", metadata: { plan_id: "premium_monthly", user_id: "u" }, currency: "cad",
      items: { data: [{ current_period_start: 1, current_period_end: 2, price: { id: "price_x", lookup_key: "parle7_pro_monthly_cad", recurring: { interval: "month" } } }] },
      cancel_at_period_end: false, livemode: false } as unknown as Stripe.Subscription;
    expect(subscriptionSnapshot(sub, 0).plan_id).toBe("pro_monthly");
  });
});

describe("five free minutes a day", () => {
  const day0 = "2026-12-04T05:00:00.000Z"; // local midnight (Toronto)
  const at = (iso: string) => new Date(iso).getTime();
  it("not opened today → none; opened → minutes left; after 5 minutes → used until tomorrow", () => {
    expect(dailyUse(undefined, day0, at("2026-12-04T15:00:00Z")).state).toBe("none");
    expect(dailyUse("2026-12-03T20:00:00Z", day0, at("2026-12-04T15:00:00Z")).state).toBe("none"); // yesterday's use
    expect(FREE_TRY_MINUTES).toBe(5);
    const open = dailyUse("2026-12-04T15:00:00Z", day0, at("2026-12-04T15:02:00Z"));
    expect(open).toEqual({ state: "open", minutesLeft: 3 });
    expect(dailyUse("2026-12-04T15:00:00Z", day0, at("2026-12-04T15:05:01Z")).state).toBe("used");
  });
});

