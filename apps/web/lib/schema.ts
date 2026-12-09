/**
 * Schema.org JSON-LD builders (audit D1/E2). Every value must match what the page visibly says (prices, questions, dates).
 * Never mark up our own Results Wall as Review/AggregateRating: Google treats self-serving reviews as ineligible.
 */
import { abs, routeByKey, SITE, type Locale } from "./routes";

export const ORG_ID = `${SITE}/#organization`;
export const SITE_ID = `${SITE}/#website`;
export const APP_ID = `${SITE}/#app`;

type Json = Record<string, unknown>;
const lang = (l: Locale) => (l === "fr" ? "fr-CA" : "en-CA");

/** Official profiles, once they exist: NEXT_PUBLIC_SAME_AS="https://www.linkedin.com/company/…,https://www.instagram.com/…". */
function sameAs(): string[] {
  return (process.env.NEXT_PUBLIC_SAME_AS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^https:\/\//.test(s));
}

export function organization(locale: Locale): Json {
  const same = sameAs();
  const founder = process.env.NEXT_PUBLIC_FOUNDER_NAME?.trim();
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Parlé 7",
    alternateName: ["Parle 7", "Parlé7", "Parle7", "Niveau 7"],
    url: SITE,
    logo: { "@type": "ImageObject", "@id": `${SITE}/#logo`, url: `${SITE}/icons/icon-512.png`, width: 512, height: 512, caption: "Parlé 7" },
    image: { "@id": `${SITE}/#logo` },
    email: "hello@parle7.com",
    description:
      locale === "fr"
        ? "Coach d’examen IA pour le TEF Canada et le TCF Canada : le chemin le plus court vers le NCLC 7 et la résidence permanente au Canada."
        : "AI exam coach for TEF Canada and TCF Canada: the shortest path to NCLC 7 and Canadian PR.",
    areaServed: { "@type": "Country", name: "Canada" },
    knowsAbout: ["TEF Canada", "TCF Canada", "NCLC 7", "CLB 7", "Express Entry", "French language test", "Comprehensive Ranking System"],
    knowsLanguage: ["en-CA", "fr-CA"],
    contactPoint: { "@type": "ContactPoint", email: "hello@parle7.com", contactType: "customer support", availableLanguage: ["English", "French"] },
    ...(founder ? { founder: [{ "@type": "Person", name: founder }] } : {}),
    ...(same.length ? { sameAs: same } : {}),
  };
}

export function website(locale: Locale): Json {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    url: SITE,
    name: "Parlé 7",
    alternateName: ["Parle 7", "Parlé7", "Parle7"],
    inLanguage: lang(locale),
    publisher: { "@id": ORG_ID },
  };
}

/** WebPage node for one registered route, tied to the site and (optionally) a breadcrumb trail. */
export function webPage(o: { route: string; locale: Locale; name: string; description: string; type?: string; crumbs?: boolean }): Json {
  const r = routeByKey(o.route);
  const url = abs(r[o.locale]);
  return {
    "@type": o.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: o.name,
    description: o.description,
    inLanguage: lang(o.locale),
    isPartOf: { "@id": SITE_ID },
    publisher: { "@id": ORG_ID },
    dateModified: r.updated,
    ...(o.crumbs ? { breadcrumb: { "@id": `${url}#breadcrumb` } } : {}),
  };
}

/** Site graph for a root layout: Organization + WebSite. */
export function siteGraph(locale: Locale): Json {
  return { "@context": "https://schema.org", "@graph": [organization(locale), website(locale)] };
}

/** Prices shown on /pricing. Keep in sync with lib/billing/plans-copy.ts. */
export const PLAN_PRICES = { free: "0", premium: "29", pro: "59" } as const;

export function softwareApp(locale: Locale): Json {
  const pricing = abs(routeByKey("pricing")[locale]);
  const plan = (name: string, price: string) => ({
    "@type": "Offer",
    name,
    price,
    priceCurrency: "CAD",
    url: pricing,
    availability: "https://schema.org/InStock",
    priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency: "CAD", billingDuration: "P1M", unitText: "MONTH" },
  });
  return {
    "@type": "SoftwareApplication",
    "@id": APP_ID,
    name: "Parlé 7",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web, iOS, Android",
    inLanguage: ["en-CA", "fr-CA"],
    url: SITE,
    description:
      locale === "fr"
        ? "Pratiquez l’oral, l’écrit, l’écoute et la lecture du TEF Canada et du TCF Canada avec un examinateur IA."
        : "Practise TEF Canada and TCF Canada speaking, writing, listening and reading with an AI examiner.",
    publisher: { "@id": ORG_ID },
    offers: [
      { "@type": "Offer", name: locale === "fr" ? "Gratuit" : "Free", price: PLAN_PRICES.free, priceCurrency: "CAD", url: pricing, availability: "https://schema.org/InStock" },
      plan("Premium", PLAN_PRICES.premium),
      plan("Pro", PLAN_PRICES.pro),
    ],
  };
}

export type QA = { q: string; a: string };

export function faq(items: QA[], id?: string): Json {
  return {
    "@type": "FAQPage",
    ...(id ? { "@id": id } : {}),
    mainEntity: items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
  };
}

/** Breadcrumbs from registered route keys, e.g. ["home", "guides", "guide-nclc-7"]. */
export function breadcrumbs(locale: Locale, trail: { route: string; name: string }[]): Json {
  const last = abs(routeByKey(trail[trail.length - 1].route)[locale]);
  return {
    "@type": "BreadcrumbList",
    "@id": `${last}#breadcrumb`,
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: abs(routeByKey(t.route)[locale]) })),
  };
}

export function crsCalculator(locale: Locale): Json {
  return {
    "@type": "WebApplication",
    "@id": `${abs(routeByKey("crs")[locale])}#app`,
    name: locale === "fr" ? "Calculateur CRS : points pour le français" : "CRS calculator: French points",
    url: abs(routeByKey("crs")[locale]),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    inLanguage: lang(locale),
    offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
    featureList:
      locale === "fr"
        ? ["Estimer les points Entrée express supplémentaires pour le français", "NCLC 7 comparé à votre niveau actuel", "Facteur conjoint"]
        : ["Estimate extra Express Entry points for French", "NCLC 7 vs current level", "Spouse factor"],
    publisher: { "@id": ORG_ID },
  };
}

export function article(o: { route: string; locale: Locale; headline: string; description: string; published: string; modified?: string; about?: string[] }): Json {
  const r = routeByKey(o.route);
  const url = abs(r[o.locale]);
  return {
    "@type": "Article",
    "@id": `${url}#article`,
    headline: o.headline,
    description: o.description,
    url,
    mainEntityOfPage: { "@id": `${url}#webpage` },
    inLanguage: lang(o.locale),
    datePublished: o.published,
    dateModified: o.modified ?? r.updated,
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    image: `${SITE}/share/parle7-card.png`,
    about: (o.about ?? ["TEF Canada", "TCF Canada"]).map((name) => ({ "@type": "Thing", name })),
  };
}

/** Wrap page-level nodes in one @graph document. */
export function graph(...nodes: Json[]): Json {
  return { "@context": "https://schema.org", "@graph": nodes };
}
