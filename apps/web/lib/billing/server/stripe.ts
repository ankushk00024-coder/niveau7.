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
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;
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

export function webhookSecret() {
  const s = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s) throw new Error("stripe_webhook_not_configured");
  return s;
}
