"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowLeft, Check, Crown, Gauge, Loader2, RotateCcw, Smartphone } from "lucide-react";
import { Paywall, PLAN_FEATURES, formatPrice } from "@/components/billing/Paywall";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import type { Entitlement2, Product } from "@/lib/types";
import { cn } from "@/lib/cn";
import { currencyFor } from "@/lib/billing/guarantee";
import { GuaranteeCard } from "@/components/billing/GuaranteeCard";

export default function BillingPage() {
  const { t, locale } = useI18n();
  const { profile, refresh } = useAuth();
  const [ent, setEnt] = useState<Entitlement2 | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [allow, setAllow] = useState<{ used: number; limit: number | null } | null>(null);
  const [paywall, setPaywall] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "restore" | null>(null);

  const load = async () => {
    const [e, p, a] = await Promise.all([data.getEntitlement(), data.getPricing(currencyFor(profile?.country)), data.getScoringAllowance("practice")]);
    setEnt(e);
    setProducts(p);
    setAllow(a);
  };
  useEffect(() => {
    load();
  }, []);

  const current = products.find((p) => p.id === ent?.product_id);
  const free = !ent || ent.tier === "free";

  return (
    <div className="space-y-5">
      <Link href="/app/me" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Me", fr: "Moi" })}
      </Link>
      <section className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gold/30 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
              <Crown size={13} className="text-gold" /> {t({ en: "Your plan", fr: "Votre forfait" })}
            </span>
            <h1 className="mt-3 text-[2.2rem] font-semibold tracking-[-0.03em]">{free ? t({ en: "Free", fr: "Gratuit" }) : current ? t({ en: current.name_en, fr: current.name_fr }) : ent?.tier}</h1>
            <p className="mt-1 text-[14px] text-white/60">
              {free
                ? t({ en: `${allow?.used ?? 0} of 3 scored attempts used this week · resets Monday`, fr: `${allow?.used ?? 0} essais notés sur 3 cette semaine · remise à zéro lundi` })
                : ent?.expires_at
                  ? ent.will_renew
                    ? t({ en: `Renews ${formatDate(ent.expires_at.slice(0, 10), locale)}`, fr: `Renouvellement le ${formatDate(ent.expires_at.slice(0, 10), locale)}` })
                    : t({ en: `Access until ${formatDate(ent.expires_at.slice(0, 10), locale)}`, fr: `Accès jusqu’au ${formatDate(ent.expires_at.slice(0, 10), locale)}` })
                  : ""}
            </p>
          </div>
          {free ? (
            <button onClick={() => setPaywall(true)} className="ring-conic rounded-full bg-white px-6 py-3 text-[14.5px] font-semibold text-ink-900">
              {t({ en: "See plans", fr: "Voir les forfaits" })}
            </button>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-mint/20 px-4 py-2 text-[13px] font-medium text-mint">
              <Check size={14} /> {t({ en: "Unlimited scoring", fr: "Notation illimitée" })}
            </span>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-navy/[0.07] bg-white p-5">
          <Gauge size={18} className="text-teal" />
          <div className="mt-2 text-[12.5px] text-slate-ink">{t({ en: "Daily AI budget", fr: "Budget IA quotidien" })}</div>
          <div className="font-mono text-2xl font-semibold text-navy">${((profile?.ai_budget_cents ?? 50) / 100).toFixed(2)}</div>
          <p className="mt-1 text-[12px] text-slate-ink">{t({ en: "Covers grading and feedback calls; set by your plan.", fr: "Couvre la notation et les retours ; fixé par votre forfait." })}</p>
        </div>
        <div className="rounded-2xl border border-navy/[0.07] bg-white p-5">
          <Smartphone size={18} className="text-maple" />
          <div className="mt-2 text-[12.5px] text-slate-ink">{t({ en: "Purchased on", fr: "Acheté sur" })}</div>
          <div className="text-[17px] font-semibold text-navy">{ent?.source === "stripe" ? "Web (Stripe)" : ent?.source === "revenuecat" ? "App Store / Google Play" : "—"}</div>
          <p className="mt-1 text-[12px] text-slate-ink">{t({ en: "One plan works on web, iPhone and Android.", fr: "Un forfait pour le web, iPhone et Android." })}</p>
        </div>
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-navy/[0.07] bg-white p-5">
          <button
            onClick={async () => {
              setBusy("restore");
              await data.restorePurchases();
              await refresh();
              await load();
              setBusy(null);
            }}
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-navy hover:underline"
          >
            {busy === "restore" ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />} {t({ en: "Restore purchases", fr: "Restaurer les achats" })}
          </button>
          {!free && ent?.will_renew && (
            <button
              onClick={async () => {
                setBusy("cancel");
                setEnt(await data.cancelSubscription());
                setBusy(null);
              }}
              className="inline-flex items-center gap-2 text-[13.5px] text-maple hover:underline"
            >
              {busy === "cancel" && <Loader2 size={14} className="animate-spin" />} {t({ en: "Cancel renewal", fr: "Annuler le renouvellement" })}
            </button>
          )}
          <p className="text-[11.5px] text-slate-ink">{t({ en: "Cancelling keeps access until the end of the period. Your streak and data never depend on a plan.", fr: "Annuler conserve l’accès jusqu’à la fin de la période. Votre série et vos données ne dépendent jamais d’un forfait." })}</p>
        </div>
      </div>

      <GuaranteeCard onClaimed={load} />

      <section className="grid gap-4 md:grid-cols-2">
        {products.map((p, i) => (
          <motion.div key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }} className={cn("rounded-[22px] border bg-white p-6", ent?.product_id === p.id ? "border-navy" : "border-navy/[0.07]")}>
            <div className="flex items-baseline justify-between">
              <span className="text-[16px] font-semibold text-navy">{t({ en: p.name_en, fr: p.name_fr })}</span>
              {ent?.product_id === p.id && <span className="rounded-full bg-navy px-2.5 py-0.5 text-[11px] font-semibold text-white">{t({ en: "Current", fr: "Actuel" })}</span>}
            </div>
            <div className="mt-2 font-display text-[2.2rem] leading-none text-navy">{formatPrice(p.price_cents, locale, p.currency)}</div>
            <div className="text-[12.5px] text-slate-ink">{t({ en: p.period_en, fr: p.period_fr })}</div>
            <ul className="mt-4 space-y-1.5">
              {PLAN_FEATURES[p.id].map((f, k) => (
                <li key={k} className="flex gap-2 text-[13px] text-navy">
                  <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" /> {t(f)}
                </li>
              ))}
            </ul>
          </motion.div>
        ))}
      </section>
      <p className="text-[12px] text-slate-ink">{t({ en: `Prices in ${products[0]?.currency ?? "CAD"} (set by your country) are placeholders until store pricing is set. Preview checkout takes no payment.`, fr: `Les prix en ${products[0]?.currency ?? "CAD"} (selon votre pays) sont provisoires. Le paiement d’aperçu ne prélève rien.` })}</p>
      <Paywall open={paywall} trigger="manual" onClose={() => (setPaywall(false), load())} />
    </div>
  );
}
