/**
 * PRD M10 billing completion: the pass guarantee and regional pricing. Pure, unit-tested.
 * Guarantee: an Exam Pack learner who completed ≥ 80% of their plan, did the mocks, and then got an
 * official (verified) result below target gets a free extension.
 */
import type { ProductId, Skill } from "@/lib/types";

export const GUARANTEE = { minPlanCompletion: 0.8, minMocks: 2, extensionWeeks: 12 };

export interface GuaranteeInput {
  tier: string;
  guaranteeActive: boolean;
  /** missions done / missions scheduled up to today, over the paid period */
  planCompletion: number;
  mocksDone: number;
  /** verified certificates taken during or after the paid period */
  results: { verified: boolean; nclc: Partial<Record<Skill, number>>; test_date: string }[];
  targets: Partial<Record<Skill, number>>;
  alreadyClaimed: boolean;
}
export type GuaranteeKey = "plan" | "plan_completion" | "mocks" | "official_result";

export function belowTarget(nclc: Partial<Record<Skill, number>>, targets: Partial<Record<Skill, number>>) {
  return (Object.keys(targets) as Skill[]).some((s) => nclc[s] != null && nclc[s]! < targets[s]!);
}

export function guaranteeStatus(i: GuaranteeInput) {
  const verifiedBelow = i.results.filter((r) => r.verified && belowTarget(r.nclc, i.targets));
  const conditions: { key: GuaranteeKey; ok: boolean; value: string; need: string }[] = [
    { key: "plan", ok: i.tier === "exam_pack" && i.guaranteeActive, value: i.tier, need: "exam_pack" },
    { key: "plan_completion", ok: i.planCompletion >= GUARANTEE.minPlanCompletion, value: `${Math.round(i.planCompletion * 100)}%`, need: `≥ ${GUARANTEE.minPlanCompletion * 100}%` },
    { key: "mocks", ok: i.mocksDone >= GUARANTEE.minMocks, value: String(i.mocksDone), need: `≥ ${GUARANTEE.minMocks}` },
    { key: "official_result", ok: verifiedBelow.length > 0, value: verifiedBelow.length ? "below target" : i.results.some((r) => !r.verified) ? "awaiting verification" : "none", need: "verified, below target" },
  ];
  const eligible = conditions.every((c) => c.ok);
  return { conditions, eligible, claimable: eligible && !i.alreadyClaimed, progress: conditions.filter((c) => c.ok).length / conditions.length };
}

/** Plan completion over a set of missions (only missions dated up to today count). */
export function planCompletion(missions: { for_date: string; status: string }[], today: string) {
  const due = missions.filter((m) => m.for_date <= today);
  return due.length ? due.filter((m) => m.status === "done").length / due.length : 0;
}

export type Currency = "CAD" | "INR";
/** Placeholder prices until the store / Stripe products exist (INR set for purchasing power, not FX). */
export const REGIONAL_PRICES: Record<"sprint_monthly" | "exam_pack_12w" | "premium_monthly" | "pro_monthly", Record<Currency, number>> = {
  sprint_monthly: { CAD: 2900, INR: 250000 }, // ₹2,500 a month (team decision, 25 Nov 2026)
  exam_pack_12w: { CAD: 11900, INR: 649900 }, // ₹6,499 — less than 3 months of monthly
  premium_monthly: { CAD: 2900, INR: 250000 },
  pro_monthly: { CAD: 5900, INR: 500000 }, // placeholder (₹5,000) until an INR Stripe price exists
};
export const REVIEW_PRICE_INR_FACTOR = 25; // CAD cents → INR paise display factor for human reviews (placeholder)

export function currencyFor(country: string | null | undefined): Currency {
  return (country ?? "").toUpperCase() === "IN" ? "INR" : "CAD";
}
export function formatMoney(cents: number, currency: Currency, locale: "en" | "fr") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : locale === "fr" ? "fr-CA" : "en-CA", { style: "currency", currency, maximumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}
