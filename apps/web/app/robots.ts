import type { MetadataRoute } from "next";

/** Only the public site is for search engines; the learner app, staff tools and APIs are private. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app/", "/admin/", "/api/", "/auth/", "/examiner/", "/b2b/", "/onboarding", "/join/", "/squad/"] }],
    sitemap: "https://www.parle7.com/sitemap.xml",
    host: "https://www.parle7.com",
  };
}
