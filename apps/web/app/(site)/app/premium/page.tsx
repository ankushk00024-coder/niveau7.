"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { PremiumOffer } from "@/components/billing/FeatureGate";
import { FEATURE_LABEL, type Feature } from "@/lib/billing/features";
import { useBilling } from "@/lib/billing/useBilling";
import { useI18n } from "@/lib/i18n";

/** Where learners land when a free allowance runs out (?reason=translate, or ?feature=speaking after a free hour). */
export default function PremiumPage() {
  return (
    <Suspense fallback={null}>
      <Premium />
    </Suspense>
  );
}

function Premium() {
  const { t } = useI18n();
  const router = useRouter();
  const q = useSearchParams();
  const { billing } = useBilling();
  const reason = q.get("reason") === "translate" ? "translate" : undefined;
  const f = q.get("feature");
  const feature = f && f in FEATURE_LABEL ? (f as Feature) : undefined;

  return (
    <div>
      <button type="button" onClick={() => router.back()} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[14px] font-medium text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Back", fr: "Retour" })}
      </button>
      {billing?.has_access && !(feature && (feature === "mock" || feature === "pdfs") && billing.plan !== "pro") ? (
        <section className="mx-auto mt-6 max-w-xl rounded-[24px] border border-navy/[0.06] bg-white p-8 text-center" data-testid="premium-active">
          <CheckCircle2 className="mx-auto text-mint" size={36} />
          <h1 className="mt-3 font-display text-[1.8rem] text-ink">{billing.plan === "pro" ? t({ en: "You’re on Pro", fr: "Vous êtes Pro" }) : t({ en: "You’re on Premium", fr: "Vous êtes Premium" })}</h1>
          <p className="mt-1 text-[15px] text-slate-ink">{t({ en: "Every feature and unlimited translations are yours.", fr: "Toutes les fonctions et les traductions illimitées sont à vous." })}</p>
          <Link href="/app/train" className="mt-5 inline-flex h-11 items-center rounded-full bg-ink-900 px-6 text-[15px] font-semibold text-white">
            {t({ en: "Back to practice", fr: "Retour à la pratique" })}
          </Link>
        </section>
      ) : (
        <PremiumOffer feature={reason ? undefined : feature} used={!reason && !!feature} reason={reason} />
      )}
    </div>
  );
}
