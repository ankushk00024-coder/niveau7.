"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { PlanCards } from "@/components/billing/PlanCards";
import { PlanCompare } from "@/components/billing/PlanCompare";
import { PlanFaq } from "@/components/billing/PlanFaq";
import { goToCheckout, useBilling } from "@/lib/billing/useBilling";
import { isPlanId, planRank } from "@/lib/billing/catalog";
import { useI18n } from "@/lib/i18n";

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

  // coming from "Get Pro" on the public pricing page: continue to checkout once
  useEffect(() => {
    const p = q.get("plan");
    if (!billing || auto.current || !isPlanId(p) || planRank(p) <= planRank(billing.plan)) return;
    auto.current = true;
    void goToCheckout(p);
  }, [billing, q]);

  return (
    <div className="space-y-10" data-testid="plans-page">
      <header>
        <h1 className="text-[2rem] font-bold tracking-[-0.03em] text-navy">{t({ en: "Plans", fr: "Forfaits" })}</h1>
        <p className="mt-1 max-w-2xl text-[15.5px] text-slate-ink">
          {current === "pro"
            ? t({ en: "You’re on Pro: every feature, full mock tests and PDF packs.", fr: "Vous êtes sur Pro : toutes les fonctions, les examens blancs complets et les recueils PDF." })
            : current === "premium"
              ? t({ en: "You’re on Premium. Move up to Pro any time for full mock tests and PDF packs.", fr: "Vous êtes sur Premium. Passez à Pro quand vous voulez pour les examens blancs complets et les recueils PDF." })
              : t({ en: "You’re on the free plan: writing, listening and vocabulary are free, and every other feature works once a day.", fr: "Vous êtes sur le forfait gratuit : écrit, écoute et vocabulaire gratuits, et les autres fonctions une fois par jour." })}
        </p>
      </header>

      <PlanCards current={current} highlight={current === "premium" ? "pro" : "pro"} />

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
