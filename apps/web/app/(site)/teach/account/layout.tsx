import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({ locale: "en", path: "/teach/account", title: "Instructor account", description: "For Parlé 7 instructors.", noindex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
