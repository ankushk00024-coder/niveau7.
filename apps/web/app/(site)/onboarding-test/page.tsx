import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OnboardingSample } from "@/components/onboarding/Sample";
import { INSTRUCTOR_DEMO } from "@/lib/demo";

export const metadata: Metadata = { title: "New onboarding, sample", robots: { index: false, follow: false } };

/** Team sample of the new onboarding. Only on the test site; the real site answers "not found". */
export default function Page() {
  if (!INSTRUCTOR_DEMO) notFound();
  return <OnboardingSample />;
}
