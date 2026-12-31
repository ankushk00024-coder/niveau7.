import { describe, expect, it } from "vitest";
import { monthsOf, PLANS, planId, planRank, savingOf, SOLD_TERMS, TERMS, termLabel, tierOf } from "./catalog";
import { planForPrice } from "./normalize";

describe("plan terms (1, 3, 6, 12 months)", () => {
  it("has every term for both plans, longer Premium terms at their own price", () => {
    expect(Object.keys(PLANS).sort()).toEqual(["premium_12m", "premium_3m", "premium_6m", "premium_monthly", "pro_12m", "pro_3m", "pro_6m", "pro_monthly"]);
    expect(PLANS.premium_3m.amount).toBe(5900);
    expect(PLANS.premium_6m.amount).toBe(17400);
    expect(PLANS.premium_12m.amount).toBe(9900);
    expect(PLANS.pro_12m.amount).toBe(70800);
    expect([savingOf(PLANS.premium_monthly), savingOf(PLANS.premium_3m), savingOf(PLANS.premium_12m), savingOf(PLANS.pro_3m)]).toEqual([0, 2800, 24900, 0]);
    expect(SOLD_TERMS).toEqual([1, 3, 12]);
    // paying longer never costs more in total than a shorter term, for the terms on sale
    for (const tier of ["premium", "pro"] as const) for (let i = 1; i < SOLD_TERMS.length; i++) expect(PLANS[planId(tier, SOLD_TERMS[i])].amount).toBeGreaterThan(PLANS[planId(tier, SOLD_TERMS[i - 1])].amount);
  });
  it("maps to Stripe's recurring intervals", () => {
    expect([PLANS.pro_monthly.interval, PLANS.pro_monthly.intervalCount]).toEqual(["month", 1]);
    expect([PLANS.pro_3m.interval, PLANS.pro_3m.intervalCount]).toEqual(["month", 3]);
    expect([PLANS.pro_6m.interval, PLANS.pro_6m.intervalCount]).toEqual(["month", 6]);
    expect([PLANS.pro_12m.interval, PLANS.pro_12m.intervalCount]).toEqual(["year", 1]);
  });
  it("keeps the live monthly lookup keys and puts the amount in longer-term keys", () => {
    expect(PLANS.premium_monthly.lookupKey).toBe("parle7_premium_monthly_cad");
    expect(PLANS.pro_monthly.lookupKey).toBe("parle7_pro_monthly_cad");
    expect(PLANS.premium_6m.lookupKey).toBe("parle7_premium_6m_cad_17400");
  });
  it("recognises a plan from any of its prices, including one made before a discount changed", () => {
    expect(planForPrice(null, "parle7_premium_monthly_cad")).toBe("premium_monthly");
    expect(planForPrice(null, "parle7_pro_6m_cad_35400")).toBe("pro_6m");
    expect(planForPrice(null, "parle7_pro_6m_cad_31000")).toBe("pro_6m"); // older price after a discount change
    expect([planForPrice(null, "parle7_premium_3m_cad_5900"), planForPrice(null, "parle7_premium_12m_cad_9900"), planForPrice(null, "parle7_premium_12m_cad_34800")]).toEqual(["premium_3m", "premium_12m", "premium_12m"]);
    expect(planForPrice(null, "something_else")).toBeNull();
  });
  it("tier and term helpers", () => {
    for (const m of TERMS) expect(monthsOf(planId("premium", m))).toBe(m);
    expect(tierOf("pro_12m")).toBe("pro");
    expect(planRank("pro_3m")).toBe(2);
    expect(planRank("premium_12m")).toBe(1);
    expect(termLabel(12, "en")).toBe("1 year");
    expect(termLabel(6, "fr")).toBe("6 mois");
  });
});
