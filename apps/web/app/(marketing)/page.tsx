import type { Metadata } from "next";
import { Nav } from "@/components/marketing/Nav";
import { FrenchPoints, Hero, MobileCta, Steps } from "@/components/marketing/Hero";
import { Footer } from "@/components/marketing/Sections";
import { SignedInRedirect } from "@/components/marketing/SignedInRedirect";

export const metadata: Metadata = {
  title: { absolute: "Parlé 7 — The shortest path to NCLC 7 and Canadian PR" },
  alternates: { canonical: "/" },
};

/** Tells search engines the site's name is "Parlé 7" (shown above the result) and who runs it. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": "https://www.parle7.com/#website", name: "Parlé 7", alternateName: ["Parle 7", "Parlé7", "Parle7"], url: "https://www.parle7.com/", inLanguage: ["en-CA", "fr-CA"] },
    {
      "@type": "Organization",
      "@id": "https://www.parle7.com/#organization",
      name: "Parlé 7",
      url: "https://www.parle7.com/",
      logo: "https://www.parle7.com/icons/icon-512.png",
      email: "hello@parle7.com",
      description: "French exam preparation for TEF Canada and TCF Canada: the shortest path to NCLC 7 and Canadian PR.",
    },
  ],
};

export default function LandingPage() {
  return (
    <main className="overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <SignedInRedirect />
      <Nav tone="light" />
      <Hero />
      <Steps />
      <FrenchPoints />
      <Footer />
      <MobileCta />
    </main>
  );
}
