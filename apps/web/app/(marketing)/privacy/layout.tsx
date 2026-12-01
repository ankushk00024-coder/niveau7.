import type { Metadata } from "next";

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'How Parlé 7 collects, uses and protects your information: what we keep, who we share it with, how long we keep it and your rights in Canada and Quebec.',
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Privacy policy | Parlé 7", description: 'How Parlé 7 collects, uses and protects your information: what we keep, who we share it with, how long we keep it and your rights in Canada and Quebec.', url: "/privacy" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
