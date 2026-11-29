"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { PREMIUM_FEATURES } from "@/components/billing/Paywall";
import { useI18n } from "@/lib/i18n";
import { DEFAULT_PLAN, formatPrice, PLANS } from "@/lib/billing/catalog";

const PLAN = PLANS[DEFAULT_PLAN];

export default function PricingPage() {
  const { t, locale } = useI18n();
  const price = formatPrice(PLAN.amount, PLAN.currency, locale);
  const free = [
    { en: "Writing practice with corrections", fr: "Pratique de l’écrit avec corrections" },
    { en: "Listening practice with Canadian accents", fr: "Pratique de l’écoute, accents canadiens" },
    { en: "CRS calculator and score translator", fr: "Calculateur SCG et traducteur de scores" },
    { en: "One free try of every Premium feature", fr: "Un essai gratuit de chaque fonction Premium" },
  ];
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="bg-ink-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-32 sm:px-6 sm:pb-20 sm:pt-40">
          <h1 className="font-display max-w-3xl text-[clamp(2.4rem,7vw,4.75rem)] leading-[1] tracking-[-0.035em]">
            {t({ en: "One plan. Everything you need for NCLC 7.", fr: "Un seul forfait. Tout pour atteindre le NCLC 7." })}
          </h1>
          <div className="mt-10 h-2 w-24 rounded-full bg-maple-400" aria-hidden />
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-[1fr_1.2fr] md:py-20">
        <div className="rounded-[28px] p-7 ring-1 ring-navy/[0.1] sm:p-9">
          <h2 className="font-display text-[1.6rem] text-ink">{t({ en: "Free", fr: "Gratuit" })}</h2>
          <p className="font-display mt-4 text-[3rem] leading-none text-ink">{formatPrice(0, "cad", locale)}</p>
          <p className="mt-1 text-[15px] text-slate-ink">{t({ en: "for as long as you like", fr: "aussi longtemps que vous voulez" })}</p>
          <ul className="mt-7 space-y-3">
            {free.map((f) => (
              <li key={f.en} className="flex gap-3 text-[16px] leading-snug text-ink">
                <Check size={19} className="mt-0.5 shrink-0 text-navy-600" aria-hidden /> {t(f)}
              </li>
            ))}
          </ul>
          <Link href="/sign-in?mode=signup" className="mt-8 inline-flex h-14 w-full items-center justify-center rounded-full border-2 border-ink-900 text-[17px] font-bold text-ink-900 transition-colors hover:bg-ink-900 hover:text-white">
            {t({ en: "Start free", fr: "Commencer gratuitement" })}
          </Link>
        </div>

        <div className="rounded-[28px] bg-ink-900 p-7 text-white sm:p-9" data-testid="premium-card">
          <h2 className="font-display text-[1.6rem]">Premium</h2>
          <p className="mt-4">
            <span className="font-display text-[3.5rem] leading-none">{price}</span>{" "}
            <span className="text-[17px] text-white/75">{t({ en: "CAD a month", fr: "CAD par mois" })}</span>
          </p>
          <p className="mt-1 text-[15px] text-white/70">{t({ en: "Renews monthly. Cancel any time.", fr: "Renouvelé chaque mois. Annulable à tout moment." })}</p>
          <ul className="mt-7 space-y-3">
            {PREMIUM_FEATURES.map((f) => (
              <li key={f.en} className="flex gap-3 text-[16px] leading-snug">
                <Check size={19} className="mt-0.5 shrink-0 text-maple-300" aria-hidden /> {t(f)}
              </li>
            ))}
          </ul>
          <Link href="/sign-in?mode=signup&next=%2Fapp%2Fbilling" className="mt-8 inline-flex h-14 w-full items-center justify-center rounded-full bg-maple-400 text-[19px] font-bold text-white transition-colors hover:bg-maple">
            {t({ en: "Get Premium", fr: "Passer à Premium" })}
          </Link>
          <p className="mt-4 text-[14px] leading-relaxed text-white/65">
            {t({ en: "Pay by card, Apple Pay or Google Pay through Stripe. No tax added.", fr: "Paiement par carte, Apple Pay ou Google Pay via Stripe. Aucune taxe ajoutée." })}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
        <h2 className="font-display text-[1.7rem] text-ink">{t({ en: "Fair by design", fr: "Équitable par principe" })}</h2>
        <p className="mt-3 text-[17px] leading-relaxed text-slate-ink">
          {t({
            en: "Cancel from your account in two taps. You keep Premium until the end of the month you paid for, and we never charge to see your own data.",
            fr: "Annulez depuis votre compte en deux gestes. Vous gardez Premium jusqu’à la fin du mois payé, et l’accès à vos propres données ne coûte jamais rien.",
          })}
        </p>
      </section>
      <Footer />
    </main>
  );
}
