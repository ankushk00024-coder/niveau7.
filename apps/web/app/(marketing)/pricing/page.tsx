"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Check, HeartHandshake } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { Aurora } from "@/components/fx/Aurora";
import { PLAN_FEATURES, formatPrice } from "@/components/billing/Paywall";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/cn";
import type { Currency } from "@/lib/billing/guarantee";

export default function PricingPage() {
  const { t, locale } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [currency, setCurrency] = useState<Currency>("CAD");
  useEffect(() => {
    data.getPricing(currency).then(setProducts);
  }, [currency]);
  const free = [
    { en: "Level test diagnostic (writing + speaking)", fr: "Test de niveau (écrit + oral)" },
    { en: "3 scored attempts a week", fr: "3 essais notés par semaine" },
    { en: "Unlimited Calm practice practice", fr: "Pratique sans stress illimité" },
    { en: "Repeat mistakes reviews and Opinion practice", fr: "Révisions du génome et Défendre une opinion" },
    { en: "CRS calculator and Score Translator", fr: "Calculateur SCG et traducteur de scores" },
  ];
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="grain relative isolate overflow-hidden bg-ink-900 pb-40 pt-32 text-white sm:pt-40">
        <Aurora />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="text-[clamp(2.3rem,6vw,4.2rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
            {t({ en: "Simple pricing.", fr: "Des prix simples." })} <span className="text-gradient-maple font-display font-normal italic">{t({ en: "Honest results.", fr: "Des résultats honnêtes." })}</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mx-auto mt-5 max-w-xl text-[17px] text-white/65">
            {t({ en: "Start free. Upgrade when you want unlimited scored practice on your weakest skill.", fr: "Commencez gratuitement. Passez à la vitesse supérieure pour une pratique notée illimitée." })}
          </motion.p>
        </div>
      </section>
      <div className="relative z-20 -mt-36 mb-8 flex justify-center">
        <div className="inline-grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1 ring-1 ring-white/15 backdrop-blur" role="radiogroup" aria-label="currency">
          {(["CAD", "INR"] as Currency[]).map((c) => (
            <button key={c} role="radio" aria-checked={currency === c} onClick={() => setCurrency(c)} className={cn("rounded-full px-4 py-1.5 text-[13px] font-semibold transition", currency === c ? "bg-white text-ink-900" : "text-white/70 hover:text-white")}>
              {c === "CAD" ? "🇨🇦 CAD" : "🇮🇳 INR"}
            </button>
          ))}
        </div>
      </div>
      <section className="relative z-10 mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 md:grid-cols-3">
        <Card i={0} title={t({ en: "Free", fr: "Gratuit" })} price={formatPrice(0, locale, currency)} period={t({ en: "forever", fr: "pour toujours" })} features={free.map((f) => t(f))} cta={t({ en: "Start free", fr: "Commencer" })} />
        {products.map((p, i) => (
          <Card key={p.id} i={i + 1} title={t({ en: p.name_en, fr: p.name_fr })} price={formatPrice(p.price_cents, locale, p.currency)} period={t({ en: p.period_en, fr: p.period_fr })} features={PLAN_FEATURES[p.id].map((f) => t(f))} cta={t({ en: "Get started", fr: "Commencer" })} featured={p.id === "exam_pack_12w"} />
        ))}
      </section>
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <HeartHandshake className="mx-auto text-maple" size={28} />
        <h2 className="mt-4 text-[1.8rem] font-semibold tracking-[-0.02em] text-navy">{t({ en: "No dark patterns.", fr: "Aucune pratique trompeuse." })}</h2>
        <p className="mx-auto mt-3 max-w-xl text-[15.5px] leading-relaxed text-slate-ink">
          {t({
            en: "We never sell back a lost streak, never guilt-trip you, and never charge to see your own data. Cancel in two taps; access lasts until the end of what you paid for.",
            fr: "Nous ne revendons jamais une série perdue, ne culpabilisons jamais et ne faisons jamais payer l’accès à vos données. Annulez en deux gestes ; l’accès dure jusqu’à la fin de la période payée.",
          })}
        </p>
        <p className="mt-6 text-[12px] text-slate-ink">{t({ en: `Prices in ${currency}. Regional prices are set for purchasing power, not exchange rates. Placeholder pricing during preview.`, fr: `Prix en ${currency}. Les prix régionaux tiennent compte du pouvoir d’achat, pas du taux de change. Tarifs provisoires pendant l’aperçu.` })}</p>
      </section>
      <Footer />
    </main>
  );
}

function Card({ title, price, period, features, cta, featured, i }: { title: string; price: string; period: string; features: string[]; cta: string; featured?: boolean; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.1, duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className={cn("relative flex flex-col rounded-[28px] p-7 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.5)]", featured ? "ring-conic bg-ink-900 text-white" : "bg-white text-navy ring-1 ring-navy/[0.07]")}>
      {featured && <span className="absolute -top-3 left-7 rounded-full bg-gold px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-900">Exam season</span>}
      <div className="text-[15px] font-semibold">{title}</div>
      <div className="mt-3 font-display text-[3rem] leading-none">{price}</div>
      <div className={cn("text-[13px]", featured ? "text-white/60" : "text-slate-ink")}>{period}</div>
      <ul className="mt-6 flex-1 space-y-2.5">
        {features.map((f) => (
          <li key={f} className="flex gap-2 text-[14px]">
            <Check size={16} className={cn("mt-0.5 shrink-0", featured ? "text-mint" : "text-emerald-600")} /> {f}
          </li>
        ))}
      </ul>
      <Link href="/sign-in?mode=signup" className={cn("mt-7 inline-flex items-center justify-center gap-2 rounded-xl py-3 text-[14.5px] font-semibold transition hover:scale-[1.02]", featured ? "bg-white text-ink-900" : "bg-navy text-white")}>
        {cta} <ArrowRight size={15} />
      </Link>
    </motion.div>
  );
}
