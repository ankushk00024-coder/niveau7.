import { afterEach, describe, expect, it } from "vitest";
import { livemode, modeEnv, paymentsOpen, webhookSecrets } from "./stripe";

const KEYS = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_WEBHOOK_SECRET_LIVE", "STRIPE_WEBHOOK_SECRET_TEST", "VERCEL_ENV", "STRIPE_ALLOW_TEST_MODE", "STRIPE_PRICE_PREMIUM_MONTHLY", "STRIPE_PRICE_PREMIUM_MONTHLY_LIVE"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const set = (o: Record<string, string | undefined>) => {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, o);
};
afterEach(() => set(saved as Record<string, string>));

describe("payments mode", () => {
  it("never takes sandbox payments on the production site", () => {
    set({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_t", VERCEL_ENV: "production" });
    expect(livemode()).toBe(false);
    expect(paymentsOpen()).toBe(false);
  });
  it("allows the sandbox on preview, and on production only with the explicit override", () => {
    set({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_t", VERCEL_ENV: "preview" });
    expect(paymentsOpen()).toBe(true);
    set({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_t", VERCEL_ENV: "production", STRIPE_ALLOW_TEST_MODE: "true" });
    expect(paymentsOpen()).toBe(true);
  });
  it("opens with a live key (secret or restricted) and its webhook secret", () => {
    set({ STRIPE_SECRET_KEY: "sk_live_x", STRIPE_WEBHOOK_SECRET_LIVE: "whsec_l", VERCEL_ENV: "production" });
    expect(paymentsOpen()).toBe(true);
    set({ STRIPE_SECRET_KEY: "rk_live_x", STRIPE_WEBHOOK_SECRET_LIVE: "whsec_l", VERCEL_ENV: "production" });
    expect(livemode()).toBe(true);
    set({ STRIPE_SECRET_KEY: "sk_live_x", VERCEL_ENV: "production" });
    expect(paymentsOpen()).toBe(false); // no webhook secret: never take money we can't confirm
  });
  it("tries the current mode's webhook secret first and keeps the others as fallbacks", () => {
    set({ STRIPE_SECRET_KEY: "sk_live_x", STRIPE_WEBHOOK_SECRET_LIVE: "L", STRIPE_WEBHOOK_SECRET_TEST: "T", STRIPE_WEBHOOK_SECRET: "A" });
    expect(webhookSecrets()).toEqual(["L", "A", "T"]);
    set({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET_LIVE: "L", STRIPE_WEBHOOK_SECRET: "A" });
    expect(webhookSecrets()).toEqual(["A", "L"]);
  });
  it("reads sandbox ids from NAME and live ids from NAME_LIVE", () => {
    set({ STRIPE_SECRET_KEY: "sk_test_x", STRIPE_PRICE_PREMIUM_MONTHLY: "price_test", STRIPE_PRICE_PREMIUM_MONTHLY_LIVE: "price_live" });
    expect(modeEnv("STRIPE_PRICE_PREMIUM_MONTHLY")).toBe("price_test");
    set({ STRIPE_SECRET_KEY: "sk_live_x", STRIPE_PRICE_PREMIUM_MONTHLY: "price_test" });
    expect(modeEnv("STRIPE_PRICE_PREMIUM_MONTHLY")).toBeUndefined();
  });
});
