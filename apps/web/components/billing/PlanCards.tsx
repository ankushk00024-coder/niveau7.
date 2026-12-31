"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Check, Loader2, Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { formatPrice, monthsOf, planId as idFor, planRank, PLANS, savingOf, SOLD_TERMS, termLabel, type PlanId, type PlanTier, type Term } from "@/lib/billing/catalog";
import { PREMIUM_LIST, PRO_LIST, PRO_SHORT } from "@/lib/billing/plans-copy";
import { billingErrorText, goToCheckout } from "@/lib/billing/useBilling";
import { useLoyaltyOffer } from "@/lib/loyalty/useOffer";
import { cn } from "@/lib/cn";

type Current = "free" | "premium" | "pro" | null;

/**
 * Premium and Pro side by side (two columns on laptops, stacked on phones). Pro-only lines are crossed out on Premium.
 * `signedOut` = the public pricing page: buttons go to sign-up and come back to the plans page.
 */
export function PlanCards({
  current = null,
  currentPlan = null,
  signedOut = false,
  highlight = "pro",
  compact = false,
  complimentary = false,
  startMonths = null,
}: {
  /** the length to open on (from a link), when the learner has no plan of their own */
  startMonths?: Term | null;
  /** access given by the team: both plans are included, nothing to buy */
  complimentary?: boolean;
  current?: Current;
  /** the learner's exact Stripe plan (tier + term), when they have a subscription */
  currentPlan?: string | null;
  signedOut?: boolean;
  highlight?: "premium" | "pro";
  compact?: boolean;
}) {
  const { t, locale } = useI18n();
  const reduce = useReducedMotion();
  const loyal = useLoyaltyOffer();
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const have = planRank(current ?? "free");
  const haveMonths = currentPlan ? monthsOf(currentPlan) : null;
  // the term picker starts on the learner's own term (1 month for everyone else)
  const [months, setMonths] = useState<Term>(haveMonths ?? startMonths ?? 1);
  // the subscription usually arrives after the first render: open on the learner's own term once it does
  const synced = useRef(false);
  useEffect(() => {
    if (haveMonths != null && !synced.current) {
      synced.current = true;
      setMonths(haveMonths);
    }
  }, [haveMonths]);

  // with an own low price open ($11 or New Year), 3 months of it cost less than the 3-month plan: that one isn't shown
  const lowPrice = !signedOut && !complimentary && have === 0 && loyal?.state === "open";
  const terms = SOLD_TERMS.filter((m) => !(m === 3 && lowPrice));
  if (haveMonths && !terms.includes(haveMonths)) terms.push(haveMonths);
  const term = terms.includes(months) ? months : 1;

  async function buy(id: PlanId) {
    setBusy(id);
    setErr(null);
    setErr(await goToCheckout(id));
    setBusy(null);
  }

  const card = (tier: PlanTier) => {
    const months = term;
    const id = idFor(tier, months);
    const plan = PLANS[id];
    const pro = tier === "pro";
    const sameTier = complimentary || have === planRank(id);
    // with a subscription, "mine" means the same plan and the same term; complimentary access has no term
    const mine = complimentary || (sameTier && (haveMonths == null || haveMonths === months));
    const switchTerm = !signedOut && sameTier && !mine; // same plan, another term
    // a regular free learner's own thank-you price: monthly Premium only
    const own = !signedOut && !complimentary && have === 0 && id === "premium_monthly" && loyal?.state === "open" ? loyal : null;
    const normal = formatPrice(plan.amount, plan.currency, locale);
    const price = own ? formatPrice(own.price, plan.currency, locale) : normal;
    const per = months === 1 ? t({ en: "/month", fr: "/mois" }) : months === 12 ? t({ en: "/year", fr: "/an" }) : t({ en: ` for ${months} months`, fr: ` pour ${months} mois` });
    const upgrade = !signedOut && have === 1 && pro; // already on Premium, looking at Pro
    const downgrade = !signedOut && have > planRank(id); // on Pro, looking at Premium
    const label = complimentary
      ? t({ en: "Included in your free access", fr: "Inclus dans votre accès offert" })
      : mine
      ? pro
        ? t({ en: "You have Pro", fr: "Vous avez Pro" })
        : t({ en: "You already have Premium", fr: "Vous avez déjà Premium" })
      : signedOut
        ? pro
          ? t({ en: "Get Pro", fr: "Choisir Pro" })
          : t({ en: "Get Premium", fr: "Choisir Premium" })
        : switchTerm
          ? t({ en: `Switch to ${termLabel(months, "en")}, ${price}`, fr: `Passer à ${termLabel(months, "fr")}, ${price}` })
          : downgrade
            ? t({ en: "Switch to Premium", fr: "Passer à Premium" })
            : upgrade
              ? t({ en: `Upgrade to Pro, ${price}${per}`, fr: `Passer à Pro, ${price}${per}` })
              : pro
                ? t({ en: `Get Pro for ${price}${per}`, fr: `Choisir Pro, ${price}${per}` })
                : t({ en: `Get Premium for ${price}${per}`, fr: `Choisir Premium, ${price}${per}` });
    const btn = cn(
      "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full text-[16px] font-bold transition-colors disabled:opacity-100",
      mine
        ? "border-2 border-[#2b7a0b]/30 bg-[#2b7a0b]/[0.07] text-[#1f5c08]"
        : downgrade
          ? "border-2 border-navy/15 bg-white text-navy hover:border-navy/35"
          : pro
            ? "bg-maple text-white hover:bg-[#b00f17]"
            : "bg-ink-900 text-white hover:bg-navy",
    );
    const top = highlight === (pro ? "pro" : "premium");
    return (
      <motion.article
        key={tier}
        initial={reduce ? false : { y: 16, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, delay: pro ? 0.08 : 0 }}
        className={cn("relative flex flex-col rounded-[26px] border-2 bg-white p-6 sm:p-7", top ? "border-maple shadow-[0_18px_50px_-24px_rgba(211,18,28,0.45)]" : "border-navy/[0.08]")}
        data-testid={`plan-${pro ? "pro" : "premium"}`}
        aria-labelledby={`plan-${id}-title`}
      >
        {mine && (
          <span className="absolute -top-3.5 right-6 inline-flex items-center gap-1.5 rounded-full bg-[#2b7a0b] px-3 py-1 text-[12.5px] font-bold text-white" data-testid="plan-active">
            <BadgeCheck size={14} aria-hidden /> {complimentary ? t({ en: "Included", fr: "Inclus" }) : t({ en: "Active", fr: "Actif" })}
          </span>
        )}
        {pro && (
          <span className="absolute -top-3.5 left-6 inline-flex items-center gap-1.5 rounded-full bg-maple px-3 py-1 text-[12.5px] font-bold text-white">
            <Sparkles size={13} aria-hidden /> {t({ en: "For exam month", fr: "Pour le mois de l’examen" })}
          </span>
        )}
        <h3 id={`plan-${id}-title`} className="text-[1.35rem] font-bold text-navy">
          {pro ? "Pro" : "Premium"}
        </h3>
        <p className="mt-1 min-h-[2.75rem] text-[14.5px] leading-snug text-slate-ink">
          {upgrade
            ? t({ en: "You already have Premium. Add the full mock tests and the PDF question packs with Pro.", fr: "Vous avez déjà Premium. Ajoutez les examens blancs complets et les recueils PDF avec Pro." })
            : mine && pro
              ? t({ en: "Every feature is open, with full mock tests and PDF question packs.", fr: "Toutes les fonctions sont ouvertes, avec les examens blancs complets et les recueils PDF." })
              : mine
                ? t({ en: "Every practice feature is open to you, with no limits.", fr: "Toutes les fonctions de pratique vous sont ouvertes, sans limite." })
                : pro
                  ? t({ en: "Everything in Premium, plus full mock tests and PDF question packs.", fr: "Tout Premium, plus les examens blancs complets et les recueils PDF." })
                  : t({ en: "Every feature to reach NCLC 7, unlimited.", fr: "Toutes les fonctions pour atteindre le NCLC 7, sans limite." })}
        </p>
        <div className="mt-4 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
          <span className="text-[2.6rem] font-bold leading-none tracking-[-0.03em] text-navy" data-testid={`plan-price-${tier}`}>{price}</span>
          {own && (
            <s className="text-[1.15rem] text-slate-ink">
              <span className="sr-only">{t({ en: "instead of ", fr: "au lieu de " })}</span>
              {normal}
            </s>
          )}
          <span className="text-[14.5px] text-slate-ink">
            {months === 1 ? t({ en: "CAD / month", fr: "CAD / mois" }) : months === 12 ? t({ en: "CAD / year", fr: "CAD / an" }) : t({ en: `CAD for ${months} months`, fr: `CAD pour ${months} mois` })}
          </span>
          {savingOf(plan) > 0 && (
            <span className="rounded-full bg-[#2b7a0b]/10 px-2 py-0.5 text-[12.5px] font-bold text-[#1f5c08]">{t({ en: `Save ${formatPrice(savingOf(plan), "cad", "en")}`, fr: `${formatPrice(savingOf(plan), "cad", "fr")} de moins` })}</span>
          )}
        </div>
        <p className="mt-1 text-[13px] text-slate-ink">
          {own
            ? t({ en: `Your price for the first ${own.months} months, then ${normal} a month. Cancel any time.`, fr: `Votre prix pendant les ${own.months} premiers mois, puis ${normal} par mois. Annulable à tout moment.` })
            : months === 1
            ? t({ en: "Renews monthly. Cancel any time.", fr: "Renouvelé chaque mois. Annulable à tout moment." })
            : t({
                en: `That’s ${formatPrice(Math.round(plan.amount / months), "cad", "en")} a month, in one payment. Renews ${months === 12 ? "every year" : `every ${months} months`}; cancel any time.`,
                fr: `Soit ${formatPrice(Math.round(plan.amount / months), "cad", "fr")} par mois, en un paiement. Renouvelé ${months === 12 ? "chaque année" : `tous les ${months} mois`} ; annulable à tout moment.`,
              })}
        </p>

        <div className="mt-5">
          {signedOut ? (
            <Link href={`/sign-in?mode=signup&next=${encodeURIComponent(`/app/plans?plan=${id}`)}`} className={btn} data-testid={`plan-cta-${pro ? "pro" : "premium"}`}>
              {label}
            </Link>
          ) : (
            <button type="button" disabled={mine || !!busy} onClick={() => buy(id)} className={btn} data-testid={`plan-cta-${pro ? "pro" : "premium"}`}>
              {busy === id && <Loader2 size={17} className="animate-spin" />}
              {mine && <BadgeCheck size={18} aria-hidden />}
              {label}
            </button>
          )}
          {upgrade && (
            <p className="mt-2 text-center text-[13px] text-slate-ink" data-testid="upgrade-note">
              {t({ en: "Your unused Premium time is credited, so you only pay the difference.", fr: "Le temps Premium non utilisé est crédité : vous ne payez que la différence." })}
            </p>
          )}
          {switchTerm && (
            <p className="mt-2 text-center text-[13px] text-slate-ink">
              {months > (haveMonths ?? 1)
                ? t({ en: "Your unused time is credited, so you only pay the difference today.", fr: "Le temps non utilisé est crédité : vous ne payez que la différence aujourd’hui." })
                : t({ en: "Unused time is credited to your next invoice.", fr: "Le temps non utilisé est crédité sur votre prochaine facture." })}
            </p>
          )}
          {downgrade && (
            <p className="mt-2 text-center text-[13px] text-slate-ink">
              {t({ en: "Unused Pro time is credited to your next invoice.", fr: "Le temps Pro non utilisé est crédité sur votre prochaine facture." })}
            </p>
          )}
        </div>

        <div className="mt-6 border-t border-navy/[0.07] pt-5">
          <p className="text-[14px] font-bold text-navy">{pro ? t({ en: "Everything in Premium, plus:", fr: "Tout Premium, plus :" }) : t({ en: "What you get:", fr: "Ce que vous obtenez :" })}</p>
          <ul className="mt-3 space-y-2.5 text-[14.5px] leading-snug">
            {(pro ? PRO_LIST : compact ? PREMIUM_LIST.slice(0, 5) : PREMIUM_LIST).map((x) => (
              <li key={x.en} className="flex gap-2.5 text-navy">
                <Check size={17} className={cn("mt-0.5 shrink-0", pro ? "text-maple" : "text-[#2b7a0b]")} aria-hidden />
                {t(x)}
              </li>
            ))}
            {!pro &&
              PRO_SHORT.map((x) => (
                <li key={x.en} className="flex gap-2.5 text-slate-ink" data-testid="plan-not-included">
                  <X size={17} className="mt-0.5 shrink-0 text-[#9aa6bb]" aria-hidden />
                  <span className="line-through decoration-[#9aa6bb]">{t(x)}</span>
                  <span className="sr-only">{t({ en: "(not included)", fr: "(non inclus)" })}</span>
                </li>
              ))}
          </ul>
        </div>
      </motion.article>
    );
  };

  const yearly = (l: "en" | "fr") => formatPrice(PLANS.premium_12m.amount, "cad", l);

  return (
    <div>
      <div className="mb-4 flex flex-col items-center gap-2.5">
        <div role="radiogroup" aria-label={t({ en: "How long to pay for", fr: "Durée de paiement" })} className="inline-flex flex-wrap justify-center gap-1 rounded-full bg-navy/[0.05] p-1" data-testid="term-picker">
          {terms.sort((a, b) => a - b).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={term === m}
              onClick={() => setMonths(m)}
              className={cn("rounded-full px-4 py-2 text-[14px] font-semibold transition-colors", term === m ? "bg-ink-900 text-white" : "text-navy hover:bg-white")}
            >
              {termLabel(m, locale)}
            </button>
          ))}
        </div>
        {have === 0 && !complimentary && term === 1 && (
          <p className="text-center text-[14px] font-semibold text-[#1f5c08]" data-testid="term-hint">
            {lowPrice
              ? t({ en: `Premium for a year: ${yearly("en")}`, fr: `Premium pour un an : ${yearly("fr")}` })
              : t({ en: `Premium: ${formatPrice(PLANS.premium_3m.amount, "cad", "en")} for 3 months or ${yearly("en")} for a year`, fr: `Premium : ${formatPrice(PLANS.premium_3m.amount, "cad", "fr")} pour 3 mois ou ${yearly("fr")} pour un an` })}
          </p>
        )}
      </div>
      <div className="grid gap-5 pt-3 md:grid-cols-2">
        {card("premium")}
        {card("pro")}
      </div>
      {err && (
        <p role="alert" className="mt-4 text-center text-[15px] font-semibold text-maple">
          {billingErrorText(err, t)}
        </p>
      )}
    </div>
  );
}
