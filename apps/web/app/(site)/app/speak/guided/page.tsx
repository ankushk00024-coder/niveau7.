"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { data } from "@/lib/data";
import { GUIDED_LESSONS, inOrder } from "@/lib/guided/lessons";
import { useI18n } from "@/lib/i18n";

/** The lesson list. Planned lessons are shown so learners know what is coming, but they are not links. */
export default function GuidedPicker() {
  const { t } = useI18n();
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    data.getGuidedDone().then(setDone).catch(() => {});
  }, []);
  return (
    <div>
      <Link href="/app/speak" className="inline-flex min-h-10 items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} aria-hidden /> {t({ en: "Speaking", fr: "Oral" })}
      </Link>
      <h1 className="mt-2 text-[clamp(1.8rem,5vw,2.4rem)] font-bold leading-tight tracking-[-0.02em] text-navy">{t({ en: "Guided Speaking", fr: "Oral guidé" })}</h1>
      <p className="mt-1 text-[16px] text-slate-ink">{t({ en: "Choose a lesson.", fr: "Choisissez une leçon." })}</p>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {inOrder(GUIDED_LESSONS).map((l) =>
          l.availability === "available" ? (
            <li key={l.id}>
              <Link href={`/app/speak/guided/${l.id}`} className="flex h-full min-h-44 flex-col rounded-[22px] bg-[#1d6b47] p-5 text-white transition hover:bg-[#185a3c]" data-testid={`lesson-${l.id}`}>
                <span className="text-[1.3rem] font-bold leading-snug">{t(l.title)}</span>
                <span className="mt-1.5 text-[15px] leading-relaxed text-white/90">{t(l.line)}</span>
                <span className="mt-auto flex items-center justify-between gap-3 pt-5 text-[14.5px] font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    {done.includes(l.id) ? (
                      <>
                        <Check size={17} aria-hidden /> {t({ en: "Complete. Practise again", fr: "Terminée. Refaire" })}
                      </>
                    ) : (
                      t({ en: `${l.steps.length} sentences and a paragraph`, fr: `${l.steps.length} phrases et un paragraphe` })
                    )}
                  </span>
                  <ArrowRight size={18} aria-hidden />
                </span>
              </Link>
            </li>
          ) : (
            <li key={l.id} className="flex min-h-44 flex-col rounded-[22px] border-2 border-dashed border-navy/20 p-5" data-testid={`lesson-${l.id}`}>
              <span className="text-[1.3rem] font-bold leading-snug text-slate-ink">{t(l.title)}</span>
              <span className="mt-1.5 text-[15px] leading-relaxed text-slate-ink">{t(l.line)}</span>
              <span className="mt-auto pt-5 text-[14.5px] font-bold text-slate-ink">{t({ en: "Not available yet", fr: "Pas encore disponible" })}</span>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
