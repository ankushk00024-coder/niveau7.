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
  tier: string;
  access_until: string | null;
  subscription: BillingSubscription | null;
  last_payment_failed: boolean;
  /** Stripe Checkout finished in the last few minutes but Stripe hasn't confirmed the payment yet. */
  pending_checkout: boolean;
  invoices: BillingInvoice[];
  /** feature → when its one free try started */
  trials: Record<string, string>;
}

export type CheckoutStart = { url: string } | { already_active: true };
export type PortalStart = { url: string } | { no_customer: true };
export interface TrialResult {
  allowed: boolean;
  paid: boolean;
  started_at?: string;
  ends_at?: string;
}

export const EMPTY_BILLING: BillingState = {
  mode: "stripe",
  has_access: false,
  tier: "free",
  access_until: null,
  subscription: null,
  last_payment_failed: false,
  pending_checkout: false,
  invoices: [],
  trials: {},
};
