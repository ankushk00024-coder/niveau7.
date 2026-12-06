"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect } from "react";
import { X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n, type Bi } from "@/lib/i18n";
import type { PaywallTrigger } from "@/lib/types";
import { formatMoney, type Currency } from "@/lib/billing/guarantee";
import { isComplimentary, useBilling } from "@/lib/billing/useBilling";
import { PREMIUM_LIST } from "@/lib/billing/plans-copy";
import { PlanCards } from "./PlanCards";

/** Money formatting kept for other screens (reviews, results). */
export function formatPrice(cents: number, locale: "en" | "fr", currency: Currency = "CAD") {
  return formatMoney(cents, currency, locale);
}

/** What Premium includes (kept for older screens; the plan cards use lib/billing/plans-copy.ts). */
export const PREMIUM_FEATURES: Bi[] = PREMIUM_LIST;

const COPY: Record<PaywallTrigger, Bi> = {
  weekly_limit: { en: "Keep going with a plan", fr: "Continuez avec un forfait" },
  diagnostic_result: { en: "Your starting point is in. Now take the shortest path to NCLC 7.", fr: "Votre point de départ est prêt. Prenez maintenant le chemin le plus court vers le NCLC 7." },
  mock: { en: "Full mock tests are part of Pro", fr: "Les examens blancs complets sont inclus dans Pro" },
  manual: { en: "Choose your plan", fr: "Choisissez votre forfait" },
};

/** The two plans in a sheet. Access is granted by the server after Stripe confirms the payment. */
export function Paywall({ open, trigger, onClose }: { open: boolean; trigger: PaywallTrigger; onClose: () => void; onUnlocked?: () => void }) {
  const { t } = useI18n();
  const { billing } = useBilling();

  useEffect(() => {
    if (!open) return;
    data.track({ name: "paywall_viewed", props: { trigger } });
  }, [open, trigger]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/60 sm:place-items-center sm:p-4" onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="paywall-title"
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 40 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-[28px] bg-light p-5 pb-[max(env(safe-area-inset-bottom),20px)] sm:rounded-[28px] sm:p-8"
            data-testid="paywall"
          >
            <button type="button" onClick={onClose} aria-label={t({ en: "Close", fr: "Fermer" })} className="absolute right-4 top-4 rounded-full p-2 text-slate-ink hover:bg-white">
              <X size={20} />
            </button>
            <h2 id="paywall-title" className="pr-10 text-[1.6rem] font-bold leading-[1.15] text-navy">
              {t(COPY[trigger])}
            </h2>
            <div className="mt-4">
              <PlanCards current={billing?.plan ?? "free"} currentPlan={billing?.subscription?.plan_id} highlight={trigger === "mock" ? "pro" : "premium"} compact complimentary={isComplimentary(billing)} />
            </div>
            <p className="mt-4 text-center text-[13.5px] leading-relaxed text-slate-ink">
              {t({
                en: "Secure payment by Stripe: card, Apple Pay or Google Pay. Renews monthly until you cancel. ",
                fr: "Paiement sécurisé par Stripe : carte, Apple Pay ou Google Pay. Renouvelé chaque mois jusqu’à l’annulation. ",
              })}
              <Link href="/terms#s4" className="underline underline-offset-4">
                {t({ en: "Terms", fr: "Conditions" })}
              </Link>
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
