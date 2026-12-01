import type { MetadataRoute } from "next";

/** The pages people should find from a search. Utility pages (status, sign-in…) are left out on purpose. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://www.parle7.com";
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/crs-calculator`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/ai-disclosure`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];
}
