"use client";

import { useI18n } from "@/lib/i18n";
import { PRICING_FAQ as FAQ } from "@/lib/billing/faq";



export function PlanFaq() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="faq-title">
      <h2 id="faq-title" className="text-[1.4rem] font-bold text-navy">
        {t({ en: "Questions", fr: "Questions" })}
      </h2>
      <div className="mt-4 divide-y divide-navy/[0.07] rounded-[24px] border border-navy/[0.08] bg-white">
        {FAQ.map((f) => (
          <details key={f.q.en} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15.5px] font-bold text-navy">
              {t(f.q)}
              <span className="text-[20px] leading-none text-slate-ink transition-transform group-open:rotate-45" aria-hidden>
                +
              </span>
            </summary>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{t(f.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
