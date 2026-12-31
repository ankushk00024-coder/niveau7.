"use client";

import { MyOfferNote } from "@/components/referral/ReferralBanner";
import { ThankYouOffer } from "@/components/billing/ThankYouOffer";
import { useLoyaltyOffer } from "@/lib/loyalty/useOffer";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { PlanCards } from "@/components/billing/PlanCards";
import { PlanCompare } from "@/components/billing/PlanCompare";
import { PlanFaq } from "@/components/billing/PlanFaq";
import { goToCheckout, isComplimentary, useBilling } from "@/lib/billing/useBilling";
import { isPlanId, planRank, SOLD_TERMS } from "@/lib/billing/catalog";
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
  const mine = useLoyaltyOffer();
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
      {current === "free" && (mine ? <ThankYouOffer /> : <MyOfferNote />)}
      {current === "free" && <FreeBreak until={q.get("break_until")} feature={q.get("feature")} />}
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

      <PlanCards current={current} currentPlan={billing?.subscription?.plan_id} startMonths={SOLD_TERMS.find((m) => String(m) === q.get("months"))} highlight="pro" complimentary={comp} />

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

/** The 30-minute pause after very heavy free practice (decided by the server): when free practice opens again, live. */
function FreeBreak({ until, feature }: { until: string | null; feature: string | null }) {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);
  const end = until ? Date.parse(until) : NaN;
  if (!until || Number.isNaN(end)) return null;
  const left = Math.max(0, Math.ceil((end - now) / 60_000));
  const at = new Date(end).toLocaleTimeString(locale === "fr" ? "fr-CA" : "en-CA", { hour: "numeric", minute: "2-digit" });
  const back = feature === "listening" ? "/app/listen" : feature === "vocab" ? "/app/vocab" : feature === "basics" ? "/app/basics" : "/app/write";
  return (
    <div className="rounded-[24px] bg-ink-900 p-6 text-white sm:p-8" role="status" data-testid="free-break">
      <h2 className="text-[clamp(1.4rem,4vw,1.9rem)] font-bold leading-tight">
        {left > 0 ? t({ en: "Free practice is taking a short break", fr: "La pratique gratuite fait une courte pause" }) : t({ en: "Free practice is open again", fr: "La pratique gratuite est de nouveau ouverte" })}
      </h2>
      <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-white/85">
        {left > 0
          ? t({
              en: `You’ve practised a lot on the free plan. Free practice opens again at ${at} (in ${left} min). Your progress is saved. With Premium you never wait, and you get every feature.`,
              fr: `Vous avez beaucoup pratiqué avec le forfait gratuit. La pratique gratuite rouvre à ${at} (dans ${left} min). Vos progrès sont enregistrés. Avec Premium, aucune attente et toutes les fonctions.`,
            })
          : t({ en: "Welcome back. Your progress is right where you left it.", fr: "Bon retour. Vos progrès sont là où vous les avez laissés." })}
      </p>
      {left === 0 && (
        <Link href={back} className="mt-4 inline-flex h-11 items-center rounded-xl bg-white px-5 text-[15px] font-bold text-ink-900">
          {t({ en: "Continue practising", fr: "Continuer à pratiquer" })}
        </Link>
      )}
    </div>
  );
}
