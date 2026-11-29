/**
 * The trusted product catalogue. The browser only ever sends a plan id; the server maps it to the Stripe Price and
 * checks the price's amount and currency against this table before any checkout is created.
 * Amounts are integer minor units (cents). Never floats.
 */
export type PlanId = "premium_monthly";

export interface Plan {
  id: PlanId;
  tier: "premium";
  amount: number; // cents
  currency: "cad";
  interval: "month";
  /** Stripe Price lookup key; the Price itself is created once in Stripe (see docs/billing.md). */
  lookupKey: string;
  /** Env var holding the Stripe Price id (not a secret). Falls back to the lookup key. */
  priceEnv: string;
  name: { en: string; fr: string };
}

export const PLANS: Record<PlanId, Plan> = {
  premium_monthly: {
    id: "premium_monthly",
    tier: "premium",
    amount: 2900,
    currency: "cad",
    interval: "month",
    lookupKey: "parle7_premium_monthly_cad",
    priceEnv: "STRIPE_PRICE_PREMIUM_MONTHLY",
    name: { en: "Parlé 7 Premium", fr: "Parlé 7 Premium" },
  },
};

export const DEFAULT_PLAN: PlanId = "premium_monthly";

export function isPlanId(x: unknown): x is PlanId {
  return typeof x === "string" && Object.prototype.hasOwnProperty.call(PLANS, x);
}

/** "$29" / "29 $" — display only. */
export function formatPrice(cents: number, currency: string, locale: "en" | "fr") {
  const v = cents / 100;
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
  }).format(v);
}
