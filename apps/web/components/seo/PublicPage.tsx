import type { ReactNode } from "react";
import { JsonLd } from "./JsonLd";
import { LocaleScope } from "@/lib/i18n";
import { routeByKey, type Locale } from "@/lib/routes";
import { PAGE_COPY } from "@/lib/seo-pages";
import { breadcrumbs, graph, organization, webPage, website } from "@/lib/schema";

const HOME = { en: "Home", fr: "Accueil" };

/**
 * Server wrapper for every public page: fixes the page language from its URL (so the server HTML is in that language) and
 * prints one JSON-LD @graph: Organization + WebSite + WebPage (+ breadcrumbs) + whatever the page adds (offers, FAQ, article…).
 */
export function PublicPage({
  route,
  locale,
  schema = [],
  pageType,
  crumbs,
  title,
  description,
  children,
}: {
  route: string;
  locale: Locale;
  schema?: object[];
  pageType?: string;
  /** extra breadcrumb levels between Home and this page, e.g. [{ route: "guides", name: "Guides" }] */
  crumbs?: { route: string; name: string }[];
  /** for pages without an entry in PAGE_COPY (guides) */
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  const r = routeByKey(route);
  const copy = PAGE_COPY[route]?.[locale];
  const name = title ?? copy?.title ?? "Parlé 7";
  const trail = route === "home" ? null : [{ route: "home", name: HOME[locale] }, ...(crumbs ?? []), { route, name }];
  const nodes = [
    organization(locale),
    website(locale),
    webPage({ route, locale, name, description: description ?? copy?.description ?? "", type: pageType, crumbs: !!trail }),
    ...(trail ? [breadcrumbs(locale, trail)] : []),
    ...schema,
  ];
  return (
    <LocaleScope locale={locale} path={r[locale]}>
      <JsonLd data={graph(...(nodes as Record<string, unknown>[]))} />
      {children}
    </LocaleScope>
  );
}
