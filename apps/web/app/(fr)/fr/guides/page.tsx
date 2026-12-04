import { GuidesIndexPage, guidesIndexMetadata } from "@/lib/content/guide-pages";

export const metadata = guidesIndexMetadata("fr");

export default function Page() {
  return <GuidesIndexPage locale="fr" />;
}
