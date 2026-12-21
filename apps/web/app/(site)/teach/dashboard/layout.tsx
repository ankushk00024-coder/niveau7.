import { buildMetadata } from "@/lib/seo";

// An instructor's private dashboard (opened from the link the Parlé 7 team sent): never indexed, never cached.
export const metadata = buildMetadata({
  locale: "en",
  path: "/teach/dashboard",
  title: "Instructor dashboard",
  description: "Your Parlé 7 instructor dashboard: learners, conversations, live sessions and notes.",
  noindex: true,
});

export default function TeachDashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
