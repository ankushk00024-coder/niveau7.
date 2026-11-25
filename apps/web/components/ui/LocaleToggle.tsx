"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { useI18n, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export function LocaleToggle({ dark = false, className }: { dark?: boolean; className?: string }) {
  const { locale, setLocale } = useI18n();
  const uid = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn("relative flex rounded-full p-0.5 text-[11px] font-semibold", dark ? "bg-white/[0.08] text-white/60" : "bg-navy/[0.06] text-navy/80", className)}
    >
      {(["en", "fr"] as Locale[]).map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={locale === l}
          onClick={() => setLocale(l)}
          className={cn("relative z-10 rounded-full px-2.5 py-1 uppercase transition-colors", locale === l && (dark ? "text-ink-900" : "text-white"))}
        >
          {locale === l && (
            <motion.span
              layoutId={`loc-pill-${uid}`}
              className={cn("absolute inset-0 -z-10 rounded-full", dark ? "bg-white" : "bg-navy")}
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
            />
          )}
          {l}
        </button>
      ))}
    </div>
  );
}
