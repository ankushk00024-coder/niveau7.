import { beforeEach, describe, expect, it, vi } from "vitest";

import { PLANS } from "@/lib/billing/catalog";

const h = vi.hoisted(() => ({
  offer: null as unknown,
  promo: null as string | null,
  week: null as unknown,
  begin: {} as Record<string, unknown>,
  coupon: null as Record<string, unknown> | null,
  rpc: vi.fn(),
  create: vi.fn(),
  coupons: vi.fn(),
  expire: vi.fn(async () => ({})),
  sub: {} as Record<string, unknown>,
  update: vi.fn(async () => ({})),
  session: null as Record<string, unknown> | null,
}));
class DbError extends Error {
  code = "PGRST202";
}
vi.mock("@/lib/billing/server/db", () => ({ billingRpc: h.rpc, serviceRpc: h.rpc, DbError }));
vi.mock("@/lib/billing/server/log", () => ({ blog: () => {}, errText: String }));
vi.mock("@/lib/billing/server/stripe", () => ({
  livemode: () => true,
  modeEnv: () => "",
  stripe: () => ({
    prices: {
      list: async (q: { lookup_keys?: string[] }) => {
        const p = Object.values(PLANS).find((x) => x.lookupKey === q.lookup_keys?.[0]) ?? PLANS.premium_monthly;
        return { data: [{ id: `price_${p.id}`, active: true, unit_amount: p.amount, currency: "cad", recurring: { interval: p.interval, interval_count: p.intervalCount }, product: "prod_premium", lookup_key: p.lookupKey }] };
      },
    },
    subscriptions: { retrieve: async () => h.sub, update: h.update },
    coupons: { retrieve: async () => { if (!h.coupon) throw Object.assign(new Error("none"), { code: "resource_missing" }); return h.coupon; }, create: h.coupons },
    checkout: { sessions: { create: h.create, expire: h.expire, retrieve: async () => h.session } },
  }),
}));
const { changePlan, createCheckout, giveTwoFreeMonths } = await import("@/lib/billing/server/service");
const { recordOffer } = await import("./server");
const good = { valid: true, amount_off: 1800, currency: "cad", duration_in_months: 3 };
const buy = (planId: "premium_monthly" | "pro_monthly" | "premium_12m" = "premium_monthly") => createCheckout({ userId: "u", email: "a@b.c", planId, origin: "https://x", locale: "en" });
const sent = () => h.create.mock.calls[0][0];

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, { offer: { price: 1100, full: 2900, months: 3 }, promo: null, week: null, coupon: null, session: null, begin: { already_active: false, attempt_id: "a1", status: "creating", claimed: true, claimed_at: 1e9 } });
  h.coupons.mockResolvedValue(good);
  h.create.mockResolvedValue({ id: "cs_1", url: "https://pay", expires_at: 1e9 });
  h.rpc.mockImplementation(async (fn: string) => {
    if (fn === "billing_checkout_begin") return h.begin;
    if (fn === "loyalty_checkout") { if (h.offer instanceof Error) throw h.offer; return h.offer; }
    if (fn === "referral_checkout_promo") return h.promo;
    if (fn === "new_year_public") return h.week;
    if (fn === "billing_customer_get") return "cus_1";
    if (fn === "billing_checkout_failed") h.begin = { already_active: false, attempt_id: "a2", status: "creating", claimed: true, claimed_at: 1e9 };
    return true;
  });
});

describe("thank-you price at checkout", () => {
  it("takes $18 off monthly Premium for 3 months, with no code box", async () => {
    await buy();
    expect(h.coupons).toHaveBeenCalledWith(expect.objectContaining({ amount_off: 1800, currency: "cad", duration: "repeating", duration_in_months: 3, applies_to: { products: ["prod_premium"] } }));
    expect(sent()).toMatchObject({ discounts: [{ coupon: "parle7_thanks_1800_3m" }], metadata: { offer: "thank_you" } });
    expect(sent().allow_promotion_codes).toBeUndefined();
    expect(sent().custom_text.submit.message).toContain("$11 a month for 3 months, then $29");
  });
  it("the New Year price: its own coupon and mark, and recorded after payment", async () => {
    h.offer = { price: 1500, full: 2900, months: 3, kind: "new_year" };
    h.coupons.mockResolvedValue({ ...good, amount_off: 1400 });
    h.promo = "promo_1";
    await buy();
    expect(sent()).toMatchObject({ discounts: [{ coupon: "parle7_newyear_1400_3m" }], metadata: { offer: "new_year" } });
    expect(sent().custom_text.submit.message).toContain("$15 a month for 3 months, then $29");
    await recordOffer({ id: "cs", metadata: { offer: "new_year" }, payment_status: "paid", client_reference_id: "u", subscription: "sub_1" } as never);
    expect(h.rpc).toHaveBeenCalledWith("loyalty_paid", { p_user: "u", p_subscription: "sub_1" });
  });
  it("never adds up with a creator's code", async () => {
    h.promo = "promo_1";
    await buy();
    expect(sent().discounts).toEqual([{ coupon: "parle7_thanks_1800_3m" }]);
    h.create.mockClear();
    h.offer = null;
    await buy();
    expect(sent().discounts).toEqual([{ promotion_code: "promo_1" }]);
  });
  it("no creator code and no code box on a plan that already costs less ($99 a year); monthly Pro keeps it", async () => {
    h.offer = null;
    h.promo = "promo_1";
    await buy("premium_12m");
    expect(sent().discounts).toBeUndefined();
    expect(sent().allow_promotion_codes).toBeUndefined();
    h.create.mockClear();
    await buy("pro_monthly");
    expect(sent().discounts).toEqual([{ promotion_code: "promo_1" }]);
  });
  it("no code box on any plan during the New Year week", async () => {
    h.offer = null;
    h.week = { price: 1500 };
    await buy("pro_monthly");
    expect(sent().allow_promotion_codes).toBeUndefined();
    expect(sent().discounts).toBeUndefined();
  });
  it("everyone else pays the normal price, also on a database without the offer", async () => {
    h.offer = new DbError();
    await buy();
    expect(sent().discounts).toBeUndefined();
    expect(sent()).toMatchObject({ allow_promotion_codes: true });
    expect(sent().metadata.offer).toBeUndefined();
  });
  it("stops instead of charging the full price when the coupon is wrong", async () => {
    h.coupon = { ...good, amount_off: 100 };
    await expect(buy()).rejects.toThrow("offer_coupon_mismatch");
    expect(h.create).not.toHaveBeenCalled();
  });
  it("replaces a payment page opened at the full price, and keeps one opened at theirs", async () => {
    h.begin = { already_active: false, attempt_id: "a1", status: "open", session_id: "cs_old" };
    h.session = { id: "cs_old", status: "open", url: "https://old", metadata: {} };
    expect(await buy()).toEqual({ url: "https://pay" });
    expect(h.expire).toHaveBeenCalledWith("cs_old");
    h.create.mockClear();
    h.begin = { already_active: false, attempt_id: "a1", status: "open", session_id: "cs_old" };
    h.session = { id: "cs_old", status: "open", url: "https://old", metadata: { offer: "thank_you" } };
    expect(await buy()).toEqual({ url: "https://old" });
    expect(h.create).not.toHaveBeenCalled();
  });
  it("counts as used only when paid with it", async () => {
    const s = { id: "cs", client_reference_id: "u", subscription: "sub_1", payment_status: "paid", metadata: { offer: "thank_you" } };
    await recordOffer({ ...s, payment_status: "unpaid" } as never);
    await recordOffer({ ...s, metadata: {} } as never);
    expect(h.rpc).not.toHaveBeenCalled();
    await recordOffer(s as never);
    expect(h.rpc).toHaveBeenCalledWith("loyalty_paid", { p_user: "u", p_subscription: "sub_1" });
  });
});

describe("longer terms", () => {
  it("the payment page says it is one payment for the whole time, and when it renews", async () => {
    h.offer = null;
    await buy("premium_12m");
    expect(sent().line_items).toEqual([{ price: "price_premium_12m", quantity: 1 }]);
    expect(sent().custom_text.submit.message).toMatch(/One payment for 1 year, renewed automatically every year/);
    h.create.mockClear();
    await buy();
    expect(sent().custom_text.submit.message).toMatch(/Monthly subscription/);
  });
  const sub = (discounts: unknown[]) => ({ id: "sub_1", customer: "cus_1", status: "active", metadata: {}, discounts, items: { data: [{ id: "si_1", current_period_start: 1, price: { id: "price_premium_monthly", lookup_key: "parle7_premium_monthly_cad" } }] } });
  const move = () => changePlan({ userId: "u", subscriptionId: "sub_1", planId: "premium_12m" });
  const sentUpdate = () => (h.update.mock.calls as unknown[][])[0][1] as Record<string, unknown>;
  it("moving from a $11 month to a year charges the year's own price without a creator's discount", async () => {
    h.sub = sub([{ id: "di_11", source: { coupon: "parle7_thanks_1800_3m" } }, { id: "di_c", source: { coupon: { id: "creator" } } }]);
    await move().catch(() => {});
    expect(sentUpdate()).toMatchObject({ items: [{ id: "si_1", price: "price_premium_12m" }], proration_behavior: "always_invoice", discounts: "" });
    h.update.mockClear();
    h.sub = sub([{ id: "di_11", source: { coupon: "parle7_newyear_1400_3m" } }]);
    await move().catch(() => {});
    expect(sentUpdate().discounts).toBe(""); // Stripe's way to clear them
    h.update.mockClear();
    h.sub = sub([]);
    await move().catch(() => {});
    expect("discounts" in sentUpdate()).toBe(false);
  });
  it("two free months can never turn into a free year", async () => {
    h.sub = sub([{ id: "di_s", source: { coupon: "parle7_sorry_2_months" } }]);
    await expect(move()).rejects.toThrow("free_months_running");
    expect(h.update).not.toHaveBeenCalled();
  });
});

describe("two free months after a low rating", () => {
  const sub = { id: "sub_1", customer: "cus_1", status: "active", cancel_at_period_end: false, discounts: [{ id: "di_old", source: { coupon: "creator" } }], items: { data: [{ current_period_end: Date.UTC(2027, 0, 20) / 1000, price: { recurring: { interval: "month", interval_count: 1 } } }] } };
  beforeEach(() => {
    h.sub = sub;
    h.coupon = null;
    h.coupons.mockResolvedValue({ valid: true, percent_off: 100, duration_in_months: 2 });
  });
  it("makes the next two monthly payments $0, keeps their other discount and charges nothing now", async () => {
    expect(await giveTwoFreeMonths("u", "sub_1")).toEqual({ until: "2027-03-20T00:00:00.000Z" });
    expect(h.update).toHaveBeenCalledWith("sub_1", { discounts: [{ discount: "di_old" }, { coupon: "parle7_sorry_2_months" }], proration_behavior: "none" }, { idempotencyKey: "parle7:sorry:sub_1" });
  });
  it("doesn't add it twice, and never touches someone else's, a yearly or an ending plan", async () => {
    h.sub = { ...sub, discounts: [{ id: "di", source: { coupon: "parle7_sorry_2_months" } }] };
    await giveTwoFreeMonths("u", "sub_1");
    for (const bad of [{ customer: "cus_x" }, { cancel_at_period_end: true }, { items: { data: [{ current_period_end: 1, price: { recurring: { interval: "year", interval_count: 1 } } }] } }]) {
      h.sub = { ...sub, ...bad };
      await expect(giveTwoFreeMonths("u", "sub_1")).rejects.toThrow();
    }
    expect(h.update).not.toHaveBeenCalled();
  });
});
