/** Client-safe billing shapes (what `billing_me()` returns, plus the preview mode used without a backend). */
export interface BillingInvoice {
  id: string;
  number: string | null;
  status: "open" | "paid" | "uncollectible" | "void" | "draft";
  total: number; // cents
  tax: number; // cents
  currency: string;
  created: string | null;
  paid_at: string | null;
  url: string | null;
  pdf: string | null;
}

export interface BillingSubscription {
  status: "incomplete" | "incomplete_expired" | "trialing" | "active" | "past_due" | "canceled" | "unpaid" | "paused";
  plan_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancel_at: string | null;
  currency: string | null;
  interval: string | null;
}

export interface BillingState {
  /** "stripe" when payments go through Stripe; "preview" for local demos without a backend (no money moves). */
  mode: "stripe" | "preview";
  has_access: boolean;
  /** what the learner can use: free, premium (every feature) or pro (+ full mock tests, PDF packs, early access) */
  plan: "free" | "premium" | "pro";
  tier: string;
  access_until: string | null;
  subscription: BillingSubscription | null;
  last_payment_failed: boolean;
  /** Stripe Checkout finished in the last few minutes but Stripe hasn't confirmed the payment yet. */
  pending_checkout: boolean;
  invoices: BillingInvoice[];
  /** feature → when today's (or the last) free use started */
  trials: Record<string, string>;
  /** start of the learner's local day (free uses reset then) */
  day_start?: string | null;
}

export type CheckoutStart = { url: string } | { already_active: true } | { changed: true; plan: string };
export type PortalStart = { url: string } | { no_customer: true };
/** What the payment-success page shows, read from Stripe by the server (POST /api/billing/confirm). */
export type CheckoutConfirmation =
  | { state: "paid"; plan: string; amount: number; currency: string; renews_at: string | null; receipt_url: string | null; invoice_number: string | null; has_access: boolean }
  | { state: "processing" }
  | { state: "not_paid" }
  | { state: "not_found" };
export interface TrialResult {
  allowed: boolean;
  paid: boolean;
  started_at?: string;
  ends_at?: string;
  /** when the next free use opens (start of tomorrow, learner's time zone) */
  next_at?: string;
  /** Pro-only feature (full mock tests, PDF packs) */
  pro_only?: boolean;
  tier?: string;
}

export const EMPTY_BILLING: BillingState = {
  mode: "stripe",
  has_access: false,
  plan: "free",
  tier: "free",
  access_until: null,
  subscription: null,
  last_payment_failed: false,
  pending_checkout: false,
  invoices: [],
  trials: {},
};
