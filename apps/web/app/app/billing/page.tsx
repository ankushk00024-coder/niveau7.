"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ExternalLink, Loader2 } from "lucide-react";
import { PREMIUM_FEATURES } from "@/components/billing/Paywall";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { cn } from "@/lib/cn";
import { DEFAULT_PLAN, formatPrice, PLANS } from "@/lib/billing/catalog";
import { billingErrorText, goToCheckout, goToPortal, loadBilling, useBilling } from "@/lib/billing/useBilling";
import type { BillingState } from "@/lib/billing/types";

const PLAN = PLANS[DEFAULT_PLAN];

export default function BillingPage() {
  return (
    <Suspense>
      <Billing />
    </Suspense>
  );
}

type Confirm = "waiting" | "confirmed" | "slow" | null;

function Billing() {
  const { t, locale } = useI18n();
  const { refresh: refreshMe } = useAuth();
  const params = useSearchParams();
  const { billing, error } = useBilling();
  const [busy, setBusy] = useState<"buy" | "portal" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(params.get("checkout") === "success" ? "waiting" : null);
  const cancelled = params.get("checkout") === "cancel";
  const polled = useRef(false);

  // Back from Stripe Checkout: ask the server to read the subscription from Stripe, then wait for the confirmed state.
  // The redirect itself never grants access.
  useEffect(() => {
    if (confirm !== "waiting" || polled.current) return;
    polled.current = true;
    let stop = false;
    (async () => {
      await data.syncBilling();
      for (let i = 0; i < 30 && !stop; i++) {
        const b = await loadBilling(true);
        if (b?.has_access) {
          setConfirm("confirmed");
          refreshMe();
          return;
        }
        await new Promise((r) => setTimeout(r, i < 5 ? 1500 : 3000));
        if (i === 8) await data.syncBilling();
      }
      if (!stop) setConfirm("slow");
    })();
    return () => {
      stop = true;
    };
  }, [confirm, refreshMe]);

  const price = formatPrice(PLAN.amount, PLAN.currency, locale);
  const d = (iso: string | null | undefined) => (iso ? formatDate(iso.slice(0, 10), locale) : "");

  return (
    <div className="space-y-6">
      <Link href="/app/me" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[14px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Your profile", fr: "Votre profil" })}
      </Link>

      {confirm === "waiting" && (
        <Banner tone="info" testid="checkout-confirming">
          <Loader2 size={18} className="shrink-0 animate-spin" />
          {t({ en: "Confirming your payment with Stripe. This usually takes a few seconds.", fr: "Confirmation de votre paiement avec Stripe. Cela prend en général quelques secondes." })}
        </Banner>
      )}
      {confirm === "confirmed" && (
        <Banner tone="ok" testid="checkout-confirmed">
          <Check size={18} className="shrink-0" />
          {t({ en: "Payment confirmed. Every feature is now open to you.", fr: "Paiement confirmé. Toutes les fonctions vous sont ouvertes." })}
        </Banner>
      )}
      {confirm === "slow" && (
        <Banner tone="info" testid="checkout-slow">
          {t({
            en: "Stripe is still confirming your payment. Premium opens by itself as soon as it does; you won’t be charged twice. You can keep practising meanwhile.",
            fr: "Stripe confirme encore votre paiement. Premium s’ouvrira tout seul dès que ce sera fait ; vous ne serez pas débité deux fois. Vous pouvez continuer à pratiquer.",
          })}
        </Banner>
      )}
      {cancelled && !billing?.has_access && (
        <Banner tone="neutral" testid="checkout-cancelled">
          {t({ en: "Checkout was cancelled. Nothing was charged.", fr: "Le paiement a été annulé. Rien n’a été prélevé." })}
        </Banner>
      )}

      <PlanCard billing={billing} loading={!billing && !error} price={price} d={d} busy={busy} onBuy={buy} onPortal={portal} />

      {(err || (error && !billing)) && (
        <p role="alert" className="rounded-2xl bg-maple/[0.07] px-5 py-4 text-[15px] text-maple">
          {err === "no_customer"
            ? t({ en: "There’s no billing account yet. It is created with your first payment.", fr: "Aucun compte de facturation pour l’instant. Il est créé au premier paiement." })
            : billingErrorText(err ?? error, t)}
        </p>
      )}

      {billing && billing.invoices.length > 0 && (
        <section className="rounded-[24px] bg-white p-6 ring-1 ring-navy/[0.06]" data-testid="invoices">
          <h2 className="font-display text-[1.35rem] text-ink">{t({ en: "Invoices", fr: "Factures" })}</h2>
          <ul className="mt-4 divide-y divide-navy/[0.06]">
            {billing.invoices.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-[15px]">
                <span className="text-ink">
                  {d(inv.created)} <span className="text-slate-ink">{inv.number ?? ""}</span>
                </span>
                <span className="flex items-center gap-4">
                  <span className={cn("rounded-full px-2.5 py-1 text-[13px] font-semibold", inv.status === "paid" ? "bg-mint/15 text-emerald-800" : inv.status === "open" ? "bg-gold/20 text-[#7a5300]" : "bg-light text-slate-ink")}>
                    {inv.status === "paid" ? t({ en: "Paid", fr: "Payée" }) : inv.status === "open" ? t({ en: "Due", fr: "À payer" }) : inv.status === "void" ? t({ en: "Void", fr: "Annulée" }) : t({ en: "Unpaid", fr: "Impayée" })}
                  </span>
                  <span className="font-semibold tabular-nums text-ink">{formatPrice(inv.total, inv.currency, locale)}</span>
                  {inv.url && (
                    <a href={inv.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-navy underline underline-offset-4">
                      {t({ en: "View", fr: "Voir" })} <ExternalLink size={13} aria-hidden />
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {billing?.mode === "preview" && (
        <p className="text-[13px] text-slate-ink">{t({ en: "Preview mode: no backend is connected, so no payment is taken.", fr: "Mode aperçu : aucun serveur connecté, aucun paiement n’est pris." })}</p>
      )}
    </div>
  );

  async function buy() {
    setBusy("buy");
    setErr(await goToCheckout());
    setBusy(null);
  }
  async function portal() {
    setBusy("portal");
    setErr(await goToPortal());
    setBusy(null);
  }
}

function PlanCard({
  billing,
  loading,
  price,
  d,
  busy,
  onBuy,
  onPortal,
}: {
  billing: BillingState | null;
  loading: boolean;
  price: string;
  d: (iso: string | null | undefined) => string;
  busy: "buy" | "portal" | null;
  onBuy: () => void;
  onPortal: () => void;
}) {
  const { t } = useI18n();
  if (loading)
    return (
      <section className="grid min-h-[220px] place-items-center rounded-[28px] bg-ink-900 text-white">
        <Loader2 className="animate-spin" size={22} aria-label="Loading" />
      </section>
    );
  const sub = billing?.subscription;
  const paid = !!billing?.has_access;
  const pastDue = sub?.status === "past_due" || !!billing?.last_payment_failed;
  const canManage = billing?.mode === "stripe" && !!sub;

  return (
    <section className="rounded-[28px] bg-ink-900 p-7 text-white sm:p-9" data-testid="plan-card" data-plan={paid ? "premium" : "free"}>
      <p className="text-[15px] font-semibold text-white/70">{t({ en: "Your plan", fr: "Votre forfait" })}</p>
      <h1 className="font-display mt-2 text-[2.5rem] leading-none">{paid ? "Premium" : t({ en: "Free", fr: "Gratuit" })}</h1>
      <p className="mt-3 text-[16px] text-white/80">
        {paid && sub?.cancel_at_period_end
          ? t({ en: `Cancelled. Premium stays open until ${d(sub.current_period_end)}.`, fr: `Annulé. Premium reste ouvert jusqu’au ${d(sub.current_period_end)}.` })
          : paid && sub?.current_period_end
            ? t({ en: `${price} a month. Renews ${d(sub.current_period_end)}.`, fr: `${price} par mois. Renouvellement le ${d(sub.current_period_end)}.` })
            : paid
              ? t({ en: `Access until ${d(billing?.access_until)}.`, fr: `Accès jusqu’au ${d(billing?.access_until)}.` })
              : t({ en: "Writing practice, listening practice and the score tools are free, always.", fr: "L’écrit, l’écoute et les outils de score sont gratuits, toujours." })}
      </p>

      {pastDue && (
        <p className="mt-5 rounded-2xl bg-maple-400 px-5 py-4 text-[16px] font-semibold text-white" role="alert" data-testid="payment-failed">
          {t({
            en: "Your last payment didn’t go through. Update your card to keep Premium; Stripe will retry automatically.",
            fr: "Votre dernier paiement n’a pas abouti. Mettez votre carte à jour pour garder Premium ; Stripe réessaiera automatiquement.",
          })}
        </p>
      )}

      {!paid && (
        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
          {PREMIUM_FEATURES.map((f) => (
            <li key={f.en} className="flex gap-2.5 text-[15px] leading-snug text-white/90">
              <Check size={18} className="mt-0.5 shrink-0 text-maple-300" aria-hidden /> {t(f)}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {!paid && (
          <button
            type="button"
            onClick={onBuy}
            disabled={!!busy || billing?.pending_checkout}
            data-testid="billing-buy"
            className="inline-flex h-14 items-center justify-center gap-2 rounded-full bg-maple-400 px-8 text-[19px] font-bold text-white transition-colors hover:bg-maple disabled:opacity-60"
          >
            {busy === "buy" ? <Loader2 size={18} className="animate-spin" /> : t({ en: `Get Premium for ${price}/month`, fr: `Passer à Premium, ${price}/mois` })}
          </button>
        )}
        {canManage && (
          <button
            type="button"
            onClick={onPortal}
            disabled={!!busy}
            data-testid="billing-portal"
            className={cn(
              "inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-[17px] font-semibold transition-colors disabled:opacity-60",
              pastDue ? "bg-white text-ink" : "border border-white/30 text-white hover:border-white/60",
            )}
          >
            {busy === "portal" ? (
              <Loader2 size={18} className="animate-spin" />
            ) : pastDue ? (
              t({ en: "Update card", fr: "Mettre à jour la carte" })
            ) : (
              t({ en: "Manage subscription", fr: "Gérer l’abonnement" })
            )}
          </button>
        )}
      </div>
      {!paid && (
        <p className="mt-4 text-[14px] text-white/65">
          {t({ en: "Card, Apple Pay or Google Pay, through Stripe. Renews monthly. Cancel any time.", fr: "Carte, Apple Pay ou Google Pay, via Stripe. Renouvelé chaque mois. Annulable à tout moment." })}
        </p>
      )}
      {canManage && !pastDue && (
        <p className="mt-4 text-[14px] text-white/65">
          {t({ en: "Change your card, download invoices or cancel on Stripe’s secure page.", fr: "Changez de carte, téléchargez vos factures ou annulez sur la page sécurisée de Stripe." })}
        </p>
      )}
    </section>
  );
}

function Banner({ tone, children, testid }: { tone: "info" | "ok" | "neutral"; children: React.ReactNode; testid: string }) {
  return (
    <div
      role="status"
      data-testid={testid}
      className={cn(
        "flex items-center gap-3 rounded-2xl px-5 py-4 text-[16px]",
        tone === "ok" ? "bg-mint/15 text-emerald-800" : tone === "info" ? "bg-navy-600/10 text-ink" : "bg-light text-ink ring-1 ring-navy/[0.08]",
      )}
    >
      {children}
    </div>
  );
}
