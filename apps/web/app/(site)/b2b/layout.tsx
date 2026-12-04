import type { Metadata } from "next";
import { B2BShell } from "@/components/b2b/B2BShell";

// The signed-in consultant console. The public page for consultants is /consultants.
export const metadata: Metadata = { title: "Consultant console", robots: { index: false, follow: false } };

export default function B2BLayout({ children }: { children: React.ReactNode }) {
  return <B2BShell>{children}</B2BShell>;
}
