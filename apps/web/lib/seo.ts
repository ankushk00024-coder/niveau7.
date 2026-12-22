import type { Metadata } from "next";
import { abs, routeByKey, type Locale } from "./routes";

export const BRAND = "Parlé 7";
export const BRAND_DESCRIPTOR = "Parlé 7, French exam prep for TEF & TCF Canada";
/** A file name never shared before, so WhatsApp/Facebook don't reuse an old "no preview" cache. */
export const DEFAULT_OG_IMAGE = "/share/parle7-card.png";

type Opts = {
  locale: Locale;
  /** key into ROUTES; omit for unregistered utility pages and give `path` instead */
  route?: string;
  path?: string;
  /** without the brand: the root template adds " | Parlé 7" */
  title: string;
  /** set for the home page, where the brand leads the title */
  absoluteTitle?: boolean;
  /** 140–155 characters */
  description: string;
  image?: string;
  noindex?: boolean;
  ogType?: "website" | "article";
};

/**
 * One metadata builder for every public page. Next.js replaces (does not merge) a parent's openGraph/twitter objects, so every
 * call re-declares images, type, siteName, locale and alternateLocale; registered routes also get their hreflang pair + x-default.
 */
export function buildMetadata(o: Opts): Metadata {
  const r = o.route ? routeByKey(o.route) : null;
  const path = r ? r[o.locale] : (o.path ?? "/");
  const canonical = abs(path);
  const languages = r ? { "en-CA": abs(r.en), "fr-CA": abs(r.fr), "x-default": abs(r.en) } : undefined;
  const image = o.image ?? DEFAULT_OG_IMAGE;
  const fullTitle = o.absoluteTitle ? o.title : `${o.title} | ${BRAND}`;
  return {
    title: o.absoluteTitle ? { absolute: o.title } : o.title,
    description: o.description,
    alternates: { canonical, languages },
    robots: o.noindex
      ? { index: false, follow: true }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: {
      type: o.ogType ?? "website",
      siteName: BRAND,
      url: canonical,
      title: fullTitle,
      description: o.description,
      locale: o.locale === "fr" ? "fr_CA" : "en_CA",
      alternateLocale: [o.locale === "fr" ? "en_CA" : "fr_CA"],
      images: [{ url: image, ...(image.endsWith(".png") ? { type: "image/png" } : image.endsWith(".jpg") ? { type: "image/jpeg" } : {}), width: 1200, height: 630, alt: fullTitle }],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description: o.description, images: [image] },
  };
}

/** Site-wide defaults for a root layout (each language has its own root layout). */
export function rootMetadata(locale: Locale): Metadata {
  const google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
  const bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION;
  return {
    metadataBase: new URL("https://www.parle7.com"),
    title: {
      default: locale === "fr" ? "Parlé 7 : préparation au TEF et au TCF Canada" : "Parlé 7: French exam prep for TEF & TCF Canada",
      template: `%s | ${BRAND}`,
    },
    description:
      locale === "fr"
        ? "Préparez le TEF Canada et le TCF Canada avec un examinateur IA. Trouvez votre niveau en 2 minutes et atteignez le NCLC 7 pour la RP. Gratuit."
        : "Prepare for TEF Canada and TCF Canada with an AI examiner. Find your French level in 2 minutes and reach NCLC 7 for Canadian PR. Start free.",
    applicationName: BRAND,
    appleWebApp: { capable: true, title: BRAND, statusBarStyle: "default" },
    verification: { ...(google ? { google } : {}), ...(bing ? { other: { "msvalidate.01": bing } } : {}) },
  };
}
