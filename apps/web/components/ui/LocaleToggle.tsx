"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { rememberLocale, useI18n, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/**
 * EN/FR switch. On public pages (inside <LocaleScope>) it is two real links to the same page in the other language, so
 * search engines can follow them; in the app it switches the interface language in place.
 */
export function LocaleToggle({ dark = false, className }: { dark?: boolean; className?: string }) {
  const { locale, setLocale, hrefFor } = useI18n();
  const uid = useId();
  const pill = (l: Locale) =>
    locale === l && (
      <motion.span
        layoutId={`loc-pill-${uid}`}
        className={cn("absolute inset-0 -z-10 rounded-full", dark ? "bg-white" : "bg-navy")}
        transition={{ type: "spring", stiffness: 500, damping: 35 }}
      />
    );
  const item = (l: Locale) => cn("relative z-10 rounded-full px-2.5 py-1 uppercase transition-colors", locale === l && (dark ? "text-ink-900" : "text-white"));
  const box = cn("relative flex rounded-full p-0.5 text-[11px] font-semibold", dark ? "bg-white/[0.08] text-white/60" : "bg-navy/[0.06] text-navy/80", className);

  if (hrefFor) {
    return (
      <nav aria-label="Language" className={box} data-testid="lang-switch">
        {(["en", "fr"] as Locale[]).map((l) => (
          <a
            key={l}
            href={hrefFor(l)}
            hrefLang={l === "fr" ? "fr-CA" : "en-CA"}
            lang={l === "fr" ? "fr-CA" : "en-CA"}
            aria-current={locale === l ? "page" : undefined}
            aria-label={l === "fr" ? "Français" : "English"}
            onClick={() => rememberLocale(l)}
            className={item(l)}
          >
            {pill(l)}
            {l}
          </a>
        ))}
      </nav>
    );
  }

  return (
    <div role="radiogroup" aria-label="Language" className={box}>
      {(["en", "fr"] as Locale[]).map((l) => (
        <button key={l} role="radio" aria-checked={locale === l} onClick={() => setLocale(l)} className={item(l)}>
          {pill(l)}
          {l}
        </button>
      ))}
    </div>
  );
}
