import { describe, expect, it } from "vitest";
import { render } from "@/lib/email/templates";
import { dashboardUrl, KEY_RE, keyHash, newKey } from "./portal";
import { cad, commissionText, keyFromHash } from "./shared";

describe("creator dashboard", () => {
  it("makes long random keys and stores only a sha256", async () => {
    const a = newKey();
    const b = newKey();
    expect(a).toMatch(KEY_RE);
    expect(a).not.toBe(b);
    const h = await keyHash(a);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(await keyHash(a)).toBe(h);
    expect(h).not.toContain(a);
  });
  it("puts the key in the #fragment and reads it back", () => {
    const k = newKey();
    const url = dashboardUrl("https://www.parle7.com/", k);
    expect(url).toBe(`https://www.parle7.com/creator#k=${k}`);
    expect(keyFromHash(new URL(url).hash)).toBe(k);
    expect(keyFromHash("#k=short")).toBeNull();
    expect(keyFromHash("")).toBeNull();
  });
  it("words the commission", () => {
    expect(commissionText({ type: "percent", percent: 20, flat_cents: null })).toBe("20% of what your learners pay");
    expect(commissionText({ type: "flat", flat_cents: 1050, percent: null })).toBe("$10.50 CAD per paying learner");
    expect(commissionText({ type: "flat", flat_cents: 1000, percent: null }, true)).toBe("10 $ CA par apprenant qui paie");
    expect(commissionText({ type: null, percent: null, flat_cents: null })).toBeNull();
  });
  it("writes money in both languages", () => {
    expect([cad(0), cad(2000), cad(1050), cad(123456)]).toEqual(["$0 CAD", "$20 CAD", "$10.50 CAD", "$1,234.56 CAD"]);
    expect(cad(1050, true)).toBe("10,50 $ CA");
  });
  it("e-mails the link without any money figures", () => {
    const m = render("creator_dashboard", { locale: "en", name: "Sarah Tremblay", appUrl: "https://www.parle7.com", url: "https://www.parle7.com/creator#k=abc", commission: "20% of what your learners pay" });
    expect(m.subject).toBe("Your Parlé 7 creator dashboard");
    expect(m.html).toContain("https://www.parle7.com/creator#k=abc");
    expect(m.text).toContain("Hi Sarah,");
    expect(m.text).not.toContain("20% of what your learners pay");
    expect(m.text.toLowerCase()).not.toMatch(/commission|revenue|sales|\$/);
    expect(m.text).toContain("creator dashboard for you");
    const fr = render("creator_dashboard", { locale: "fr", name: "Léa", appUrl: "https://www.parle7.com", url: "https://x" });
    expect(fr.subject).toContain("tableau de bord");
  });
});
