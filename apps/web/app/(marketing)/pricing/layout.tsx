import type { Metadata } from "next";

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Parlé 7 is free to start. Premium unlocks the AI speaking examiner, practice exams, pronunciation and more for $29 CAD a month. Cancel any time.',
  alternates: { canonical: "/pricing" },
  openGraph: { title: "Pricing | Parlé 7", description: 'Parlé 7 is free to start. Premium unlocks the AI speaking examiner, practice exams, pronunciation and more for $29 CAD a month. Cancel any time.', url: "/pricing" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
