import { notFound } from "next/navigation";
import { GuideArticle, GuideIndex } from "@/components/guides/GuideViews";
import { PublicPage } from "@/components/seo/PublicPage";
import { GUIDES } from "@/lib/content/guides";
import { routeByKey, type Locale } from "@/lib/routes";
import { article, faq } from "@/lib/schema";
import { buildMetadata } from "@/lib/seo";
import { pageMetadata } from "@/lib/seo-pages";

/** Shared by the English (/guides/…) and French (/fr/guides/…) routes. */
const slugOf = (route: string, l: Locale) => routeByKey(route)[l].split("/").pop()!;
const find = (slug: string, l: Locale) => GUIDES.find((g) => slugOf(g.route, l) === slug) ?? null;

export const guideParams = (l: Locale) => GUIDES.map((g) => ({ slug: slugOf(g.route, l) }));

export function guideMetadata(slug: string, l: Locale) {
  const g = find(slug, l);
  if (!g) return {};
  return buildMetadata({ locale: l, route: g.route, title: g.title[l], description: g.description[l], ogType: "article" });
}

export function GuidePage({ slug, locale }: { slug: string; locale: Locale }) {
  const g = find(slug, locale);
  if (!g) notFound();
  const schema = [
    article({ route: g.route, locale, headline: g.title[locale], description: g.description[locale], published: g.published, about: g.about }),
    faq(g.sections.map((s) => ({ q: s.q[locale], a: s.answer[locale] })), `${routeByKey(g.route)[locale]}#faq`),
  ];
  return (
    <PublicPage route={g.route} locale={locale} schema={schema} crumbs={[{ route: "guides", name: "Guides" }]} title={g.title[locale]} description={g.description[locale]}>
      <GuideArticle guide={g} locale={locale} />
    </PublicPage>
  );
}

export const guidesIndexMetadata = (l: Locale) => pageMetadata("guides", l);

export function GuidesIndexPage({ locale }: { locale: Locale }) {
  return (
    <PublicPage route="guides" locale={locale} pageType="CollectionPage">
      <GuideIndex locale={locale} />
    </PublicPage>
  );
}
