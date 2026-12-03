import type { Metadata } from "next";

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Parlé 7 is free to start. Premium ($29 CAD/month) opens every feature; Pro ($59 CAD/month) adds full mock tests built for your level and PDF question packs. Cancel any time.',
  alternates: { canonical: "/pricing" },
  openGraph: { title: "Pricing | Parlé 7", description: 'Parlé 7 is free to start. Premium ($29 CAD/month) opens every feature; Pro ($59 CAD/month) adds full mock tests built for your level and PDF question packs. Cancel any time.', url: "/pricing" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
