import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  offer: null as unknown,
  promo: null as string | null,
  begin: {} as Record<string, unknown>,
  coupon: null as Record<string, unknown> | null,
  rpc: vi.fn(),
  create: vi.fn(),
  coupons: vi.fn(),
  expire: vi.fn(async () => ({})),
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
    prices: { list: async () => ({ data: [{ id: "price_p", active: true, unit_amount: 2900, currency: "cad", recurring: { interval: "month", interval_count: 1 }, product: "prod_premium", lookup_key: "parle7_premium_monthly_cad" }] }) },
    coupons: { retrieve: async () => { if (!h.coupon) throw Object.assign(new Error("none"), { code: "resource_missing" }); return h.coupon; }, create: h.coupons },
    checkout: { sessions: { create: h.create, expire: h.expire, retrieve: async () => h.session } },
  }),
}));
const { createCheckout } = await import("@/lib/billing/server/service");
const { recordOffer } = await import("./server");
const good = { valid: true, amount_off: 1800, currency: "cad", duration_in_months: 3 };
const buy = (planId: "premium_monthly" | "pro_monthly" = "premium_monthly") => createCheckout({ userId: "u", email: "a@b.c", planId, origin: "https://x", locale: "en" });
const sent = () => h.create.mock.calls[0][0];

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h, { offer: { price: 1100, full: 2900, months: 3 }, promo: null, coupon: null, session: null, begin: { already_active: false, attempt_id: "a1", status: "creating", claimed: true, claimed_at: 1e9 } });
  h.coupons.mockResolvedValue(good);
  h.create.mockResolvedValue({ id: "cs_1", url: "https://pay", expires_at: 1e9 });
  h.rpc.mockImplementation(async (fn: string) => {
    if (fn === "billing_checkout_begin") return h.begin;
    if (fn === "loyalty_checkout") { if (h.offer instanceof Error) throw h.offer; return h.offer; }
    if (fn === "referral_checkout_promo") return h.promo;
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
  it("never adds up with a creator's code", async () => {
    h.promo = "promo_1";
    await buy();
    expect(sent().discounts).toEqual([{ coupon: "parle7_thanks_1800_3m" }]);
    h.create.mockClear();
    h.offer = null;
    await buy();
    expect(sent().discounts).toEqual([{ promotion_code: "promo_1" }]);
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
