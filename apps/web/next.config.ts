import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

/** One home for the app: the Vercel address forwards to parle7.com so a sign-in is kept on one site (APIs/webhooks stay put). */
const CANONICAL = "https://www.parle7.com";

// `ANALYZE=true pnpm build` writes bundle reports to .next/analyze (audit F: find the large shared chunks).
const withAnalyzer = bundleAnalyzer({ enabled: process.env.ANALYZE === "true" });

// Content-Security-Policy starts in report-only (audit G): browsers report what would be blocked without blocking anything.
// Switch the key to "Content-Security-Policy" once a week of reports is clean.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://js.stripe.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com",
  "worker-src 'self' blob:",
  "frame-src https://js.stripe.com https://hooks.stripe.com https://www.youtube-nocookie.com https://player.vimeo.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const SECURITY = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }, // keeps Stripe / Google sign-in pop-ups working
  // the mic stays allowed for speaking practice on our own pages
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=(), payment=(), usb=()" },
  { key: "Content-Security-Policy-Report-Only", value: CSP },
];

// Private areas: never in search results (a second layer next to robots.txt and page metadata).
const NOINDEX = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
const PRIVATE = ["/app", "/app/:path*", "/admin/:path*", "/b2b", "/b2b/:path*", "/examiner/:path*", "/auth/:path*", "/onboarding", "/join/:path*", "/squad/:path*"];

/**
 * Instructor test site (branch `instructors-test`, or NEXT_PUBLIC_INSTRUCTOR_DEMO=1 locally): sample data in the browser only.
 * Never on for the production site. Every /api address is closed and only the instructor pages open.
 */
const DEMO = process.env.VERCEL_ENV !== "production" && (process.env.VERCEL_GIT_COMMIT_REF === "instructors-test" || process.env.NEXT_PUBLIC_INSTRUCTOR_DEMO === "1");
const go = (source: string, destination: string) => ({ source, destination, permanent: false });
const DEMO_REDIRECTS = [
  go("/", "/instructor-test"),
  go("/app", "/app/instructors"),
  go("/app/:x((?!instructors(?:/|$)).*)", "/app/instructors"),
  go("/admin", "/admin/instructors"),
  go("/admin/:x((?!instructors(?:/|$)).*)", "/admin/instructors"),
  go("/fr", "/instructor-test"),
  go("/fr/:x((?!enseigner$).*)", "/instructor-test"),
  go("/:x((?!app(?:/|$)|admin(?:/|$)|teach(?:/|$)|fr(?:/|$)|api/|instructor-test(?:/|$)|onboarding-test(?:/|$)|demo/|brand/|icons/|share/|teach/|_next/|_vercel/|.*\\..*).+)", "/instructor-test"),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_INSTRUCTOR_DEMO: DEMO ? "1" : "" },
  async rewrites() {
    return { beforeFiles: DEMO ? [{ source: "/api/:path*", destination: "/closed-on-test-site" }] : [], afterFiles: [], fallback: [] };
  },
  experimental: { globalNotFound: true },
  async redirects() {
    if (DEMO) return DEMO_REDIRECTS;
    return [
      // friendly addresses people type or old links: never a "page not found"
      ...(
        [
          ["/app/practice", "/app/train"],
          ["/practice", "/app/train"],
          ["/app/home", "/app"],
          ["/app/advent", "/app"], // the Christmas calendar (removed 2 Jan 2027)
          ["/dashboard", "/app"],
          ["/app/dashboard", "/app"],
          ["/app/profile", "/app/me"],
          ["/app/settings", "/app/me"],
          ["/app/account", "/app/me"],
          ["/app/attempts", "/app/write"],
          ["/app/sets", "/app/train"],
          ["/app/draw", "/app"],
          ["/app/speaking", "/app/speak"],
          ["/app/writing", "/app/write"],
          ["/app/listening", "/app/listen"],
          ["/app/reading", "/app/read"],
          ["/app/vocabulary", "/app/vocab"],
          ["/app/pricing", "/app/plans"],
          ["/app/mocks", "/app/mock"],
          ["/app/exam", "/app/mock"],
          ["/b2b/clients", "/b2b"],
          ["/login", "/sign-in"],
          ["/signin", "/sign-in"],
          ["/signup", "/sign-in"],
          ["/sign-up", "/sign-in"],
          ["/register", "/sign-in"],
        ] as const
      ).map(([source, destination]) => ({ source, destination, permanent: false })),
      {
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "niveau7-eight.vercel.app" }],
        destination: `${CANONICAL}/:path`,
        permanent: true, // 308: search engines merge the old address into parle7.com
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY },
      ...(DEMO ? [{ source: "/:path*", headers: NOINDEX }] : []),
      // pages and files are for this site only (Vercel's CDN otherwise adds "Access-Control-Allow-Origin: *" to static HTML);
      // API routes keep their own CORS handling
      { source: "/((?!api/).*)", headers: [{ key: "Access-Control-Allow-Origin", value: "https://www.parle7.com" }] },
      ...PRIVATE.map((source) => ({ source, headers: NOINDEX })),
      // utility pages: reachable, never in results
      ...["/status", "/sign-in"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] })),
      // for AI assistants, not for search results
      ...["/llms.txt", "/llms-full.txt"].map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: "noindex" }] })),
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ];
  },
};

export default withAnalyzer(nextConfig);
