import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { GUIDES, type Guide } from "@/lib/content/guides";
import { routeByKey, type Locale } from "@/lib/routes";

const fmt = (d: string, l: Locale) => new Date(`${d}T12:00:00Z`).toLocaleDateString(l === "fr" ? "fr-CA" : "en-CA", { year: "numeric", month: "long", day: "numeric" });
const T = (l: Locale) => (s: { en: string; fr: string }) => s[l];

function Crumbs({ locale, items }: { locale: Locale; items: { href?: string; name: string }[] }) {
  return (
    <nav aria-label={locale === "fr" ? "Fil d’Ariane" : "Breadcrumb"} className="text-[14px] text-white/70">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={it.name} className="flex items-center gap-1.5">
            {it.href ? (
              <Link href={it.href} className="underline-offset-4 hover:text-white hover:underline">
                {it.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-white/90">
                {it.name}
              </span>
            )}
            {i < items.length - 1 && <span aria-hidden>/</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One guide: breadcrumbs, title, date, contents, then each question with its direct answer and official source. */
export function GuideArticle({ guide, locale }: { guide: Guide; locale: Locale }) {
  const t = T(locale);
  const r = routeByKey(guide.route);
  const home = routeByKey("home")[locale];
  const index = routeByKey("guides")[locale];
  const others = GUIDES.filter((g) => g.route !== guide.route);
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <header className="bg-ink-900 text-white">
        <div className="mx-auto max-w-3xl px-4 pb-12 pt-32 sm:px-6 sm:pb-14 sm:pt-40">
          <Crumbs locale={locale} items={[{ href: home, name: t({ en: "Home", fr: "Accueil" }) }, { href: index, name: "Guides" }, { name: t(guide.title) }]} />
          <h1 className="mt-5 text-[clamp(2rem,5.5vw,3.3rem)] font-bold leading-[1.06] tracking-[-0.03em]">{t(guide.title)}</h1>
          <p className="mt-4 text-[18px] leading-relaxed text-white/80">{t(guide.intro)}</p>
          <p className="mt-5 text-[14px] text-white/65">
            {t({ en: "By the Parlé 7 team · Updated", fr: "Par l’équipe Parlé 7 · Mis à jour le" })} <time dateTime={r.updated}>{fmt(r.updated, locale)}</time>
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <nav aria-labelledby="toc" className="rounded-[22px] bg-white p-6 ring-1 ring-navy/[0.06]">
          <h2 id="toc" className="text-[1.05rem] font-bold text-navy">
            {t({ en: "In this guide", fr: "Dans ce guide" })}
          </h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15.5px] text-navy">
            {guide.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="underline-offset-4 hover:underline">
                  {t(s.q)}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-10 space-y-10">
          {guide.sections.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="text-[1.5rem] font-bold leading-snug tracking-[-0.01em] text-navy">{t(s.q)}</h2>
              <p className="mt-3 text-[17px] font-semibold leading-relaxed text-navy" data-testid="direct-answer">
                {t(s.answer)}
              </p>
              {s.more && <p className="mt-3 text-[16px] leading-relaxed text-slate-ink">{t(s.more)}</p>}
              <p className="mt-3 text-[14px] text-slate-ink">
                {t({ en: "Source:", fr: "Source :" })}{" "}
                <a href={s.source.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-semibold text-navy underline underline-offset-4">
                  {t(s.source.label)} <ExternalLink size={12} aria-hidden />
                </a>
              </p>
            </section>
          ))}
        </div>

        <aside className="mt-14 rounded-[24px] bg-ink-900 p-7 text-white">
          <h2 className="text-[1.3rem] font-bold">{t({ en: "Find your level in 2 minutes", fr: "Trouvez votre niveau en 2 minutes" })}</h2>
          <p className="mt-2 text-[15.5px] leading-relaxed text-white/75">
            {t({
              en: "Parlé 7 checks your French, then trains the skill that holds your score back with an AI examiner. Free to start.",
              fr: "Parlé 7 évalue votre français, puis entraîne la compétence qui freine votre score avec un examinateur IA. Gratuit pour commencer.",
            })}
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link href="/sign-in?mode=signup" className="inline-flex h-12 items-center justify-center rounded-full bg-maple px-6 text-[16px] font-bold text-white transition hover:bg-[#a10e15]">
              {t({ en: "Start free", fr: "Commencer gratuitement" })}
            </Link>
            <Link href={routeByKey("crs")[locale]} className="inline-flex h-12 items-center justify-center rounded-full border-2 border-white/30 px-6 text-[16px] font-bold text-white transition-colors hover:border-white/60">
              {t({ en: "Try the CRS calculator", fr: "Essayer le calculateur CRS" })}
            </Link>
          </div>
        </aside>

        <section className="mt-14" aria-labelledby="more-guides">
          <h2 id="more-guides" className="text-[1.3rem] font-bold text-navy">
            {t({ en: "More guides", fr: "Autres guides" })}
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {others.map((g) => (
              <li key={g.route}>
                <Link href={routeByKey(g.route)[locale]} className="flex h-full items-start justify-between gap-3 rounded-[20px] bg-white p-5 text-[16px] font-semibold text-navy ring-1 ring-navy/[0.06] transition hover:ring-navy/20">
                  {t(g.title)} <ArrowRight size={18} className="mt-1 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <Footer />
    </main>
  );
}

/** Guides index. */
export function GuideIndex({ locale }: { locale: Locale }) {
  const t = T(locale);
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <header className="bg-ink-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-32 sm:px-6 sm:pb-14 sm:pt-40">
          <Crumbs locale={locale} items={[{ href: routeByKey("home")[locale], name: t({ en: "Home", fr: "Accueil" }) }, { name: "Guides" }]} />
          <h1 className="mt-5 max-w-3xl text-[clamp(2.2rem,6vw,4rem)] font-bold leading-[1.04] tracking-[-0.035em]">
            {t({ en: "French for Canadian immigration, explained", fr: "Le français pour l’immigration au Canada, expliqué" })}
          </h1>
          <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-white/80">
            {t({
              en: "Short, plain-language answers on NCLC 7, TEF Canada, TCF Canada and the CRS points French can add, with links to the official sources.",
              fr: "Des réponses courtes et claires sur le NCLC 7, le TEF Canada, le TCF Canada et les points CRS du français, avec les sources officielles.",
            })}
          </p>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <ul className="grid gap-4 md:grid-cols-3">
          {GUIDES.map((g) => (
            <li key={g.route}>
              <Link href={routeByKey(g.route)[locale]} className="flex h-full flex-col rounded-[24px] bg-white p-6 ring-1 ring-navy/[0.06] transition hover:ring-navy/20">
                <h2 className="text-[1.2rem] font-bold leading-snug text-navy">{t(g.title)}</h2>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-slate-ink">{t(g.description)}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold text-maple">
                  {t({ en: "Read the guide", fr: "Lire le guide" })} <ArrowRight size={16} aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <Footer />
    </main>
  );
}
