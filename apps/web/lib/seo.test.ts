import { describe, expect, it } from "vitest";
import { abs, localePath, routeForPath, ROUTES } from "./routes";
import { buildMetadata } from "./seo";
import { PAGE_COPY, pageMetadata } from "./seo-pages";
import { GUIDES } from "./content/guides";
import { CRS_FAQ } from "./content/crs-faq";
import { PRICING_FAQ } from "./billing/faq";
import { llmsFullTxt, llmsTxt } from "./content/llms";
import { siteGraph, softwareApp } from "./schema";
import sitemap from "../app/sitemap";
import robots from "../app/robots";

const words = (s: string) => s.trim().split(/\s+/).length;

describe("route registry", () => {
  it("every route has a unique English and French URL, French under /fr", () => {
    const all = ROUTES.flatMap((r) => [r.en, r.fr]);
    expect(new Set(all).size).toBe(all.length);
    for (const r of ROUTES) {
      expect(r.fr === "/fr" || r.fr.startsWith("/fr/")).toBe(true);
      expect(r.en.startsWith("/fr")).toBe(false);
      expect(r.en).toBe(r.en.toLowerCase());
      expect(r.fr).toBe(r.fr.toLowerCase());
      expect(r.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("maps paths both ways and leaves app links alone", () => {
    expect(localePath("/pricing", "fr")).toBe("/fr/tarifs");
    expect(localePath("/fr/tarifs", "en")).toBe("/pricing");
    expect(localePath("/crs-calculator#faq", "fr")).toBe("/fr/calculateur-crs#faq");
    expect(localePath("/sign-in?mode=signup", "fr")).toBe("/sign-in?mode=signup");
    expect(localePath("/app", "fr")).toBe("/app");
    expect(routeForPath("/fr/")?.route.key).toBe("home");
    expect(abs("/")).toBe("https://www.parle7.com");
  });
});

describe("metadata", () => {
  it("every public page has its own title and a description of at most 155 characters, in both languages", () => {
    const titles = new Set<string>();
    for (const [key, c] of Object.entries(PAGE_COPY)) {
      for (const l of ["en", "fr"] as const) {
        expect(c[l].description.length, `${key}/${l}`).toBeLessThanOrEqual(155);
        expect(c[l].description.length, `${key}/${l}`).toBeGreaterThanOrEqual(100);
        expect(titles.has(c[l].title)).toBe(false);
        titles.add(c[l].title);
      }
    }
    for (const g of GUIDES) for (const l of ["en", "fr"] as const) expect(g.description[l].length).toBeLessThanOrEqual(160);
  });
  it("re-declares OG image/type/locale and gives a reciprocal hreflang pair with x-default", () => {
    const en = pageMetadata("pricing", "en");
    const fr = pageMetadata("pricing", "fr");
    expect(en.alternates?.canonical).toBe("https://www.parle7.com/pricing");
    expect(fr.alternates?.canonical).toBe("https://www.parle7.com/fr/tarifs");
    expect(en.alternates?.languages).toEqual(fr.alternates?.languages);
    expect(en.alternates?.languages).toMatchObject({ "en-CA": "https://www.parle7.com/pricing", "fr-CA": "https://www.parle7.com/fr/tarifs", "x-default": "https://www.parle7.com/pricing" });
    const og = en.openGraph as Record<string, unknown>;
    expect(og.type).toBe("website");
    expect(og.locale).toBe("en_CA");
    expect((fr.openGraph as Record<string, unknown>).locale).toBe("fr_CA");
    expect((og.images as unknown[]).length).toBe(1);
    expect(en.twitter).toMatchObject({ card: "summary_large_image" });
  });
  it("home canonical is the same URL as in the sitemap", () => {
    expect(pageMetadata("home", "en").alternates?.canonical).toBe("https://www.parle7.com");
    expect(sitemap()[0].url).toBe("https://www.parle7.com");
    expect(pageMetadata("home", "fr").alternates?.canonical).toBe("https://www.parle7.com/fr");
  });
  it("noindex pages say so", () => {
    expect(buildMetadata({ locale: "en", path: "/sign-in", title: "Sign in", description: "x", noindex: true }).robots).toEqual({ index: false, follow: true });
  });
});

describe("crawl files", () => {
  it("sitemap lists every page in both languages with alternates and real dates", () => {
    const s = sitemap();
    expect(s.length).toBe(ROUTES.length * 2);
    for (const e of s) {
      expect(e.alternates?.languages).toBeTruthy();
      expect(e.lastModified).toBeInstanceOf(Date);
    }
    expect(s.map((e) => e.url)).toContain("https://www.parle7.com/accuracy");
    expect(s.map((e) => e.url)).toContain("https://www.parle7.com/fr/consultants");
  });
  it("robots: no Host line, an AI group, private areas closed, sign-in crawlable", () => {
    const r = robots();
    expect(r).not.toHaveProperty("host");
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    expect(rules.some((x) => Array.isArray(x.userAgent) && x.userAgent.includes("OAI-SearchBot"))).toBe(true);
    for (const x of rules) {
      expect(x.disallow).toContain("/app/");
      expect(x.disallow).not.toContain("/sign-in");
    }
  });
  it("llms.txt names the product, the prices and the French pages", () => {
    const t = llmsTxt();
    expect(t.startsWith("# Parlé 7")).toBe(true);
    expect(t).toContain("$29 CAD/month");
    expect(t).toContain("https://www.parle7.com/fr/tarifs");
    expect(llmsFullTxt()).toContain(PRICING_FAQ[0].q.en);
  });
});

describe("structured data", () => {
  it("organisation, offers and answers match what the pages show", () => {
    const g = siteGraph("en") as { "@graph": Record<string, unknown>[] };
    expect(g["@graph"][0]).toMatchObject({ "@type": "Organization", name: "Parlé 7" });
    expect((g["@graph"][0].alternateName as string[]).includes("Niveau 7")).toBe(true);
    const offers = (softwareApp("en").offers as { price: string }[]).map((o) => o.price);
    expect(offers).toEqual(["0", "29", "59"]);
    for (const f of [...CRS_FAQ, ...GUIDES.flatMap((g) => g.sections.map((s) => ({ a: s.answer })))]) {
      expect(words(f.a.en)).toBeLessThanOrEqual(60);
      expect(words(f.a.fr)).toBeLessThanOrEqual(70);
    }
  });
});
