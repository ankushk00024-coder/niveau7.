"use client";

import { ArrowUpRight, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

export const RCIC_URL = "https://college-ic.ca/protecting-the-public/find-an-immigration-consultant";

/** PRD §16: immigration disclaimer on every Strategist screen. */
export function Disclaimer({ dark = false, className }: { dark?: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <p className={cn("flex gap-2 rounded-2xl px-4 py-3 text-[12.5px] leading-relaxed", dark ? "bg-white/[0.05] text-white/60" : "bg-navy/[0.04] text-slate-ink", className)}>
      <Info size={15} className="mt-0.5 shrink-0" />
      <span>
        {t({
          en: "Informational only — not immigration advice. Rules and draws change; confirm with IRCC. For your situation, ",
          fr: "À titre indicatif seulement — ce n’est pas un conseil en immigration. Les règles et les tirages changent ; vérifiez auprès d’IRCC. Pour votre situation, ",
        })}
        <a href={RCIC_URL} target="_blank" rel="noreferrer" className={cn("inline-flex items-center gap-0.5 font-medium underline-offset-4 hover:underline", dark ? "text-white" : "text-navy")}>
          {t({ en: "talk to a licensed consultant (RCIC)", fr: "consultez un consultant agréé (CRIC)" })}
          <ArrowUpRight size={12} />
        </a>
      </span>
    </p>
  );
}
