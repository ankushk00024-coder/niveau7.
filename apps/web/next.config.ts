import type { NextConfig } from "next";

/** One home for the app: the Vercel address forwards to parle7.com so a sign-in is kept on one site (APIs/webhooks stay put). */
const CANONICAL = "https://www.parle7.com";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "niveau7-eight.vercel.app" }],
        destination: `${CANONICAL}/:path`,
        permanent: true, // 308: search engines merge the old address into parle7.com
      },
    ];
  },
  // utility pages stay reachable but out of search results (they showed up as extra, confusing links)
  async headers() {
    return [
      ...["/status", "/accuracy", "/results", "/sign-in"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] })),
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default nextConfig;
