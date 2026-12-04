import { GuidesIndexPage, guidesIndexMetadata } from "@/lib/content/guide-pages";

export const metadata = guidesIndexMetadata("en");

export default function Page() {
  return <GuidesIndexPage locale="en" />;
}
