/**
 * llms.txt / llms-full.txt (audit E1): a plain Markdown map of what Parlé 7 is and which pages to trust, in English and French,
 * built from the same data as the pages (route registry, plan lists, FAQs, guides) so it never drifts from the site.
 */
import { PRICING_FAQ } from "@/lib/billing/faq";
import { FREE_LIST, PREMIUM_LIST, PRO_LIST } from "@/lib/billing/plans-copy";
import { CONSULTANT_FAQ } from "./consultants";
import { CRS_FAQ } from "./crs-faq";
import { GUIDES } from "./guides";
import { abs, routeByKey } from "@/lib/routes";

const u = (key: string, l: "en" | "fr" = "en") => abs(routeByKey(key)[l]);

export function llmsTxt(): string {
  return `# Parlé 7

> Parlé 7 (parle7.com) is an AI exam coach for TEF Canada and TCF Canada, the French tests used for Canadian immigration.
> It finds your current level, trains the skill that holds your score back (speaking with an AI examiner, writing, listening
> and reading) and tells you when you are likely to reach NCLC 7. Formerly called Niveau 7. Available in English and French.
> Not affiliated with IRCC, CCI Paris Île-de-France or France Éducation international.

## Key pages
- [Home](${u("home")}): what Parlé 7 does and how it works
- [CRS calculator](${u("crs")}): free estimate of the Express Entry points French can add
- [Pricing](${u("pricing")}): Free; Premium $29 CAD/month, $69 for 3 months or $99 for a year; Pro $59 CAD/month
- [Accuracy report](${u("accuracy")}): how AI scores compare with certified examiners, with limitations
- [Verified results](${u("results")}): learner results checked against their certificates
- [How we use AI](${u("ai")})
- [For immigration consultants](${u("consultants")})

## Guides
${GUIDES.map((g) => `- [${g.title.en}](${u(g.route)}): ${g.description.en}`).join("\n")}

## En français
- [Accueil](${u("home", "fr")})
- [Calculateur CRS](${u("crs", "fr")})
- [Tarifs](${u("pricing", "fr")})
- [Rapport de précision](${u("accuracy", "fr")})
- [Pour les consultants](${u("consultants", "fr")})
- [Guides](${u("guides", "fr")})

## Full text
- [llms-full.txt](${abs("/llms-full.txt")}): pricing, CRS rules, guides and FAQs in full

## Contact
- hello@parle7.com
`;
}

const list = (xs: { en: string }[]) => xs.map((x) => `- ${x.en}`).join("\n");
const qa = (xs: { q: { en: string }; a: { en: string } }[]) => xs.map((x) => `### ${x.q.en}\n${x.a.en}`).join("\n\n");
const qaFr = (xs: { q: { fr: string }; a: { fr: string } }[]) => xs.map((x) => `### ${x.q.fr}\n${x.a.fr}`).join("\n\n");

export function llmsFullTxt(): string {
  return `${llmsTxt()}
---

# Pricing (${u("pricing")})
Prices in Canadian dollars, billed through Stripe for a month, 3 months or a year. Cancel any time.

## Free ($0)
${list(FREE_LIST)}

## Premium ($29 CAD/month, $69 for 3 months or $99 for a year)
${list(PREMIUM_LIST)}

## Pro ($59 CAD/month): everything in Premium, plus
${list(PRO_LIST)}

## Pricing questions
${qa(PRICING_FAQ)}

# CRS points for French (${u("crs")})
${qa(CRS_FAQ)}

# How Parlé 7 uses AI (${u("ai")})
- Writing and speaking feedback and the AI examiner use Google Gemini models; a rule-based checker gives a second opinion.
- Every score shows an uncertainty range and is labelled a beta estimate until each skill has 150 examiner-marked samples.
- Scores are compared with certified examiners and learners' real TEF/TCF Canada results, checked for bias by first language,
  and the numbers are published in the accuracy report (${u("accuracy")}).
- No automated decision in Parlé 7 affects anyone's legal rights. CRS tools are informational, not immigration advice.

# For immigration consultants (${u("consultants")})
${qa(CONSULTANT_FAQ)}

# Guides
${GUIDES.map((g) => `## ${g.title.en} (${u(g.route)})\n${g.intro.en}\n\n${g.sections.map((s) => `### ${s.q.en}\n${s.answer.en}${s.more ? `\n\n${s.more.en}` : ""}\n\nSource: ${s.source.url}`).join("\n\n")}`).join("\n\n")}

---

# En français

## Questions sur les tarifs (${u("pricing", "fr")})
${qaFr(PRICING_FAQ)}

## Le français et le score CRS (${u("crs", "fr")})
${qaFr(CRS_FAQ)}

## Guides
${GUIDES.map((g) => `### ${g.title.fr} (${u(g.route, "fr")})\n${g.intro.fr}\n\n${g.sections.map((s) => `#### ${s.q.fr}\n${s.answer.fr}`).join("\n\n")}`).join("\n\n")}
`;
}
