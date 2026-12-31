"use client";

import { useEffect, useReducer } from "react";
import { loadData } from "@/lib/data/lazy";
import type { Feature } from "./features";
import { DEFAULT_PLAN, type PlanId } from "./catalog";
import type { BillingState } from "./types";

/**
 * One shared copy of the learner's billing state for every screen (no context plumbing). It reloads when the tab
 * regains focus, so a payment confirmed while the learner was on Stripe shows up as soon as they come back.
 */
let state: BillingState | null = null;
let error: string | null = null;
let inflight: Promise<BillingState | null> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function loadBilling(force = false): Promise<BillingState | null> {
  if (inflight && !force) return inflight;
  inflight = loadData()
    .then((data) => data.getBilling())
    .then((b) => {
      state = b;
      error = null;
      return b;
    })
    .catch((e: Error) => {
      error = e.message || "billing_unavailable";
      return state;
    })
    .finally(() => {
      inflight = null;
      emit();
    });
  return inflight;
}

export function useBilling() {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(tick);
    if (!state && !inflight) loadBilling();
    const onFocus = () => loadBilling(true);
    window.addEventListener("focus", onFocus);
    return () => {
      listeners.delete(tick);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  return { billing: state, error, refresh: () => loadBilling(true) };
}

/** Plain-language messages for billing errors. */
/** Access given by the team (a complimentary grant, no paid subscription): it opens every Premium and Pro feature. */
export function isComplimentary(b: BillingState | null | undefined) {
  if (!b || !b.has_access || b.plan === "free") return false;
  const st = b.subscription?.status;
  return !(st === "active" || st === "trialing" || st === "past_due");
}

export function billingErrorText(code: string | null, t: (b: { en: string; fr: string }) => string) {
  if (!code) return null;
  if (code === "billing_not_configured")
    return t({ en: "Payments are being switched on. Please try again in a few minutes.", fr: "Les paiements sont en cours d’activation. Réessayez dans quelques minutes." });
  if (code === "free_months_running") return t({ en: "Your free months are still running. You can move to a longer plan when they end.", fr: "Vos mois gratuits sont en cours. Vous pourrez passer à une durée plus longue ensuite." });
  if (code === "UNAUTHENTICATED") return t({ en: "Please sign in again.", fr: "Veuillez vous reconnecter." });
  return t({ en: "We couldn’t reach the payment service. Nothing was charged. Please try again.", fr: "Le service de paiement est injoignable. Rien n’a été prélevé. Réessayez." });
}

/**
 * Sends the learner to Stripe Checkout for a plan. If they already pay, the server switches their subscription to that
 * plan instead (no second subscription) and this just refreshes. Returns an error code or null.
 */
export async function goToCheckout(planId: PlanId = DEFAULT_PLAN): Promise<string | null> {
  try {
    const r = await (await loadData()).startCheckout(planId);
    if ("changed" in r) {
      // Premium ↔ Pro inside the existing subscription: Stripe has applied it; show the same success page
      window.location.assign(`/app/checkout/success?changed=${encodeURIComponent(r.plan)}`);
      return null;
    }
    if ("already_active" in r) {
      await loadBilling(true);
      return null;
    }
    window.location.assign(r.url);
    return null;
  } catch (e) {
    return (e as Error).message || "checkout_unavailable";
  }
}

export async function goToPortal(): Promise<string | null> {
  try {
    const r = await (await loadData()).openBillingPortal();
    if ("no_customer" in r) return "no_customer";
    window.location.assign(r.url);
    return null;
  } catch (e) {
    return (e as Error).message || "portal_unavailable";
  }
}

export async function startTrial(feature: Feature) {
  const r = await (await loadData()).tryFeature(feature);
  await loadBilling(true);
  return r;
}
