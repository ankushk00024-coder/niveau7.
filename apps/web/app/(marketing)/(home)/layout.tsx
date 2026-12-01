import type { Metadata } from "next";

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

/** Home page only: full headline, canonical URL and the site-name data search engines read. */
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      {children}
    </>
  );
}
