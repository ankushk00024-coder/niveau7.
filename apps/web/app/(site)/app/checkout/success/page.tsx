"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, ExternalLink, Loader2, Receipt } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { formatPrice, PLANS, type PlanId } from "@/lib/billing/catalog";
import { PREMIUM_LIST, PRO_LIST } from "@/lib/billing/plans-copy";
import { loadBilling } from "@/lib/billing/useBilling";
import type { CheckoutConfirmation } from "@/lib/billing/types";

export default function CheckoutSuccessPage() {
  return (
    <Suspense>
      <Success />
    </Suspense>
  );
}

type Paid = Extract<CheckoutConfirmation, { state: "paid" }>;
type View = { kind: "checking" } | { kind: "paid"; r: Paid } | { kind: "processing" } | { kind: "not_paid" } | { kind: "error" };

/**
 * Where Stripe Checkout sends people after paying (?session_id=cs_…), and where a plan change lands (?changed=pro_monthly).
 * The page never trusts the URL: the server reads that exact session from Stripe, checks it belongs to this learner and
 * applies the subscription, then this page shows the receipt and what is now open.
 */
function Success() {
  const { t, locale } = useI18n();
  const { refresh: refreshMe } = useAuth();
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const changed = params.get("changed");
  const [view, setView] = useState<View>({ kind: "checking" });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let stop = false;
    (async () => {
      if (!sessionId && changed) {
        // plan change inside an existing subscription: Stripe already answered; read the applied state
        for (let i = 0; i < 10 && !stop; i++) {
          const b = await loadBilling(true);
          const want = changed.startsWith("pro") ? "pro" : "premium";
          if (b?.has_access && b.plan === want) {
            const p = PLANS[changed as PlanId] ?? PLANS.premium_monthly;
            setView({ kind: "paid", r: { state: "paid", plan: p.id, amount: p.amount, currency: p.currency, renews_at: b.subscription?.current_period_end ?? null, receipt_url: null, invoice_number: null, has_access: true } });
            refreshMe();
            return;
          }
          await new Promise((r) => setTimeout(r, 1500));
        }
        if (!stop) setView({ kind: "processing" });
        return;
      }
      if (!sessionId) {
        setView({ kind: "not_paid" });
        return;
      }
      // a card payment confirms at once; a slower method (or a late Stripe) is retried for about a minute
      for (let i = 0; i < 14 && !stop; i++) {
        try {
          const r = await data.confirmCheckout(sessionId);
          if (r.state === "paid") {
            setView({ kind: "paid", r });
            await loadBilling(true);
            refreshMe();
            return;
          }
          if (r.state === "not_paid" || r.state === "not_found") {
            setView({ kind: "not_paid" });
            return;
          }
        } catch {
          if (i >= 3) {
            setView({ kind: "error" });
            return;
          }
        }
        await new Promise((r) => setTimeout(r, i < 4 ? 1500 : 4000));
      }
      if (!stop) setView({ kind: "processing" });
    })();
    return () => {
      stop = true;
    };
  }, [sessionId, changed, refreshMe]);

  return (
    <div className="mx-auto max-w-xl py-6 sm:py-12" data-testid="checkout-success-page">
      {view.kind === "checking" && (
        <Card>
          <Loader2 size={36} className="mx-auto animate-spin text-ink-900" aria-hidden />
          <h1 className="mt-5 text-center text-[1.6rem] font-bold text-navy">{t({ en: "Confirming your payment…", fr: "Confirmation de votre paiement…" })}</h1>
          <p className="mt-2 text-center text-[15px] text-slate-ink" role="status">
            {t({ en: "We’re checking with Stripe. This takes a few seconds.", fr: "Nous vérifions auprès de Stripe. Cela prend quelques secondes." })}
          </p>
        </Card>
      )}

      {view.kind === "paid" && <PaidView r={view.r} t={t} locale={locale} />}

      {view.kind === "processing" && (
        <Card>
          <Loader2 size={32} className="mx-auto animate-spin text-ink-900" aria-hidden />
          <h1 className="mt-5 text-center text-[1.5rem] font-bold text-navy">{t({ en: "Your payment is being processed", fr: "Votre paiement est en cours de traitement" })}</h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-slate-ink" role="status">
            {t({
              en: "Stripe is still confirming it. Your plan opens by itself as soon as it does, and you’ll get a receipt by e-mail. You won’t be charged twice.",
              fr: "Stripe le confirme encore. Votre forfait s’ouvrira tout seul dès que ce sera fait et vous recevrez un reçu par courriel. Vous ne serez pas débité deux fois.",
            })}
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/app" className="inline-flex h-12 items-center rounded-full bg-ink-900 px-6 text-[15px] font-bold text-white">
              {t({ en: "Go to my dashboard", fr: "Aller au tableau de bord" })}
            </Link>
          </div>
        </Card>
      )}

      {(view.kind === "not_paid" || view.kind === "error") && (
        <Card>
          <h1 className="text-center text-[1.5rem] font-bold text-navy">
            {view.kind === "error" ? t({ en: "We couldn’t check your payment right now", fr: "Impossible de vérifier votre paiement pour l’instant" }) : t({ en: "No payment was completed", fr: "Aucun paiement n’a été effectué" })}
          </h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-slate-ink">
            {view.kind === "error"
              ? t({ en: "If you paid, your plan opens by itself within a few minutes. Your billing page shows the latest state.", fr: "Si vous avez payé, votre forfait s’ouvrira tout seul dans quelques minutes. La page Facturation affiche l’état à jour." })
              : t({ en: "Nothing was charged. You can choose a plan whenever you’re ready.", fr: "Rien n’a été prélevé. Choisissez un forfait quand vous voulez." })}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href={view.kind === "error" ? "/app/billing" : "/app/plans"} className="inline-flex h-12 items-center rounded-full bg-ink-900 px-6 text-[15px] font-bold text-white">
              {view.kind === "error" ? t({ en: "Open billing", fr: "Ouvrir la facturation" }) : t({ en: "See the plans", fr: "Voir les forfaits" })}
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-[28px] bg-white p-7 ring-1 ring-navy/[0.07] shadow-[0_24px_60px_-40px_rgba(0,38,84,0.45)] sm:p-9">{children}</div>;
}

function PaidView({ r, t, locale }: { r: Paid; t: (b: { en: string; fr: string }) => string; locale: "en" | "fr" }) {
  const reduce = useReducedMotion();
  const plan = PLANS[r.plan as PlanId] ?? PLANS.premium_monthly;
  const pro = plan.tier === "pro";
  const list = pro ? [...PRO_LIST, ...PREMIUM_LIST.slice(0, 3)] : PREMIUM_LIST.slice(0, 6);
  return (
    <Card>
      <div data-testid="checkout-paid" className="text-center">
        <motion.span
          initial={reduce ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 16 }}
          className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#2b7a0b] text-white"
        >
          <Check size={42} strokeWidth={3} aria-hidden />
        </motion.span>
        <h1 className="mt-6 text-[1.9rem] font-bold leading-tight tracking-[-0.02em] text-navy">{t({ en: "Payment complete", fr: "Paiement effectué" })}</h1>
        <p className="mt-2 text-[16.5px] text-slate-ink">
          {t({ en: `Welcome to ${plan.name.en}. Everything below is open now.`, fr: `Bienvenue dans ${plan.name.fr}. Tout ce qui suit est ouvert dès maintenant.` })}
        </p>
      </div>

      <dl className="mt-7 divide-y divide-navy/[0.07] rounded-2xl bg-paper px-5 text-[15px]">
        <div className="flex items-center justify-between py-3.5">
          <dt className="text-slate-ink">{t({ en: "Plan", fr: "Forfait" })}</dt>
          <dd className="font-semibold text-navy">{plan.name[locale]}</dd>
        </div>
        <div className="flex items-center justify-between py-3.5">
          <dt className="text-slate-ink">{t({ en: "Paid today", fr: "Payé aujourd’hui" })}</dt>
          <dd className="font-semibold text-navy" data-testid="paid-amount">
            {formatPrice(r.amount, r.currency, locale)}
          </dd>
        </div>
        {r.renews_at && (
          <div className="flex items-center justify-between py-3.5">
            <dt className="text-slate-ink">{t({ en: "Renews on", fr: "Renouvellement le" })}</dt>
            <dd className="font-semibold text-navy">{formatDate(r.renews_at.slice(0, 10), locale)}</dd>
          </div>
        )}
        {r.invoice_number && (
          <div className="flex items-center justify-between py-3.5">
            <dt className="text-slate-ink">{t({ en: "Invoice", fr: "Facture" })}</dt>
            <dd className="font-semibold text-navy">{r.invoice_number}</dd>
          </div>
        )}
      </dl>

      <ul className="mt-6 space-y-2.5 text-[15px] text-navy">
        {list.map((f) => (
          <li key={f.en} className="flex gap-2.5">
            <Check size={18} className="mt-0.5 shrink-0 text-[#2b7a0b]" aria-hidden /> {t(f)}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/app" data-testid="success-start" className="inline-flex h-13 min-h-12 flex-1 items-center justify-center rounded-full bg-maple px-6 text-[16px] font-bold text-white transition hover:bg-[#a10e15]">
          {t({ en: "Start practising", fr: "Commencer à pratiquer" })}
        </Link>
        {r.receipt_url ? (
          <a href={r.receipt_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-ink-900/15 px-6 text-[15px] font-bold text-ink-900 transition-colors hover:border-ink-900/40">
            <Receipt size={17} aria-hidden /> {t({ en: "View receipt", fr: "Voir le reçu" })} <ExternalLink size={14} aria-hidden />
          </a>
        ) : (
          <Link href="/app/billing" className="inline-flex min-h-12 flex-1 items-center justify-center rounded-full border-2 border-ink-900/15 px-6 text-[15px] font-bold text-ink-900">
            {t({ en: "Billing and receipts", fr: "Facturation et reçus" })}
          </Link>
        )}
      </div>
      <p className="mt-5 text-center text-[13px] leading-relaxed text-slate-ink">
        {t({
          en: "A receipt is also on its way by e-mail. Cancel any time from Billing; your plan stays open until the end of the time you paid for.",
          fr: "Un reçu vous est aussi envoyé par courriel. Annulez quand vous voulez depuis Facturation ; votre forfait reste ouvert jusqu’à la fin de la période payée.",
        })}
      </p>
    </Card>
  );
}
