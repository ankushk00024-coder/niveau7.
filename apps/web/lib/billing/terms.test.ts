import { describe, expect, it } from "vitest";
import { monthsOf, PLANS, planId, planRank, TERMS, termLabel, tierOf } from "./catalog";
import { planForPrice } from "./normalize";

describe("plan terms (1, 3, 6, 12 months)", () => {
  it("has every term for both plans, priced as monthly × months until discounts are set", () => {
    expect(Object.keys(PLANS).sort()).toEqual(["premium_12m", "premium_3m", "premium_6m", "premium_monthly", "pro_12m", "pro_3m", "pro_6m", "pro_monthly"]);
    expect(PLANS.premium_3m.amount).toBe(8700);
    expect(PLANS.premium_6m.amount).toBe(17400);
    expect(PLANS.premium_12m.amount).toBe(34800);
    expect(PLANS.pro_12m.amount).toBe(70800);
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
