/**
 * The one Stripe client (server only). The API version is pinned on purpose: the SDK, the webhook endpoint and the
 * snapshot mappers all speak 2026-11-18.endive. Change it only together with normalize.ts and the endpoint version.
 * Fetch-based HTTP + SubtleCrypto signature checks keep it Cloudflare-Workers compatible.
 */
import Stripe from "stripe";

if (typeof window !== "undefined") throw new Error("stripe client is server-only");

export const STRIPE_API_VERSION = "2026-11-18.endive" as const;

let client: Stripe | null = null;

export function stripeConfigured() {
  return !!process.env.STRIPE_SECRET_KEY && webhookSecrets().length > 0;
}

/**
 * Can people pay right now? On the production site only a LIVE key may take payments: a sandbox key there let real
 * people "pay" with a card that is never charged and still get Premium (4 Dec 2026). Preview/local builds may use the
 * sandbox; STRIPE_ALLOW_TEST_MODE=true is the explicit override for a staged test on production.
 */
export function paymentsOpen() {
  if (!stripeConfigured()) return false;
  if (livemode()) return true;
  return process.env.VERCEL_ENV !== "production" || process.env.STRIPE_ALLOW_TEST_MODE === "true";
}

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("stripe_not_configured");
  if (!client) {
    client = new Stripe(key, {
      apiVersion: STRIPE_API_VERSION,
      httpClient: Stripe.createFetchHttpClient(),
      maxNetworkRetries: 2, // the SDK reuses the same idempotency key on its own retries
      timeout: 20_000,
      appInfo: { name: "Parle7", url: "https://parle7.com" },
    });
  }
  return client;
}

/** Live vs test is decided by the key itself, so test data can never grant access in live mode or the reverse. */
export function livemode() {
  const k = process.env.STRIPE_SECRET_KEY ?? "";
  return k.startsWith("sk_live_") || k.startsWith("rk_live_");
}

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

/**
 * Signing secrets to try, the current mode's first. Live and sandbox endpoints can both point at /api/billing/webhook while
 * the site switches modes: STRIPE_WEBHOOK_SECRET_LIVE / STRIPE_WEBHOOK_SECRET_TEST name each one explicitly, and
 * STRIPE_WEBHOOK_SECRET stays as the general fallback. Events from the other mode verify and are then ignored.
 */
export function webhookSecrets(): string[] {
  const live = process.env.STRIPE_WEBHOOK_SECRET_LIVE;
  const test = process.env.STRIPE_WEBHOOK_SECRET_TEST;
  const any = process.env.STRIPE_WEBHOOK_SECRET;
  const order = livemode() ? [live, any, test] : [test, any, live];
  return [...new Set(order.filter((x): x is string => !!x))];
}

/** Env var for a mode-specific setting: the live value lives in NAME_LIVE; the sandbox one in NAME. */
export function modeEnv(name: string): string | undefined {
  return livemode() ? process.env[`${name}_LIVE`] : process.env[name];
}
