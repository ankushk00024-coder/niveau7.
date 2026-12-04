# SEO, AEO and GEO: how parle7.com is set up

Source: *Technical SEO · AEO · GEO audit, parle7.com, 4 December 2026* (49/100). This file maps every finding to the code
that fixes it and to how it was verified. Keep it current when you add a public page.

## How the public site works

| Piece | Where |
|---|---|
| Route registry: every public page with its English and French URL and its real `updated` date | `apps/web/lib/routes.ts` |
| One metadata builder (title, description, canonical, hreflang + x-default, robots, Open Graph with image/type/locale, Twitter) | `apps/web/lib/seo.ts` |
| Titles and descriptions for each page in EN + FR (≤ 155 characters, unit-tested) | `apps/web/lib/seo-pages.ts` |
| JSON-LD builders: Organization, WebSite, WebPage, BreadcrumbList, SoftwareApplication + offers, FAQPage, WebApplication, Article/Report | `apps/web/lib/schema.ts`, `components/seo/JsonLd.tsx` |
| Page wrapper: fixes the language from the URL and prints one `@graph` per page | `apps/web/components/seo/PublicPage.tsx` |
| Answer blocks (question heading, ≤ 60-word answer, official source, visible date) | `apps/web/components/seo/AnswerBlock.tsx` |
| Guides (EN `/guides/…`, FR `/fr/guides/…`), Article + FAQ schema, breadcrumbs, contents | `lib/content/guides.ts`, `lib/content/guide-pages.tsx`, `components/guides/GuideViews.tsx` |
| Two root layouts: English (`lang="en-CA"`, all of `app/(site)`) and French (`lang="fr-CA"`, `app/(fr)/fr/…`) | `app/(site)/layout.tsx`, `app/(fr)/layout.tsx` |
| Page bodies shared by both languages | `components/marketing/pages/*.tsx` |
| robots.txt, sitemap.xml, llms.txt, llms-full.txt, social images | `app/robots.ts`, `app/sitemap.ts`, `app/llms*.txt/route.ts`, `app/og/[slug]/route.tsx` |
| Headers (security, CSP report-only, X-Robots-Tag for private areas) | `apps/web/next.config.ts` |
| Lower-case redirect for public URLs | `apps/web/middleware.ts` |
| IndexNow key + ping after each production deploy | `public/<key>.txt`, `scripts/indexnow.mjs`, `.github/workflows/indexnow.yml` |

**Adding a public page:** add it to `ROUTES` (both URLs + date), add its copy to `PAGE_COPY`, put the body in
`components/marketing/pages/`, and create the two thin route files (`app/(site)/(marketing)/<en>/page.tsx` and
`app/(fr)/fr/<fr>/page.tsx`) that call `pageMetadata()` and wrap the body in `<PublicPage>`. Use `lp("/path")` from
`useI18n()` for internal links so French pages link to French pages. Bump `updated` when the content really changes.

**Language rules:** the URL decides the language of a public page (never device storage or Accept-Language, so crawlers
always get the page they asked for). The EN/FR switch is two real links. Visiting a French page remembers "fr" for the app;
someone who chose French and opens an English public page is sent to the French one (people only, crawlers keep no storage).
The learner app keeps its in-place language switch.

## Audit checklist

| # | Finding | Fix | Verified |
|---|---|---|---|
| A1 | French only in the browser | `/fr/…` pages server-rendered in French with `lang="fr-CA"`; switch = links; French metadata, OG locale, JSON-LD `inLanguage` | No-JS crawl of 26 pages: correct `lang` and French H1/text; browser test 11/11 |
| A2 | No hreflang | Every registered page: `en-CA`, `fr-CA`, `x-default`, reciprocal; same alternates in the sitemap (`xhtml:link`) | `seo.test.ts`; raw HTML + sitemap |
| B1 | 5 routes inherit the home metadata | Own title/description/canonical for accuracy, results, consultants, status, sign-in (sign-in `noindex, follow`) | curl of every route |
| B2 | Inner pages lose og:image/type/locale | Helper re-declares all OG fields; route images `/og/pricing`, `/og/crs`, `/og/accuracy` (+ `-fr`) | curl: 1 `og:image` per page |
| B3 | Title/description length | Home 140 chars, pricing title "Pricing: TEF & TCF Canada Prep from $0"; template `%s \| Parlé 7` | unit test (≤ 155) |
| B4 | H1 run-on, hero hidden until JS | Real space between the two lines; words render in place, CSS-only keyframes under `prefers-reduced-motion: no-preference`; same for every public H1 | No-JS check: H1 visible on all 26 pages |
| B5 | Canonical ≠ sitemap | One form everywhere: `https://www.parle7.com` (what Next.js prints) | unit test + curl |
| C1 | /b2b blocked + client-rendered | Public, server-rendered `/consultants` (+ `/fr/consultants`) in the footer and sitemap; the console stays private at `/b2b` (noindex + robots) | curl |
| C2 | Sitemap incomplete, lastmod = build time | 26 URLs (13 EN + 13 FR) from the registry, real dates, alternates | `seo.test.ts` |
| C3 | Sign-in/app crawlable | Sign-in `noindex, follow` + canonical (not in robots); `X-Robots-Tag: noindex, nofollow` on /app, /admin, /b2b, /examiner, /auth, /onboarding, /join, /squad | curl -I |
| C4 | Host line, no AI group | No Host; one group for all bots + one explicit AI search/assistant group | robots.txt |
| D1 | Schema only on home, thin | Site graph on every public page; SoftwareApplication + 3 offers (0/29/59 CAD) on home + pricing; FAQPage on pricing, CRS, consultants, guides; WebApplication on CRS; Report on accuracy; Article on guides; breadcrumbs. No Review/AggregateRating on our own product | JSON parse of every page's JSON-LD |
| E1 | No llms.txt | `/llms.txt` + `/llms-full.txt` (EN + FR), built from the same data as the pages | curl 200 text/plain |
| E2 | Brand entity | `alternateName` incl. "Niveau 7"; descriptor "Parlé 7, French exam prep for TEF & TCF Canada" in titles; `sameAs`/founder read from env (see below) | schema test |
| E3 | Answer-ready structure | `AnswerList` + 3 guides in EN/FR with sources (canada.ca, CCI Paris, France Éducation international) and dates | No-JS check |
| E4 | AI crawlers at the edge | robots allows them; Vercel firewall: see manual steps | manual |
| E5 | Bing / IndexNow | Key file + `scripts/indexnow.mjs` + GitHub Action after production deploys; Bing verification via env | key file 200 |
| F | Performance | Hero CSS-only (Speed Index); the 450 KB data layer (chunk `8636-*`) now loads lazily, so public pages went from ~430 KB to ~185–205 KB first-load JS; modern browserslist; `ANALYZE=true` bundle reports; Vercel Speed Insights | build output |
| G | Security headers/files | HSTS 2 years + includeSubDomains + preload; COOP same-origin-allow-popups; CSP in report-only; security.txt; lower-case redirect | curl -I |

Not adopted on purpose: `experimental.inlineCss`. The site has one 139 KB Tailwind stylesheet (≈ 20 KB gzipped) shared by
every page; inlining it would add that weight to every HTML response and lose the shared cache. Re-test with PageSpeed if
Speed Index stays above 3.4 s.

## Manual steps (accounts the code can't reach)

1. **Google Search Console**: verify `parle7.com` as a Domain property (DNS TXT in Vercel), or set
   `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in Vercel. Submit `https://www.parle7.com/sitemap.xml`. URL Inspection → Request
   indexing for `/`, `/fr`, `/pricing`, `/accuracy`, `/results` to replace the old "Niveau 7" snippets.
2. **Bing Webmaster Tools**: import from Search Console (or set `NEXT_PUBLIC_BING_SITE_VERIFICATION`); IndexNow is already wired.
3. **Vercel → Firewall → Bot Management**: keep "AI Bots" on *Log* (not Deny/Challenge). Test:
   `curl -A "GPTBot" -I https://www.parle7.com/` (and OAI-SearchBot, ClaudeBot, PerplexityBot, Googlebot, Bingbot): all 200.
4. **Vercel → Speed Insights**: enable it for the project (the `<SpeedInsights />` component is already in both layouts).
5. **Brand profiles**: when official profiles exist, set `NEXT_PUBLIC_SAME_AS` (comma-separated https URLs) and, if wanted,
   `NEXT_PUBLIC_FOUNDER_NAME` in Vercel; they flow into the Organization schema.
6. **HSTS preload**: after a week without HTTPS issues on any subdomain, submit at hstspreload.org.
7. **CSP**: after a week of clean reports in the browser console, rename `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy` in `next.config.ts`.
8. **Monthly**: Search Console Performance by country (Canada) and by query language; Vercel logs by AI user agent; ask
   ChatGPT, Perplexity, Gemini and Copilot (EN + FR) "best app to prepare for TEF Canada" and note whether Parlé 7 is cited.

## Acceptance tests (run after each release, against production)

```bash
curl -s https://www.parle7.com/fr | grep -Eo '<html lang="[^"]+"'
curl -s https://www.parle7.com/ | grep -Eio 'hreflang="[^"]+" href="[^"]+"'
for p in / /pricing /crs-calculator /accuracy /results /consultants /ai-disclosure; do echo "$p"; curl -s "https://www.parle7.com$p" | grep -Eo '<title>[^<]+|rel="canonical" href="[^"]+"'; done
curl -s https://www.parle7.com/pricing | grep -c 'og:image"'
curl -s https://www.parle7.com/sign-in | grep -Eo 'name="robots" content="[^"]+"'
curl -sI https://www.parle7.com/app/ | grep -i x-robots-tag
curl -s https://www.parle7.com/sitemap.xml | grep -c '<loc>'
curl -sI https://www.parle7.com/llms.txt | head -1
curl -sI https://www.parle7.com/ | grep -Ei 'strict-transport|content-security|cross-origin-opener'
```
