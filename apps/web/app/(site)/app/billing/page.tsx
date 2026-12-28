"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ExternalLink, Loader2 } from "lucide-react";
import { PlanCards } from "@/components/billing/PlanCards";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { cn } from "@/lib/cn";
import { useLoyaltyOffer } from "@/lib/loyalty/useOffer";
import { formatPrice, PLANS, termLabel, type PlanId } from "@/lib/billing/catalog";
import { billingErrorText, goToPortal, isComplimentary, loadBilling, useBilling } from "@/lib/billing/useBilling";
import type { BillingState } from "@/lib/billing/types";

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

  // the learner's own plan and term (1, 3, 6 or 12 months)
  const subPlan = billing?.subscription?.plan_id;
  const plan = subPlan && subPlan in PLANS ? PLANS[subPlan as PlanId] : billing?.plan === "pro" ? PLANS.pro_monthly : PLANS.premium_monthly;
  const price = `${formatPrice(plan.amount, plan.currency, locale)}${plan.months === 1 ? "" : locale === "fr" ? ` pour ${termLabel(plan.months, "fr")}` : ` for ${termLabel(plan.months, "en")}`}`;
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

      <PlanCard billing={billing} loading={!billing && !error} price={price} d={d} busy={busy} onPortal={portal} />
      {billing && <PlanCards current={billing.plan} currentPlan={billing.subscription?.plan_id} highlight={billing.plan === "premium" ? "pro" : "premium"} complimentary={isComplimentary(billing)} />}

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
  onPortal,
}: {
  billing: BillingState | null;
  loading: boolean;
  price: string;
  d: (iso: string | null | undefined) => string;
  busy: "buy" | "portal" | null;
  onPortal: () => void;
}) {
  const { t, locale } = useI18n();
  const mine = useLoyaltyOffer();
  if (loading)
    return (
      <section className="grid min-h-[220px] place-items-center rounded-[28px] bg-ink-900 text-white">
        <Loader2 className="animate-spin" size={22} aria-label="Loading" />
      </section>
    );
  const sub = billing?.subscription;
  const paid = !!billing?.has_access;
  const comp = isComplimentary(billing);
  const name = comp ? t({ en: "Free access to everything", fr: "Accès offert à tout" }) : billing?.plan === "pro" ? "Pro" : "Premium";
  const pastDue = sub?.status === "past_due" || !!billing?.last_payment_failed;
  const canManage = billing?.mode === "stripe" && !!sub;

  return (
    <section className="rounded-[28px] bg-ink-900 p-7 text-white sm:p-9" data-testid="plan-card" data-plan={billing?.plan ?? "free"}>
      <p className="text-[15px] font-semibold text-white/70">{t({ en: "Your plan", fr: "Votre forfait" })}</p>
      <h1 className="font-display mt-2 text-[2.5rem] leading-none">{paid ? name : t({ en: "Free", fr: "Gratuit" })}</h1>
      <p className="mt-3 text-[16px] text-white/80">
        {paid && sub?.cancel_at_period_end
          ? t({ en: `Cancelled. ${name} stays open until ${d(sub.current_period_end)}.`, fr: `Annulé. ${name} reste ouvert jusqu’au ${d(sub.current_period_end)}.` })
          : paid && sub?.current_period_end
            ? mine?.state === "running"
              ? t({
                  en: `${formatPrice(mine.price, "cad", "en")} a month until ${d(mine.ends_at)}, then ${formatPrice(mine.full, "cad", "en")} a month. Renews ${d(sub.current_period_end)}.`,
                  fr: `${formatPrice(mine.price, "cad", "fr")} par mois jusqu’au ${d(mine.ends_at)}, puis ${formatPrice(mine.full, "cad", "fr")} par mois. Renouvellement le ${d(sub.current_period_end)}.`,
                })
              : /_(3m|6m|12m)$/.test(sub.plan_id ?? "")
              ? t({ en: `${price}. Renews ${d(sub.current_period_end)}.`, fr: `${price}. Renouvellement le ${d(sub.current_period_end)}.` })
              : t({ en: `${price} a month. Renews ${d(sub.current_period_end)}.`, fr: `${price} par mois. Renouvellement le ${d(sub.current_period_end)}.` })
            : paid && comp
              ? billing?.access_until
                ? t({ en: `Given by the Parlé 7 team: every Premium and Pro feature is open until ${d(billing.access_until)}. Nothing to pay.`, fr: `Offert par l’équipe Parlé 7 : toutes les fonctions Premium et Pro sont ouvertes jusqu’au ${d(billing.access_until)}. Rien à payer.` })
                : t({ en: "Given by the Parlé 7 team: every Premium and Pro feature is open. Nothing to pay.", fr: "Offert par l’équipe Parlé 7 : toutes les fonctions Premium et Pro sont ouvertes. Rien à payer." })
            : paid
              ? t({ en: `Access until ${d(billing?.access_until)}.`, fr: `Accès jusqu’au ${d(billing?.access_until)}.` })
              : t({ en: "Writing, listening, vocabulary and the score tools are free, always. Every other feature can be tried for 5 minutes a day.", fr: "L’écrit, l’écoute, le vocabulaire et les outils de score sont gratuits, toujours. Les autres fonctions s’essaient 5 minutes par jour." })}
      </p>

      {pastDue && (
        <p className="mt-5 rounded-2xl bg-maple-400 px-5 py-4 text-[16px] font-semibold text-white" role="alert" data-testid="payment-failed">
          {t({
            en: `Your last payment didn’t go through. Update your card to keep ${name}; Stripe will retry automatically.`,
            fr: `Votre dernier paiement n’a pas abouti. Mettez votre carte à jour pour garder ${name} ; Stripe réessaiera automatiquement.`,
          })}
        </p>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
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
