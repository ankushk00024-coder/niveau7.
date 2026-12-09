/**
 * Creator codes in Stripe (server only). Each code = one Coupon (the discount + how long it lasts + which plans) and one
 * Promotion Code (the text people type, its end date and use limit, "first payment only"). Stripe enforces all of it;
 * our database mirrors it for the admin panel and to apply the code automatically for people who came through a link.
 * Coupons can't be edited in Stripe, so a different discount = end the code and create a new one.
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { productFor } from "@/lib/billing/server/service";
import { livemode, stripe } from "@/lib/billing/server/stripe";
import { couponName, type AppliesTo, type DiscountType, type Duration } from "./shared";

if (typeof window !== "undefined") throw new Error("server-only");

export type CodeRow = {
  id: string;
  creator_id: string;
  code: string;
  discount_type: DiscountType;
  percent_off: number | null;
  amount_off_cents: number | null;
  currency: string;
  applies_to: AppliesTo;
  duration: Duration;
  duration_months: number | null;
  starts_at: string;
  expires_at: string | null;
  max_redemptions: number | null;
  first_time_only: boolean;
};

const unix = (iso: string | null) => (iso ? Math.floor(Date.parse(iso) / 1000) : undefined);

/** Creates the coupon + promotion code for a pending code row and switches the row on. Never throws. */
export async function createInStripe(c: CodeRow): Promise<{ ok: true; promotion_code: string } | { ok: false; error: string }> {
  const s = stripe();
  const live = livemode();
  const mode = live ? "live" : "test";
  try {
    const products =
      c.applies_to === "both" ? undefined : [await productFor(c.applies_to, mode)];
    const coupon = await s.coupons.create(
      {
        name: couponName(c.code, c),
        ...(c.discount_type === "percent" ? { percent_off: Number(c.percent_off) } : { amount_off: c.amount_off_cents ?? 0, currency: c.currency || "cad" }),
        duration: c.duration,
        ...(c.duration === "repeating" ? { duration_in_months: c.duration_months ?? 1 } : {}),
        ...(products ? { applies_to: { products } } : {}),
        ...(c.expires_at ? { redeem_by: unix(c.expires_at) } : {}),
        metadata: { parle7_code_id: c.id, creator_id: c.creator_id },
      },
      { idempotencyKey: `parle7:coupon:${c.id}:${mode}` },
    );
    const startsNow = Date.parse(c.starts_at) <= Date.now() + 5_000;
    const promo = await s.promotionCodes.create(
      {
        promotion: { type: "coupon", coupon: coupon.id },
        code: c.code,
        active: startsNow,
        ...(c.expires_at ? { expires_at: unix(c.expires_at) } : {}),
        ...(c.max_redemptions ? { max_redemptions: c.max_redemptions } : {}),
        ...(c.first_time_only ? { restrictions: { first_time_transaction: true } } : {}),
        metadata: { parle7_code_id: c.id, creator_id: c.creator_id },
      },
      { idempotencyKey: `parle7:promo:${c.id}:${mode}` },
    );
    await serviceRpc("referral_code_stripe_set", { p_code: c.id, p_coupon: coupon.id, p_promotion_code: promo.id, p_livemode: live, p_error: null });
    await serviceRpc("referral_code_stripe_active", { p_id: c.id, p_active: promo.active });
    blog("info", "referral_code_created", { code: c.id, coupon: coupon.id, promo: promo.id, live });
    return { ok: true, promotion_code: promo.id };
  } catch (e) {
    const msg = errText(e);
    blog("error", "referral_code_stripe_failed", { code: c.id, error: msg });
    await serviceRpc("referral_code_stripe_set", { p_code: c.id, p_coupon: null, p_promotion_code: null, p_livemode: live, p_error: msg }).catch(() => {});
    return { ok: false, error: /already exists|in use/i.test(msg) ? "code_taken" : "stripe_failed" };
  }
}

/** Turns a promotion code on/off in Stripe and records it. */
export async function setStripeActive(codeId: string, promotionCode: string, active: boolean) {
  await stripe().promotionCodes.update(promotionCode, { active });
  await serviceRpc("referral_code_stripe_active", { p_id: codeId, p_active: active });
}

/** Cron: switch on codes whose start date has come and off any that should no longer work. */
export async function syncCodes(): Promise<{ checked: number; changed: number; failed: number }> {
  const rows = await serviceRpc<{ id: string; promotion_code: string; want: boolean }[]>("referral_codes_out_of_sync", {});
  let changed = 0;
  let failed = 0;
  for (const r of rows ?? []) {
    try {
      const p = await stripe().promotionCodes.retrieve(r.promotion_code);
      const expired = p.expires_at != null && p.expires_at * 1000 <= Date.now();
      if (p.active !== r.want && !(r.want && expired)) await stripe().promotionCodes.update(r.promotion_code, { active: r.want });
      await serviceRpc("referral_code_stripe_active", { p_id: r.id, p_active: r.want && !expired });
      changed++;
    } catch (e) {
      failed++;
      blog("error", "referral_sync_failed", { code: r.id, error: errText(e) });
    }
  }
  return { checked: rows?.length ?? 0, changed, failed };
}

/**
 * Checks that the Stripe key can make creator codes: a 1% coupon and an inactive promotion code that expires within the hour,
 * then the code is switched off and the coupon deleted. Nobody can ever use them. Cron key only.
 */
export async function stripeSelfTest(): Promise<{ ok: boolean; live: boolean; step?: string; error?: string }> {
  const s = stripe();
  const live = livemode();
  let step = "coupon";
  try {
    const coupon = await s.coupons.create({ percent_off: 1, duration: "once", name: "Parle7 self-test (deleted)", redeem_by: Math.floor(Date.now() / 1000) + 3600, metadata: { parle7_selftest: "1" } });
    step = "promotion_code";
    const code = `P7TEST${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const promo = await s.promotionCodes.create({ promotion: { type: "coupon", coupon: coupon.id }, code, active: false, expires_at: Math.floor(Date.now() / 1000) + 3600, max_redemptions: 1, metadata: { parle7_selftest: "1" } });
    step = "update";
    await s.promotionCodes.update(promo.id, { active: false });
    step = "cleanup";
    await s.coupons.del(coupon.id);
    return { ok: true, live };
  } catch (e) {
    return { ok: false, live, step, error: errText(e).slice(0, 200) };
  }
}
