import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { INSTRUCTOR_DEMO } from "@/lib/demo";
import { DemoMail } from "@/components/instructors/DemoMail";

export const metadata: Metadata = { title: "Test mailbox", robots: { index: false, follow: false } };

export default function TestMailPage() {
  if (!INSTRUCTOR_DEMO) notFound();
  return <DemoMail />;
}
