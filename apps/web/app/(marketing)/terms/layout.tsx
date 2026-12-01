import type { Metadata } from "next";

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'The terms for using Parlé 7, the TEF Canada and TCF Canada practice app: free features, Premium at $29 CAD a month, cancellation, refunds and fair use.',
  alternates: { canonical: "/terms" },
  openGraph: { title: "Terms of use | Parlé 7", description: 'The terms for using Parlé 7, the TEF Canada and TCF Canada practice app: free features, Premium at $29 CAD a month, cancellation, refunds and fair use.', url: "/terms" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
