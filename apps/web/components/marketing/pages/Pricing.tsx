"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { NewYearNote } from "@/components/marketing/NewYearNote";
import { ReferralBanner } from "@/components/referral/ReferralBanner";
import { Footer } from "@/components/marketing/Sections";
import { PlanCards } from "@/components/billing/PlanCards";
import { PlanCompare } from "@/components/billing/PlanCompare";
import { PlanFaq } from "@/components/billing/PlanFaq";
import { FREE_LIST } from "@/lib/billing/plans-copy";
import { useI18n } from "@/lib/i18n";

export default function PricingPage() {
  const { t, lp } = useI18n();
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <ReferralBanner />
      <section className="bg-ink-900 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-32 sm:px-6 sm:pb-16 sm:pt-40">
          <h1 className="max-w-3xl text-[clamp(2.3rem,6.5vw,4.25rem)] font-bold leading-[1.02] tracking-[-0.035em]">
            {t({ en: "Two plans. Start free.", fr: "Deux forfaits. Commencez gratuitement." })}
          </h1>
          <p className="mt-5 max-w-2xl text-[18px] leading-relaxed text-white/80">
            {t({
              en: "Premium opens every feature on your way to NCLC 7. Pro adds full mock tests built for your level and PDF question packs for exam month.",
              fr: "Premium ouvre toutes les fonctions jusqu’au NCLC 7. Pro ajoute les examens blancs complets à votre niveau et les recueils PDF pour le mois de l’examen.",
            })}
          </p>
        </div>
      </section>

      <NewYearNote />
      <section className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-14" aria-label={t({ en: "Plans", fr: "Forfaits" })}>
        <PlanCards signedOut highlight="pro" />
      </section>

      <section className="mx-auto mt-8 max-w-5xl px-4 sm:px-6">
        <div className="flex flex-col gap-4 rounded-[24px] border border-navy/[0.08] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7" data-testid="free-plan">
          <div>
            <h2 className="text-[1.25rem] font-bold text-navy">{t({ en: "Free, for as long as you like", fr: "Gratuit, aussi longtemps que vous voulez" })}</h2>
            <ul className="mt-3 grid gap-x-6 gap-y-2 text-[14.5px] text-navy sm:grid-cols-2">
              {FREE_LIST.map((f) => (
                <li key={f.en} className="flex gap-2">
                  <Check size={17} className="mt-0.5 shrink-0 text-[#2b7a0b]" aria-hidden /> {t(f)}
                </li>
              ))}
            </ul>
          </div>
          <Link href="/sign-in?mode=signup" className="inline-flex h-12 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 px-6 text-[16px] font-bold text-ink-900 transition-colors hover:bg-ink-900 hover:text-white">
            {t({ en: "Start free", fr: "Commencer gratuitement" })}
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6" aria-labelledby="compare-title">
        <h2 id="compare-title" className="mb-5 text-[1.7rem] font-bold text-navy">
          {t({ en: "Compare plans", fr: "Comparer les forfaits" })}
        </h2>
        <PlanCompare />
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
        <PlanFaq />
        <p className="mt-6 text-[14px] leading-relaxed text-slate-ink">
          {t({
            en: "Prices in Canadian dollars, renewed monthly through Stripe (card, Apple Pay or Google Pay). Cancel any time; you keep your plan until the end of the month you paid for.",
            fr: "Prix en dollars canadiens, renouvelés chaque mois via Stripe (carte, Apple Pay ou Google Pay). Annulable à tout moment ; vous gardez votre forfait jusqu’à la fin du mois payé.",
          })}{" "}
          <Link href={lp("/terms")} className="underline underline-offset-4">
            {t({ en: "Terms", fr: "Conditions" })}
          </Link>
        </p>
      </section>
      <Footer />
    </main>
  );
}
