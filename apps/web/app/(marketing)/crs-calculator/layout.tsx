import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CRS calculator: French points",
  description: 'Free CRS calculator: see how many Express Entry points NCLC 7 in French can add to your score, and what it takes to get there.',
  alternates: { canonical: "/crs-calculator" },
  openGraph: { title: "CRS calculator: French points | Parlé 7", description: 'Free CRS calculator: see how many Express Entry points NCLC 7 in French can add to your score, and what it takes to get there.', url: "/crs-calculator" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
