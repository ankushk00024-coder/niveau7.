/**
 * The trusted product catalogue. The browser only ever sends a plan id; the server maps it to the Stripe Price and
 * checks the price's amount and currency against this table before any checkout is created.
 * Amounts are integer minor units (cents). Never floats.
 */
export type PlanTier = "premium" | "pro";
/** How many months one payment covers. */
export type Term = 1 | 3 | 6 | 12;
export const TERMS: Term[] = [1, 3, 6, 12];
export type PlanId = "premium_monthly" | "premium_3m" | "premium_6m" | "premium_12m" | "pro_monthly" | "pro_3m" | "pro_6m" | "pro_12m";

/** Monthly price of each plan, in cents. */
export const MONTHLY_PRICE: Record<PlanTier, number> = { premium: 2900, pro: 5900 };

/**
 * Total price of a longer term, in cents, where it is cheaper than paying month by month. A term that isn't here costs monthly price ×
 * months. Changing one later is safe: the new amount gets a new Stripe price (its lookup key includes the amount), and people already
 * subscribed keep the price they signed up at.
 */
export const TERM_PRICE: Record<PlanTier, Partial<Record<Term, number>>> = { premium: { 3: 5900, 12: 9900 }, pro: {} };
/** Terms people can choose. 6 months is no longer sold: it would cost more than the year. Someone already on it keeps it. */
export const SOLD_TERMS: Term[] = [1, 3, 12];

export interface Plan {
  id: PlanId;
  tier: PlanTier;
  months: Term;
  /** total charged per term, in cents */
  amount: number;
  currency: "cad";
  /** Stripe recurring interval: 1 → month, 3/6 → every 3/6 months, 12 → year */
  interval: "month" | "year";
  intervalCount: number;
  /** Stripe Price lookup key (the monthly plans keep their original keys; longer terms include the amount). */
  lookupKey: string;
  /** Lookup keys always start with this, whatever the amount (used to recognise a plan from any of its prices). */
  lookupBase: string;
  /** Env var holding the Stripe Price id (not a secret). Falls back to the lookup key. */
  priceEnv: string;
  name: { en: string; fr: string };
}

const SUFFIX: Record<Term, string> = { 1: "monthly", 3: "3m", 6: "6m", 12: "12m" };

export function planId(tier: PlanTier, months: Term = 1): PlanId {
  return `${tier}_${SUFFIX[months]}` as PlanId;
}

function makePlan(tier: PlanTier, months: Term): Plan {
  const id = planId(tier, months);
  const amount = TERM_PRICE[tier][months] ?? MONTHLY_PRICE[tier] * months;
  const base = `parle7_${id}_cad`;
  return {
    id,
    tier,
    months,
    amount,
    currency: "cad",
    interval: months === 12 ? "year" : "month",
    intervalCount: months === 12 ? 1 : months,
    lookupKey: months === 1 ? base : `${base}_${amount}`,
    lookupBase: base,
    priceEnv: `STRIPE_PRICE_${id.toUpperCase()}`,
    name: tier === "pro" ? { en: "Parlé 7 Pro", fr: "Parlé 7 Pro" } : { en: "Parlé 7 Premium", fr: "Parlé 7 Premium" },
  };
}

export const PLANS: Record<PlanId, Plan> = Object.fromEntries(
  (["premium", "pro"] as PlanTier[]).flatMap((t) => TERMS.map((m) => [planId(t, m), makePlan(t, m)])),
) as Record<PlanId, Plan>;

/** "1 month" / "3 months" / "1 year" */
export function termLabel(months: number, locale: "en" | "fr") {
  if (months === 12) return locale === "fr" ? "1 an" : "1 year";
  if (months === 1) return locale === "fr" ? "1 mois" : "1 month";
  return locale === "fr" ? `${months} mois` : `${months} months`;
}
/** Months covered by a plan id (1 for unknown / complimentary ids). */
export function monthsOf(id: string | null | undefined): Term {
  const m = /_(3m|6m|12m)$/.exec(id ?? "")?.[1];
  return m === "3m" ? 3 : m === "6m" ? 6 : m === "12m" ? 12 : 1;
}
export function tierOf(id: string | null | undefined): PlanTier {
  return String(id ?? "").startsWith("pro") ? "pro" : "premium";
}

/** 2 = Pro, 1 = Premium, 0 = free — the same order the database uses (`private.plan_rank`). */
export function planRank(x: PlanTier | PlanId | "free" | string | null | undefined): number {
  if (!x || x === "free") return 0;
  return String(x).startsWith("pro") ? 2 : 1;
}
export function planForTier(tier: PlanTier): PlanId {
  return tier === "pro" ? "pro_monthly" : "premium_monthly";
}

export const DEFAULT_PLAN: PlanId = "premium_monthly";

export function isPlanId(x: unknown): x is PlanId {
  return typeof x === "string" && Object.prototype.hasOwnProperty.call(PLANS, x);
}

/** What a longer term saves against paying every month, in cents. */
/** What a longer plan saves against paying monthly. A plan that saves something is already our low price: no creator code works on it. */
export const savingOf = (p: Plan) => MONTHLY_PRICE[p.tier] * p.months - p.amount;

/** "$29" / "29 $" — display only. */
export function formatPrice(cents: number, currency: string, locale: "en" | "fr") {
  const v = cents / 100;
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
  }).format(v);
}
