"use client";

/** Time zone picker (teacher's editor and admin). Always a real zone, with the time it is there now, so a wrong choice is easy to spot. */
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { knownZone, myZone, nowIn, ZONE_IDS, zoneName, zonePlace } from "@/lib/instructors/zones";

export function ZoneSelect({ value, onChange, className, disabled, auto, who = "you", tid = "zone-select" }: {
  value: string | null | undefined;
  onChange: (z: string) => void;
  className?: string;
  disabled?: boolean;
  /** Teacher's own device: start with its zone when none is saved. */
  auto?: boolean;
  who?: "you" | "teacher";
  tid?: string;
}) {
  const { t, locale } = useI18n();
  const fr = locale === "fr";
  const v = knownZone(value);
  const mine = myZone();
  const [, tick] = useState(0);
  useEffect(() => {
    const i = setInterval(() => tick((x) => x + 1), 30_000);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    if (auto && !v) onChange(mine);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const all = [...new Set([...(v ? [v] : []), ...(auto ? [mine] : []), ...ZONE_IDS, mine])];
  const away = who === "you" && v && nowIn(v, fr) !== nowIn(mine, fr);
  return (
    <>
      <select value={v ?? ""} onChange={(e) => onChange(e.target.value)} disabled={disabled} className={className} aria-label={who === "you" ? t({ en: "Your time zone", fr: "Votre fuseau horaire" }) : "Time zone"} data-testid={tid}>
        {!v && <option value="" disabled>{t({ en: "Choose a time zone", fr: "Choisissez un fuseau" })}</option>}
        {all.map((z) => <option key={z} value={z}>{zonePlace(z, fr)}</option>)}
      </select>
      <span className="mt-1 block text-[13px] font-normal leading-snug text-slate-ink" data-testid={`${tid}-now`}>
        {!v
          ? t({ en: "Needed before learners can book a demo.", fr: "Nécessaire pour que les apprenants réservent une démo." })
          : `${t({ en: `It’s ${nowIn(v, fr)} there now.`, fr: `Il est ${nowIn(v, fr)} là-bas.` })}${away ? ` ${t({ en: `This device is on ${zoneName(mine, false)}.`, fr: `Cet appareil est à l’${zoneName(mine, true)}.` })}` : ""}`}
      </span>
    </>
  );
}
