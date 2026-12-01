import type { Metadata } from "next";

export const metadata: Metadata = {
  title: 'How we use AI',
  description: "How Parlé 7 uses AI to score TEF and TCF Canada practice, what it can and can't do, and how we check its accuracy.",
  alternates: { canonical: "/ai-disclosure" },
  openGraph: { title: "How we use AI | Parlé 7", description: "How Parlé 7 uses AI to score TEF and TCF Canada practice, what it can and can't do, and how we check its accuracy.", url: "/ai-disclosure" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
