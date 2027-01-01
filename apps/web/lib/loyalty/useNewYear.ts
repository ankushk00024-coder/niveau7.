"use client";

/** The New Year price while its week is on (the server decides), else null. While it is on, creators' codes are closed. */
import { useEffect, useState } from "react";

export type NewYear = { price: number; full: number; months: number; ends_at: string };

export function useNewYear(): NewYear | null {
  const [o, setO] = useState<NewYear | null>(null);
  useEffect(() => {
    const now = Date.now();
    if (now < Date.UTC(2026, 11, 31) || now > Date.UTC(2027, 0, 9)) return; // no request outside the week
    fetch("/api/offers/new-year")
      .then((r) => r.json())
      .then((j: { offer: NewYear | null }) => j.offer && Date.parse(j.offer.ends_at) > Date.now() && setO(j.offer))
      .catch(() => {});
  }, []);
  return o;
}

/** "January 7" / "7 janvier", in Canada. */
export const lastDay = (o: NewYear, locale: "en" | "fr") =>
  new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", { month: "long", day: "numeric", timeZone: "America/Toronto" }).format(new Date(o.ends_at));
