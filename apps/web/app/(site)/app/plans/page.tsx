"use client";

import { MyOfferNote } from "@/components/referral/ReferralBanner";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { PlanCards } from "@/components/billing/PlanCards";
import { PlanCompare } from "@/components/billing/PlanCompare";
import { PlanFaq } from "@/components/billing/PlanFaq";
import { goToCheckout, isComplimentary, useBilling } from "@/lib/billing/useBilling";
import { isPlanId, planRank } from "@/lib/billing/catalog";
import { useI18n } from "@/lib/i18n";
import { FEATURE_LABEL, FREE_TRY_MINUTES, type Feature } from "@/lib/billing/features";

/** Plans and pricing inside the app: the two plans, what each includes, and questions. */
export default function PlansPage() {
  return (
    <Suspense fallback={null}>
      <Plans />
    </Suspense>
  );
}

function Plans() {
  const { t } = useI18n();
  const { billing } = useBilling();
  const q = useSearchParams();
  const auto = useRef(false);
  const current = billing?.plan ?? null;
  const comp = isComplimentary(billing);
  const ended = q.get("trial_over");
  const endedFeature = ended && ended in FEATURE_LABEL ? (ended as Feature) : null;

  // coming from "Get Pro" on the public pricing page: continue to checkout once
  useEffect(() => {
    const p = q.get("plan");
    if (!billing || auto.current || !isPlanId(p) || planRank(p) <= planRank(billing.plan)) return;
    auto.current = true;
    void goToCheckout(p);
  }, [billing, q]);

  return (
    <div className="space-y-10" data-testid="plans-page">
      {current === "free" && <MyOfferNote />}
      {endedFeature && current === "free" && (
        <div className="rounded-[24px] bg-ink-900 p-6 text-white sm:p-8" role="status" data-testid="trial-over">
          <h2 className="text-[clamp(1.4rem,4vw,1.9rem)] font-bold leading-tight">{t({ en: "Your free trial for today is over", fr: "Votre essai gratuit du jour est terminé" })}</h2>
          <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-white/85">
            {t({
              en: `${t(FEATURE_LABEL[endedFeature])}: your ${FREE_TRY_MINUTES} free minutes are used. To keep going, choose a plan below, or come back tomorrow for ${FREE_TRY_MINUTES} more minutes.`,
              fr: `${t(FEATURE_LABEL[endedFeature])} : vos ${FREE_TRY_MINUTES} minutes gratuites sont utilisées. Pour continuer, choisissez un forfait ci-dessous, ou revenez demain pour ${FREE_TRY_MINUTES} minutes de plus.`,
            })}
          </p>
        </div>
      )}
      <header>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-navy">{t({ en: "Plans", fr: "Forfaits" })}</h1>
        <p className="mt-1 max-w-2xl text-[15.5px] text-slate-ink">
          {comp
            ? t({ en: "The Parlé 7 team gave you free access to everything: every Premium and Pro feature, including full mock tests and PDF packs. Nothing to pay.", fr: "L’équipe Parlé 7 vous a offert l’accès à tout : toutes les fonctions Premium et Pro, y compris les examens blancs complets et les recueils PDF. Rien à payer." })
            : current === "pro"
            ? t({ en: "You’re on Pro: every feature, full mock tests and PDF packs.", fr: "Vous êtes sur Pro : toutes les fonctions, les examens blancs complets et les recueils PDF." })
            : current === "premium"
              ? t({ en: "You’re on Premium. Move up to Pro any time for full mock tests and PDF packs.", fr: "Vous êtes sur Premium. Passez à Pro quand vous voulez pour les examens blancs complets et les recueils PDF." })
              : t({ en: "You’re on the free plan: writing, listening and vocabulary are free, and every other feature can be tried for 5 minutes a day.", fr: "Vous êtes sur le forfait gratuit : écrit, écoute et vocabulaire gratuits, et les autres fonctions à essayer 5 minutes par jour." })}
        </p>
      </header>

      <PlanCards current={current} currentPlan={billing?.subscription?.plan_id} highlight="pro" complimentary={comp} />

      <section aria-labelledby="compare-title">
        <h2 id="compare-title" className="mb-4 text-[1.4rem] font-bold text-navy">
          {t({ en: "Compare plans", fr: "Comparer les forfaits" })}
        </h2>
        <PlanCompare />
      </section>

      <PlanFaq />

      <p className="pb-4 text-[14px] text-slate-ink">
        {t({ en: "Invoices, card and cancelling: ", fr: "Factures, carte et annulation : " })}
        <Link href="/app/billing" className="font-bold text-navy underline underline-offset-4">
          {t({ en: "Billing", fr: "Facturation" })}
        </Link>
      </p>
    </div>
  );
}
