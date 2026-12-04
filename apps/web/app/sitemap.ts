import type { MetadataRoute } from "next";
import { abs, ROUTES } from "@/lib/routes";

/**
 * Every public page in English and French, from the one route registry. lastModified is the date the page's content last
 * changed (not the build time), and each URL lists its language pair + x-default (rendered as xhtml:link).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.flatMap((r) => {
    const languages = { "en-CA": abs(r.en), "fr-CA": abs(r.fr), "x-default": abs(r.en) };
    const base = { lastModified: new Date(`${r.updated}T00:00:00Z`), priority: r.priority, alternates: { languages } };
    return [
      { url: abs(r.en), ...base },
      { url: abs(r.fr), ...base },
    ];
  });
}
