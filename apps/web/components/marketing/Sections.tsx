"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";

/** Site footer: logo, plain links, the not-advice disclaimer with the RCIC registry. */
export function Footer() {
  const { t, lp } = useI18n();
  const links = [
    { href: "/crs-calculator", label: t({ en: "CRS calculator", fr: "Calculateur SCG" }) },
    { href: "/pricing", label: t({ en: "Pricing", fr: "Tarifs" }) },
    { href: "/accuracy", label: t({ en: "Accuracy report", fr: "Rapport de précision" }) },
    { href: "/results", label: t({ en: "Results", fr: "Résultats" }) },
    { href: "/consultants", label: t({ en: "For consultants", fr: "Pour les consultants" }) },
    { href: "/guides", label: t({ en: "Guides", fr: "Guides" }) },
    { href: "/privacy", label: t({ en: "Privacy", fr: "Confidentialité" }) },
    { href: "/terms", label: t({ en: "Terms", fr: "Conditions" }) },
    { href: "/ai-disclosure", label: t({ en: "AI disclosure", fr: "Divulgation IA" }) },
    { href: "/status", label: t({ en: "Status", fr: "État du service" }) },
  ];
  return (
    <footer className="bg-ink text-white/70">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <Logo dark />
          <ul className="flex max-w-xl flex-wrap gap-x-6 gap-y-3 text-[15px] font-semibold md:justify-end">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={lp(l.href)} className="transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-12 max-w-3xl text-[14px] leading-relaxed text-white/65">
          {t({
            en: "Parlé 7 is not affiliated with IRCC, CCI Paris Île-de-France or France Éducation international. CRS and booking tools are informational and are not immigration advice. ",
            fr: "Parlé 7 n’est affilié ni à IRCC, ni à la CCI Paris Île-de-France, ni à France Éducation international. Les outils SCG et de réservation sont indicatifs et ne constituent pas un conseil en immigration. ",
          })}
          <a href="https://college-ic.ca/protecting-the-public/find-an-immigration-consultant" target="_blank" rel="noreferrer" className="text-white underline underline-offset-4">
            {t({ en: "Find a licensed consultant (RCIC)", fr: "Trouver un consultant agréé (CRIC)" })}
          </a>
        </p>
        <p className="mt-6 text-[13px] text-white/55">© {new Date().getFullYear()} Parlé 7</p>
      </div>
    </footer>
  );
}
