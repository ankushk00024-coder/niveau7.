"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Gift, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { loadData } from "@/lib/data/lazy";
import { readRef } from "@/lib/referral/client";
import { MONTHLY_ONLY, offerSentence, SLUG_RE, type Offer } from "@/lib/referral/shared";

/**
 * Public pages: someone who came through a creator's link (/r/<slug> → ?ref=<slug>, or the 30-day cookie) sees the creator's
 * offer and that it's applied automatically at checkout. Nothing shows when the link has no live code.
 */
export function ReferralBanner({ cta = true }: { cta?: boolean }) {
  const { t, locale, lp } = useI18n();
  const fr = locale === "fr";
  const [offer, setOffer] = useState<Offer | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let slug = new URLSearchParams(window.location.search).get("ref")?.toLowerCase() ?? "";
    if (!SLUG_RE.test(slug)) slug = readRef()?.slug ?? "";
    if (!slug) return;
    try {
      if (sessionStorage.getItem(`p7.refHide.${slug}`)) return;
    } catch {}
    let alive = true;
    loadData()
      .then((d) => d.referralInfo(slug))
      .then((r) => alive && r?.offer && setOffer(r.offer))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const close = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(`p7.refHide.${new URLSearchParams(window.location.search).get("ref") ?? readRef()?.slug ?? ""}`, "1");
    } catch {}
  };

  return (
    <AnimatePresence>
      {offer && !hidden && (
        <motion.aside
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 16, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 26, delay: 0.6 }}
          className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-50 mx-auto max-w-xl rounded-2xl border border-ink-900/10 bg-white p-3.5 shadow-[0_24px_60px_-24px_rgba(10,26,80,0.45)] sm:bottom-6"
          aria-label={t({ en: "Your creator offer", fr: "Votre offre de créateur" })}
          data-testid="referral-banner"
        >
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-maple-400 text-white">
              <Gift size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold leading-snug text-ink-900">
                {fr ? `${offer.creator} vous offre ${offerSentence(offer, true)}.` : `${offer.creator} gave you ${offerSentence(offer)}.`}
              </p>
              <p className="mt-0.5 text-[13px] text-ink/75">
                {t({ en: "Code", fr: "Code" })} <span className="rounded-md bg-ink-900/[0.06] px-1.5 py-px font-mono font-bold text-ink-900">{offer.code}</span>
                {" · "}
                {t({ en: "applied automatically when you subscribe.", fr: "appliqué automatiquement à l’abonnement." })} {t(MONTHLY_ONLY)}
              </p>
              {cta && (
                <Link href={lp("/sign-in")} className="mt-2.5 inline-flex h-9 items-center rounded-xl bg-ink-900 px-4 text-[13.5px] font-bold text-white transition hover:bg-ink">
                  {t({ en: "Start free", fr: "Commencer gratuitement" })}
                </Link>
              )}
            </div>
            <button type="button" onClick={close} className="-mr-1 -mt-1 rounded-lg p-1.5 text-ink/60 hover:bg-ink-900/5 hover:text-ink-900" aria-label={t({ en: "Close", fr: "Fermer" })}>
              <X size={16} />
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

/** Inside the app (plans, billing): the learner's own creator offer, if their creator has a live code. */
export function MyOfferNote() {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      loadData()
        .then((d) => d.myReferralOffer())
        .then((o) => alive && setOffer(o))
        .catch(() => {});
    load();
    // a creator link opened while signed in can change whose offer this is (AppShell fires this after attaching)
    window.addEventListener("p7:referral", load);
    return () => {
      alive = false;
      window.removeEventListener("p7:referral", load);
    };
  }, []);
  if (!offer) return null;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-maple-400/25 bg-maple-400/[0.06] p-4" data-testid="my-offer">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-maple-400 text-white">
        <Gift size={17} />
      </span>
      <div className="min-w-0 text-[14px]">
        <p className="font-bold text-ink-900">{fr ? `Offre de ${offer.creator} : ${offerSentence(offer, true)}.` : `${offer.creator}’s offer: ${offerSentence(offer)}.`}</p>
        <p className="mt-0.5 text-ink/75">
          {t({ en: "Code", fr: "Code" })} <span className="font-mono font-bold text-ink-900">{offer.code}</span>{" "}
          {t({
            en: "is applied automatically at checkout. You’ll see the lower price before you pay.",
            fr: "est appliqué automatiquement au paiement. Vous verrez le prix réduit avant de payer.",
          })}{" "}
          {t(MONTHLY_ONLY)}
        </p>
      </div>
    </div>
  );
}
