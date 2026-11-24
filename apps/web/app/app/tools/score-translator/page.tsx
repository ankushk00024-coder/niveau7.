"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ScoreTranslator } from "@/components/strategist/ScoreTranslator";
import { useI18n } from "@/lib/i18n";

export default function ScoreTranslatorPage() {
  const { t } = useI18n();
  return (
    <div>
      <Link href="/app/plan" className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> {t({ en: "Plan", fr: "Plan" })}
      </Link>
      <h1 className="mt-3 text-[2rem] font-semibold tracking-[-0.03em] text-navy">{t({ en: "Score Translator", fr: "Traducteur de scores" })}</h1>
      <p className="mt-1 mb-6 text-slate-ink">{t({ en: "Enter the four scores from your certificate.", fr: "Entrez les quatre scores de votre attestation." })}</p>
      <ScoreTranslator />
    </div>
  );
}
