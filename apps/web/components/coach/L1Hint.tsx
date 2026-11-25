"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Languages } from "lucide-react";
import { data } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { ERROR_TERMS, isCoachL1, L1_NAME, PHONEME_TIPS_L1, RTL, TERMS, TERM_EN, type CoachL1, type TermKey } from "@/lib/coach/glossaries";
import type { GlossaryReview, PhonemeKey } from "@/lib/types";
import { cn } from "@/lib/cn";

let cache: Promise<GlossaryReview[]> | null = null;
function useReviews() {
  const [r, setR] = useState<GlossaryReview[]>([]);
  useEffect(() => {
    cache ??= data.listGlossaryReviews();
    cache.then(setR);
  }, []);
  return r;
}

function Badge({ approved }: { approved: boolean }) {
  const { t } = useI18n();
  return approved ? (
    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700" dir="ltr">
      <BadgeCheck size={11} /> {t({ en: "reviewed", fr: "relu" })}
    </span>
  ) : (
    <span className="rounded bg-gold/20 px-1 text-[10px] font-semibold text-[#7a5300]" dir="ltr">
      {t({ en: "draft · native review pending", fr: "brouillon · relecture native en attente" })}
    </span>
  );
}

/** A pronunciation tip in the learner’s first language (if it is one of the 9 Coach languages). */
export function L1Tip({ sound }: { sound: PhonemeKey }) {
  const { profile } = useAuth();
  const reviews = useReviews();
  const l1 = profile?.l1;
  if (!isCoachL1(l1)) return null;
  const approved = reviews.some((r) => r.l1 === l1 && r.key === `tip:${sound}` && r.status === "approved");
  return (
    <p className={cn("mt-2 rounded-xl bg-[#9b8cff]/[0.08] px-3 py-2 text-[13px] leading-relaxed text-navy", RTL.includes(l1) && "text-right")} dir={RTL.includes(l1) ? "rtl" : "ltr"} lang={l1} data-testid="l1-tip">
      <span className="me-1.5 inline-flex items-center gap-1 align-middle text-[11px] font-semibold text-[#6d5dfc]" dir="ltr">
        <Languages size={12} /> {L1_NAME[l1]}
      </span>
      {PHONEME_TIPS_L1[l1][sound]} <Badge approved={approved} />
    </p>
  );
}

/** Grammar terms in the learner’s L1 for the error types behind a Top Fix. */
export function L1Terms({ errorTypes }: { errorTypes: string[] }) {
  const { t } = useI18n();
  const { profile } = useAuth();
  const reviews = useReviews();
  const l1 = profile?.l1;
  if (!isCoachL1(l1)) return null;
  const keys = Array.from(new Set(errorTypes.flatMap((e) => ERROR_TERMS[e] ?? []))).slice(0, 4) as TermKey[];
  if (!keys.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5" data-testid="l1-terms">
      <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#6d5dfc]">
        <Languages size={12} /> {t({ en: "In", fr: "En" })} {L1_NAME[l1 as CoachL1]}:
      </span>
      {keys.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5 rounded-full bg-[#9b8cff]/10 px-2.5 py-1 text-[12px] text-navy">
          <span className="text-slate-ink">{t(TERM_EN[k])}</span> = <bdi lang={l1}>{TERMS[l1 as CoachL1][k]}</bdi>
          <Badge approved={reviews.some((r) => r.l1 === l1 && r.key === `term:${k}` && r.status === "approved")} />
        </span>
      ))}
    </div>
  );
}
