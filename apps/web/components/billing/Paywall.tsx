"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Check, Loader2, X } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n, type Bi } from "@/lib/i18n";
import type { PaywallTrigger } from "@/lib/types";
import { formatMoney, type Currency } from "@/lib/billing/guarantee";
import { DEFAULT_PLAN, formatPrice as formatPlanPrice, PLANS } from "@/lib/billing/catalog";
import { billingErrorText, goToCheckout } from "@/lib/billing/useBilling";

/** Money formatting kept for other screens (reviews, results). */
export function formatPrice(cents: number, locale: "en" | "fr", currency: Currency = "CAD") {
  return formatMoney(cents, currency, locale);
}

const PLAN = PLANS[DEFAULT_PLAN];

/** What Premium includes (one list, used by the paywall, the pricing page and the billing page). */
export const PREMIUM_FEATURES: Bi[] = [
  { en: "Speaking practice with an AI examiner", fr: "L’oral avec un examinateur IA" },
  { en: "Full practice exams and the complete level test", fr: "Examens blancs complets et test de niveau complet" },
  { en: "Reading, pronunciation and opinion practice", fr: "Lecture, prononciation et défense d’opinion" },
  { en: "Study with friends: invite them and follow each other’s progress", fr: "Étudier avec des amis : invitez-les et suivez vos progrès" },
  { en: "Streaks, repeat-mistake reviews, story mode and duels", fr: "Séries, révision des erreurs, mode histoire et duels" },
  { en: "A daily plan built around your weakest skill", fr: "Un plan quotidien centré sur votre point faible" },
];

const COPY: Record<PaywallTrigger, Bi> = {
  weekly_limit: { en: "Keep going with Premium", fr: "Continuez avec Premium" },
  diagnostic_result: { en: "Your starting point is in. Now take the shortest path to NCLC 7.", fr: "Votre point de départ est prêt. Prenez maintenant le chemin le plus court vers le NCLC 7." },
  mock: { en: "Practice exams are part of Premium", fr: "Les examens blancs font partie de Premium" },
  manual: { en: "Parlé 7 Premium", fr: "Parlé 7 Premium" },
};

/** One plan, one button: Stripe Checkout. Access is granted by the server after Stripe confirms the payment. */
export function Paywall({ open, trigger, onClose }: { open: boolean; trigger: PaywallTrigger; onClose: () => void; onUnlocked?: () => void }) {
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const price = formatPlanPrice(PLAN.amount, PLAN.currency, locale);

  useEffect(() => {
    if (!open) return;
    setErr(null);
    data.track({ name: "paywall_viewed", props: { trigger } });
  }, [open, trigger]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, busy, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[80] grid place-items-end bg-ink-950/60 sm:place-items-center" onClick={() => !busy && onClose()}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="paywall-title"
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 40 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-white p-7 sm:rounded-[28px] sm:p-9"
            data-testid="paywall"
          >
            <button type="button" onClick={onClose} disabled={busy} aria-label={t({ en: "Close", fr: "Fermer" })} className="absolute right-4 top-4 rounded-full p-2 text-slate-ink hover:bg-light">
              <X size={20} />
            </button>
            <h2 id="paywall-title" className="font-display pr-8 text-[1.9rem] leading-[1.08] text-ink">
              {t(COPY[trigger])}
            </h2>
            <p className="mt-3 text-[17px] text-slate-ink">
              <span className="font-display text-[2rem] text-ink">{price}</span> {t({ en: "CAD a month. Cancel any time.", fr: "CAD par mois. Annulable à tout moment." })}
            </p>
            <ul className="mt-6 space-y-3">
              {PREMIUM_FEATURES.map((f) => (
                <li key={f.en} className="flex gap-3 text-[16px] leading-snug text-ink">
                  <Check size={19} className="mt-0.5 shrink-0 text-maple" aria-hidden /> {t(f)}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busy}
              data-testid="paywall-buy"
              onClick={async () => {
                setBusy(true);
                setErr(await goToCheckout());
                setBusy(false);
              }}
              className="mt-8 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-maple-400 text-[19px] font-bold text-white transition-colors hover:bg-maple disabled:opacity-60"
            >
              {busy ? <Loader2 size={19} className="animate-spin" /> : t({ en: `Get Premium for ${price}/month`, fr: `Passer à Premium, ${price}/mois` })}
            </button>
            {err && (
              <p role="alert" className="mt-4 text-center text-[15px] text-maple">
                {billingErrorText(err, t)}
              </p>
            )}
            <p className="mt-4 text-center text-[13.5px] leading-relaxed text-slate-ink">
              {t({
                en: "Secure payment by Stripe: card or Apple Pay. Renews monthly until you cancel, plus applicable taxes. ",
                fr: "Paiement sécurisé par Stripe : carte ou Apple Pay. Renouvelé chaque mois jusqu’à l’annulation, taxes applicables en sus. ",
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
