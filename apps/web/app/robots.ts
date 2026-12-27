import type { MetadataRoute } from "next";
import { SITE } from "@/lib/routes";

// Private areas: the learner app, staff tools, consultant console, APIs and sign-in flows. /sign-in is NOT listed: it stays
// crawlable so search engines can read its noindex. The public consultant page is /consultants (the console is /b2b).
const PRIVATE = ["/app/", "/admin/", "/api/", "/auth/", "/examiner/", "/b2b/", "/onboarding", "/join/", "/squad/", "/r/", "/creator", "/teach/dashboard", "/teach/account", "/teach/sign-in"];

// AI search engines and assistants (live answers) plus AI model crawlers. Allowing both is a deliberate choice so assistants
// can describe and recommend Parlé 7. To opt out of model training only, give GPTBot, ClaudeBot, Google-Extended,
// Applebot-Extended and CCBot their own group with disallow: "/".
const AI_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "Claude-SearchBot",
  "Claude-User",
  "ClaudeBot",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  "Bingbot",
  "meta-externalagent",
  "DuckAssistBot",
  "MistralAI-User",
  "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      { userAgent: AI_BOTS, allow: ["/", "/llms.txt", "/llms-full.txt"], disallow: PRIVATE },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
