"use client";

/** The learner's own low price (Home and Plans), the $11 thank-you or the New Year one: what it costs, for how long, what it costs after, and until when it is open. */
import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { formatPrice } from "@/lib/billing/catalog";
import { billingErrorText, goToCheckout } from "@/lib/billing/useBilling";
import { loadData } from "@/lib/data/lazy";
import { formatDate } from "@/lib/goals";
import { useI18n } from "@/lib/i18n";
import { useLoyaltyOffer } from "@/lib/loyalty/useOffer";

const HIDE = "p7.offer.hidden"; // local day it was closed on
const today = () => new Date().toLocaleDateString("en-CA");

export function ThankYouOffer({ closable = false }: { closable?: boolean }) {
  const { t, locale } = useI18n();
  const offer = useLoyaltyOffer();
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const show = offer?.state === "open" && !hidden;
  useEffect(() => {
    try {
      if (closable && localStorage.getItem(HIDE) === today()) setHidden(true);
    } catch {}
  }, [closable]);
  useEffect(() => {
    if (show) loadData().then((d) => d.loyaltyOfferSeen()).catch(() => {});
  }, [show]);
  if (!show || !offer) return null;
  const p = (c: number) => formatPrice(c, "cad", locale);
  const ny = offer.kind === "new_year";
  const end = formatDate(new Date(offer.ends_at).toLocaleDateString("en-CA"), locale, { month: "long", day: "numeric" });

  async function buy() {
    setBusy(true);
    setErr(null);
    setErr(await goToCheckout("premium_monthly"));
    setBusy(false);
  }
  return (
    <section className="relative rounded-[26px] bg-ink-900 p-5 text-white sm:p-7" aria-labelledby="offer-title" data-testid="thank-you-offer">
      {closable && (
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(HIDE, today());
            } catch {}
            setHidden(true);
          }}
          className="absolute right-2.5 top-2.5 grid h-11 w-11 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white"
          aria-label={t({ en: "Hide for today", fr: "Masquer pour aujourd’hui" })}
        >
          <X size={18} />
        </button>
      )}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <div className={closable ? "pr-10" : ""}>
          <h2 id="offer-title" className="text-[1.4rem] font-bold leading-tight sm:text-[1.6rem]">
            {ny
              ? t({ en: "Is Canadian PR your New Year’s resolution?", fr: "La RP canadienne, votre résolution du Nouvel An ?" })
              : t({ en: "You practise so regularly, this price is for you", fr: "Vous pratiquez si régulièrement que ce prix est pour vous" })}
          </h2>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/85">
            {ny && t({ en: "French can add up to 50 points to your Express Entry score. Here is a small gift to help you start. ", fr: "Le français peut ajouter jusqu’à 50 points à votre score Entrée express. Voici un petit cadeau pour vous aider à commencer. " })}
            {t({
              en: `Premium for ${p(offer.price)} a month for your first ${offer.months} months, then ${p(offer.full)} a month. Every practice feature, no daily limits. Cancel any time.`,
              fr: `Premium à ${p(offer.price)} par mois pendant vos ${offer.months} premiers mois, puis ${p(offer.full)} par mois. Toutes les fonctions de pratique, sans limite quotidienne. Annulable à tout moment.`,
            })}
          </p>
        </div>
        <div className="shrink-0 lg:w-[270px]">
          <p className="flex items-baseline gap-2">
            <span className="text-[2.6rem] font-bold leading-none tracking-[-0.03em]">{p(offer.price)}</span>
            <s className="text-[1.15rem] text-white/75">
              <span className="sr-only">{t({ en: "instead of ", fr: "au lieu de " })}</span>
              {p(offer.full)}
            </s>
            <span className="text-[14px] text-white/85">{t({ en: "CAD / month", fr: "CAD / mois" })}</span>
          </p>
          <button type="button" onClick={buy} disabled={busy} className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-maple px-6 text-[16px] font-bold text-white transition-colors hover:bg-[#b00f17]" data-testid="offer-buy">
            {busy && <Loader2 size={17} className="animate-spin" />}
            {t({ en: `Get Premium for ${p(offer.price)}`, fr: `Choisir Premium à ${p(offer.price)}` })}
          </button>
          <p className="mt-2 text-[13px] text-white/85">{ny ? t({ en: `New Year price, open until the end of ${end}.`, fr: `Prix du Nouvel An, jusqu’à la fin du ${end}.` }) : t({ en: `Yours until the end of ${end}.`, fr: `À vous jusqu’à la fin du ${end}.` })}</p>
        </div>
      </div>
      {err && (
        <p role="alert" className="mt-4 rounded-xl bg-white px-4 py-3 text-[14.5px] font-semibold text-maple">
          {billingErrorText(err, t)}
        </p>
      )}
    </section>
  );
}
