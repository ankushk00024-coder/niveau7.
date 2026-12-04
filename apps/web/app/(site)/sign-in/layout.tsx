import { buildMetadata } from "@/lib/seo";

// Crawlable (so search engines can see the noindex) but never indexed: brand searches should land on the home page.
export const metadata = buildMetadata({
  locale: "en",
  path: "/sign-in",
  title: "Sign in",
  description: "Sign in to Parlé 7 with Google or your e-mail to continue your TEF Canada and TCF Canada practice.",
  noindex: true,
});

export default function SignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
