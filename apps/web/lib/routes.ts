/**
 * One registry of the public, indexable pages: it drives the sitemap, hreflang pairs, the language switch, canonical URLs and
 * llms.txt. English lives at the root, French under /fr with French slugs. `updated` is the date the page's content last
 * really changed (not the build time), so search engines can trust lastmod.
 */
export type Locale = "en" | "fr";

export type PublicRoute = {
  key: string;
  en: string;
  fr: string;
  updated: string; // YYYY-MM-DD
  priority: number;
};

export const SITE = "https://www.parle7.com";

export const ROUTES: PublicRoute[] = [
  { key: "home", en: "/", fr: "/fr", updated: "2026-12-04", priority: 1 },
  { key: "crs", en: "/crs-calculator", fr: "/fr/calculateur-crs", updated: "2026-12-04", priority: 0.9 },
  { key: "pricing", en: "/pricing", fr: "/fr/tarifs", updated: "2026-12-04", priority: 0.8 },
  { key: "accuracy", en: "/accuracy", fr: "/fr/precision", updated: "2026-11-29", priority: 0.7 },
  { key: "results", en: "/results", fr: "/fr/resultats", updated: "2026-12-04", priority: 0.6 },
  { key: "consultants", en: "/consultants", fr: "/fr/consultants", updated: "2026-12-04", priority: 0.6 },
  { key: "teach", en: "/teach", fr: "/fr/enseigner", updated: "2026-12-21", priority: 0.5 },
  { key: "guides", en: "/guides", fr: "/fr/guides", updated: "2026-12-04", priority: 0.6 },
  { key: "guide-nclc-7", en: "/guides/what-is-nclc-7", fr: "/fr/guides/quest-ce-que-le-nclc-7", updated: "2026-12-04", priority: 0.6 },
  { key: "guide-tef-tcf", en: "/guides/tef-canada-vs-tcf-canada", fr: "/fr/guides/tef-canada-ou-tcf-canada", updated: "2026-12-04", priority: 0.6 },
  { key: "guide-crs-french", en: "/guides/crs-points-for-french", fr: "/fr/guides/points-crs-pour-le-francais", updated: "2026-12-04", priority: 0.6 },
  { key: "ai", en: "/ai-disclosure", fr: "/fr/utilisation-ia", updated: "2026-11-29", priority: 0.3 },
  { key: "privacy", en: "/privacy", fr: "/fr/confidentialite", updated: "2026-12-21", priority: 0.2 },
  { key: "terms", en: "/terms", fr: "/fr/conditions", updated: "2026-12-21", priority: 0.2 },
];

export type RouteKey = (typeof ROUTES)[number]["key"];

export function routeByKey(key: string): PublicRoute {
  const r = ROUTES.find((x) => x.key === key);
  if (!r) throw new Error(`unknown route ${key}`);
  return r;
}

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/** The registered route a path belongs to (either language), or null for app/utility pages. */
export function routeForPath(path: string): { route: PublicRoute; locale: Locale } | null {
  const p = clean(path.split(/[?#]/)[0] || "/");
  for (const r of ROUTES) {
    if (r.en === p) return { route: r, locale: "en" };
    if (r.fr === p) return { route: r, locale: "fr" };
  }
  return null;
}

/** A link target in the given language: registered pages map to their translated URL; anything else is left as is. */
export function localePath(path: string, locale: Locale): string {
  const [base, rest = ""] = path.split(/(?=[?#])/);
  const hit = routeForPath(base);
  if (!hit) return path;
  return hit.route[locale] + rest;
}

/**
 * Absolute URL for a site path. The home page is "https://www.parle7.com" (no trailing slash) everywhere: that is the form
 * Next.js prints for the canonical, so the sitemap, og:url, hreflang and schema all name the identical URL.
 */
export function abs(path: string): string {
  return path === "/" ? SITE : `${SITE}${path}`;
}
