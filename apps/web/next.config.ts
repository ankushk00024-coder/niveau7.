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
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
