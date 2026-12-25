#!/usr/bin/env node
/**
 * One-time (re-runnable) Stripe setup for Parlé 7: product, $29 CAD monthly price, customer-portal configuration and the
 * webhook endpoint. Safe to run again: everything is looked up first and only created when missing.
 *
 *   STRIPE_SECRET_KEY=sk_test_… node scripts/stripe-setup.mjs --webhook-url https://<host>/api/billing/webhook [--secret-out <file>]
 *
 * The webhook signing secret is only returned by Stripe when the endpoint is created; it is written to --secret-out
 * (never printed). Put it in the host's secret store as STRIPE_WEBHOOK_SECRET.
 */
import { writeFileSync } from "node:fs";
import Stripe from "stripe";

const API_VERSION = "2026-11-18.endive";
const LOOKUP = "parle7_premium_monthly_cad";
const EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "invoice.finalization_failed",
  "invoice.voided",
  "invoice.marked_uncollectible",
  "charge.refunded",
  "refund.updated",
  "refund.failed",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
];

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const webhookUrl = arg("--webhook-url");
const secretOut = arg("--secret-out");
const site = arg("--site") ?? "https://niveau7-eight.vercel.app";
if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: API_VERSION, httpClient: Stripe.createFetchHttpClient() });

// 1. product + price
let price = (await stripe.prices.list({ lookup_keys: [LOOKUP], expand: ["data.product"], limit: 1 })).data[0];
if (!price) {
  const product = await stripe.products.create(
    {
      name: "Parlé 7 Premium",
      description: "Full access to Parlé 7: speaking with an AI examiner, practice exams, reading, pronunciation, study with friends and more.",
      statement_descriptor: "PARLE 7",
      metadata: { plan_id: "premium_monthly" },
    },
    { idempotencyKey: "parle7:setup:product:premium" },
  );
  price = await stripe.prices.create(
    {
      product: product.id,
      currency: "cad",
      unit_amount: 2900,
      recurring: { interval: "month" },
      lookup_key: LOOKUP,
      tax_behavior: "exclusive",
      nickname: "Premium monthly (CAD)",
      metadata: { plan_id: "premium_monthly" },
    },
    { idempotencyKey: "parle7:setup:price:premium_monthly_cad" },
  );
  console.log("created price", price.id);
} else console.log("price exists", price.id);
if (price.unit_amount !== 2900 || price.currency !== "cad" || price.recurring?.interval !== "month") throw new Error("existing price does not match $29 CAD / month");

// 2. customer portal: cards, invoices, address, cancel at period end (no plan switching: there is one plan)
const portals = await stripe.billingPortal.configurations.list({ active: true, limit: 20 });
let portal = portals.data.find((c) => c.metadata?.app === "parle7");
const portalBody = {
  business_profile: { headline: "Parlé 7 — manage your subscription", privacy_policy_url: `${site}/privacy`, terms_of_service_url: `${site}/terms` },
  default_return_url: `${site}/app/billing`,
  features: {
    customer_update: { enabled: true, allowed_updates: ["address", "name", "phone", "tax_id"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none", cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "other"] } },
    subscription_update: { enabled: false },
  },
  metadata: { app: "parle7" },
};
portal = portal ? await stripe.billingPortal.configurations.update(portal.id, portalBody) : await stripe.billingPortal.configurations.create(portalBody);
console.log("portal configuration", portal.id);

// 3. webhook endpoint
if (webhookUrl) {
  const eps = await stripe.webhookEndpoints.list({ limit: 100 });
  const found = eps.data.find((e) => e.url === webhookUrl);
  if (found) {
    await stripe.webhookEndpoints.update(found.id, { enabled_events: EVENTS, disabled: false });
    console.log("webhook exists (events updated)", found.id, "api", found.api_version);
  } else {
    const ep = await stripe.webhookEndpoints.create({ url: webhookUrl, enabled_events: EVENTS, api_version: API_VERSION, description: "Parlé 7 billing", metadata: { app: "parle7" } });
    if (secretOut) writeFileSync(secretOut, ep.secret, { mode: 0o600 });
    console.log("webhook created", ep.id, secretOut ? `(signing secret written to ${secretOut})` : "(signing secret NOT saved: pass --secret-out)");
  }
}
console.log(JSON.stringify({ price: price.id, portal: portal.id }));
