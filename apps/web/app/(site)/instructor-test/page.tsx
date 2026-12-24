import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { DemoHub } from "@/components/instructors/DemoHub";

export const metadata: Metadata = { title: "Instructor test site", robots: { index: false, follow: false } };

/** Start page of the instructor test site; doesn't exist on the real one. */
export default function InstructorTestPage() {
  if (!INSTRUCTOR_DEMO) notFound();
  return <DemoHub />;
}
