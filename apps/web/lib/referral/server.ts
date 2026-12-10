/**
 * Creator codes in Stripe (server only). Each code = one Coupon (the discount + how long it lasts + which plans) and one
 * Promotion Code (the text people type, its end date and use limit, "first payment only"). Stripe enforces all of it;
 * our database mirrors it for the admin panel and to apply the code automatically for people who came through a link.
 * Coupons can't be edited in Stripe, so a different discount = end the code and create a new one.
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { priceFor, productFor } from "@/lib/billing/server/service";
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

type AuditRow = {
  id: string; code: string; creator: string; discount_type: DiscountType; percent_off: number | null; amount_off_cents: number | null;
  currency: string; applies_to: AppliesTo; duration: Duration; duration_months: number | null; livemode: boolean; promotion_code: string; should_work: boolean;
};

/**
 * Live proof that every creator code gives exactly what the admin panel says: reads the promotion code + coupon from Stripe and
 * compares them with our database, then opens a real Checkout page per plan with that code applied, reads the price Stripe would
 * charge, and cancels (expires) it at once. Nobody is charged. Never throws.
 */
export async function auditCodes() {
  const s = stripe();
  const live = livemode();
  const rows = (await serviceRpc<AuditRow[]>("referral_codes_audit", {})) ?? [];
  const report: Record<string, unknown>[] = [];
  for (const c of rows) {
    if (c.livemode !== live) continue;
    const problems: string[] = [];
    const checkouts: Record<string, unknown>[] = [];
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const promo: any = await s.promotionCodes.retrieve(c.promotion_code);
      const couponId = typeof promo.promotion?.coupon === "string" ? promo.promotion.coupon : promo.promotion?.coupon?.id ?? promo.coupon?.id;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const coupon: any = await s.coupons.retrieve(couponId, { expand: ["applies_to"] });
      if (promo.code !== c.code) problems.push(`code is ${promo.code} in Stripe`);
      if (promo.active !== c.should_work) problems.push(`Stripe active=${promo.active}, expected ${c.should_work}`);
      if (c.discount_type === "percent" ? Number(coupon.percent_off) !== Number(c.percent_off) : coupon.amount_off !== c.amount_off_cents)
        problems.push(`discount differs (Stripe ${coupon.percent_off ?? ""}% / ${coupon.amount_off ?? ""} cents)`);
      if (coupon.duration !== c.duration) problems.push(`duration ${coupon.duration} in Stripe`);
      const plans = c.applies_to === "both" ? (["premium_monthly", "pro_monthly"] as const) : ([`${c.applies_to}_monthly`] as const);
      const other = c.applies_to === "premium" ? "pro_monthly" : c.applies_to === "pro" ? "premium_monthly" : null;
      if (promo.active) {
        for (const plan of [...plans, ...(other ? [other] : [])]) {
          const price = await priceFor(plan as "premium_monthly");
          try {
            const sess = await s.checkout.sessions.create({
              mode: "subscription",
              line_items: [{ price, quantity: 1 }],
              discounts: [{ promotion_code: c.promotion_code }],
              success_url: "https://www.parle7.com/app",
              cancel_url: "https://www.parle7.com/app",
              metadata: { parle7_audit: "1" },
            });
            const sub = sess.amount_subtotal ?? 0;
            const total = sess.amount_total ?? 0;
            const off = sess.total_details?.amount_discount ?? sub - total;
            const expected = plan === other ? 0 : c.discount_type === "percent" ? Math.round((sub * Number(c.percent_off)) / 100) : Math.min(sub, c.amount_off_cents ?? 0);
            if (off !== expected) problems.push(`${plan}: Stripe takes ${off} cents off, expected ${expected}`);
            checkouts.push({ plan, price_cents: sub, discount_cents: off, pays_cents: total, ok: off === expected });
            await s.checkout.sessions.expire(sess.id).catch(() => {});
          } catch (e) {
            const msg = errText(e).slice(0, 160);
            // a code limited to the other plan can't be applied to it at all: that's the correct result
            if (plan === other) checkouts.push({ plan, refused_by_stripe: true, ok: true });
            else {
              problems.push(`${plan}: ${msg}`);
              checkouts.push({ plan, error: msg, ok: false });
            }
          }
        }
      }
    } catch (e) {
      problems.push(errText(e).slice(0, 200));
    }
    report.push({ creator: c.creator, code: c.code, should_work: c.should_work, ok: problems.length === 0, problems, checkouts });
  }
  return { live, codes: report.length, ok: report.every((r) => r.ok), report };
}
