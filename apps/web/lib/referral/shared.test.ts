import { describe, expect, it } from "vitest";
import { cleanCode, couponName, discountShort, durationText, linkFor, offerSentence, parseRefCookie, pct, slugify, suggestCode, validateCode, type CodeInput, type Offer } from "./shared";

const base: CodeInput = { creator_id: "x", code: "SARAH20", discount_type: "percent", percent_off: 20, applies_to: "both", duration: "once", first_time_only: true };

describe("referral helpers", () => {
  it("makes link names from names and handles", () => {
    expect(slugify("Sarah Tremblay")).toBe("sarah-tremblay");
    expect(slugify("@FrançoisÉcole_")).toBe("francoisecole");
    expect(slugify("  --A--  ")).toBe("a");
  });
  it("suggests sayable codes", () => {
    expect(suggestCode("Sarah Tremblay", { type: "percent", value: 20 })).toBe("SARAH20");
    expect(suggestCode("@frenchwithsarah", { type: "amount", value: 10 })).toBe("FRENCHWITHSA10");
    expect(suggestCode("", { type: "percent", value: null })).toBe("PARLE");
    expect(suggestCode("Jo", { type: "percent", value: null })).toBe("JO7");
    expect(cleanCode("sa rah-20!")).toBe("SARAH20");
  });
  it("builds links with a platform", () => {
    expect(linkFor("sarah")).toBe("https://www.parle7.com/r/sarah");
    expect(linkFor("sarah", "insta")).toBe("https://www.parle7.com/r/sarah?s=insta");
    expect(linkFor("sarah", "<x>")).toBe("https://www.parle7.com/r/sarah?s=x");
  });
  it("words the offer in EN and FR", () => {
    const o: Offer = { creator: "Sarah", code: "SARAH20", discount_type: "percent", percent_off: 20, amount_off_cents: null, currency: "cad", applies_to: "both", duration: "once", duration_months: null, expires_at: null, first_time_only: true };
    expect(offerSentence(o)).toBe("20% off on Premium and Pro, on the first payment");
    expect(offerSentence(o, true)).toBe("20 % de rabais sur Premium et Pro, sur le premier paiement");
    expect(discountShort({ discount_type: "amount", percent_off: null, amount_off_cents: 1050, currency: "cad" })).toBe("$10.50 CAD off");
    expect(discountShort({ discount_type: "amount", percent_off: null, amount_off_cents: 1000, currency: "cad" }, true)).toBe("10 $ CA de rabais");
    expect(durationText({ duration: "repeating", duration_months: 3 })).toBe("for 3 months");
    expect(couponName("SARAH20", o).length).toBeLessThanOrEqual(40);
  });
  it("validates like the database", () => {
    expect(validateCode(base)).toBeNull();
    expect(validateCode({ ...base, code: "ab" })).toBe("bad_code");
    expect(validateCode({ ...base, percent_off: 0 })).toBe("bad_discount");
    expect(validateCode({ ...base, percent_off: 101 })).toBe("bad_discount");
    expect(validateCode({ ...base, discount_type: "amount", amount_off_cents: 50 })).toBe("bad_discount");
    expect(validateCode({ ...base, duration: "repeating", duration_months: 0 })).toBe("bad_duration");
    expect(validateCode({ ...base, expires_at: new Date(Date.now() - 1000).toISOString() })).toBe("bad_dates");
    expect(validateCode({ ...base, starts_at: "2030-02-01T00:00:00Z", expires_at: "2030-01-01T00:00:00Z" })).toBe("bad_dates");
    expect(validateCode({ ...base, max_redemptions: 0 })).toBe("bad_limit");
  });
  it("reads the cookie and shows conversion", () => {
    expect(parseRefCookie("sarah%7Cinsta")).toEqual({ slug: "sarah", source: "insta" });
    expect(parseRefCookie("sarah|")).toEqual({ slug: "sarah", source: null });
    expect(parseRefCookie("BAD SLUG|x")).toBeNull();
    expect(pct(1, 3)).toBe("33%");
    expect(pct(1, 40)).toBe("2.5%");
    expect(pct(0, 0)).toBe("—");
  });
});
