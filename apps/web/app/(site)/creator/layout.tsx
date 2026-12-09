import { buildMetadata } from "@/lib/seo";

// A creator's private dashboard (opened from the link in their e-mail): never indexed, never cached.
export const metadata = buildMetadata({
  locale: "en",
  path: "/creator",
  title: "Creator dashboard",
  description: "Your Parlé 7 creator dashboard: clicks, sign-ups, payers and commission from your link.",
  noindex: true,
});

export default function CreatorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
