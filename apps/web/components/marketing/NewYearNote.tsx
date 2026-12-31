"use client";

/** Public pages, only during the New Year week: the price, what it costs after, and the last day. The server says whether it is on. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { readRef } from "@/lib/referral/client";

type Offer = { price: number; full: number; months: number; ends_at: string };

export function NewYearNote() {
  const { t, locale, lp } = useI18n();
  const [o, setO] = useState<Offer | null>(null);
  useEffect(() => {
    const now = Date.now();
    if (now < Date.UTC(2026, 11, 31) || now > Date.UTC(2027, 0, 9)) return; // no request outside the week
    if (new URLSearchParams(location.search).get("ref") || readRef()) return; // someone else's offer is on screen; the price itself still applies in the app
    fetch("/api/offers/new-year")
      .then((r) => r.json())
      .then((j: { offer: Offer | null }) => j.offer && Date.parse(j.offer.ends_at) > Date.now() && setO(j.offer))
      .catch(() => {});
  }, []);
  if (!o) return null;
  const c = (n: number) => (locale === "fr" ? `${n / 100} $` : `$${n / 100}`);
  const day = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" }).format(new Date(o.ends_at));
  return (
    <section className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6 sm:pb-10 sm:pt-10" aria-label={t({ en: "New Year price", fr: "Prix du Nouvel An" })} data-testid="new-year-note">
      <div className="flex flex-col gap-4 rounded-[24px] bg-ink-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-7">
        <div>
          <h2 className="text-[1.25rem] font-bold leading-snug sm:text-[1.4rem]">{t({ en: "Is Canadian PR your New Year’s resolution?", fr: "La RP canadienne, votre résolution du Nouvel An ?" })}</h2>
          <p className="mt-1.5 text-[15.5px] leading-relaxed text-white/85">
            {t({
              en: `A small gift to start your French: Premium for ${c(o.price)} CAD a month for your first ${o.months} months, then ${c(o.full)}. Open until ${day}.`,
              fr: `Un petit cadeau pour commencer votre français : Premium à ${c(o.price)} CAD par mois pendant vos ${o.months} premiers mois, puis ${c(o.full)}. Jusqu’au ${day}.`,
            })}
          </p>
        </div>
        <Link href={lp("/sign-in")} className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-maple px-6 text-[16px] font-bold text-white transition-colors hover:bg-[#b00f17]">
          {t({ en: "Start with this price", fr: "Commencer à ce prix" })}
        </Link>
      </div>
    </section>
  );
}
