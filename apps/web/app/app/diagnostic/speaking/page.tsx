"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SpeakingFlow } from "@/components/speaking/SpeakingFlow";
import { SPEAKING_DIAGNOSTIC_SCENARIO_ID } from "@/lib/speaking/content";
import { useI18n } from "@/lib/i18n";

/** Level test · speaking: one short (≈3 min) guided interview. */
export default function SpeakingDiagnosticPage() {
  const { t } = useI18n();
  return (
    <div>
      <Link href="/app/diagnostic" className="mb-3 inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
        <ArrowLeft size={15} /> Level test
      </Link>
      <div className="mb-5 rounded-[20px] bg-gradient-to-r from-gold/25 to-gold/5 px-5 py-3.5 text-[14px] text-navy">
        <strong>Level test · {t({ en: "speaking", fr: "oral" })}</strong> — {t({ en: "a short guided interview, about 3 minutes. It sets your starting point, not a grade.", fr: "un court entretien dirigé, environ 3 minutes. C’est un point de départ, pas une note." })}
      </div>
      <SpeakingFlow blueprintId="TCF_EO_T1" context="diagnostic" fixedScenarioId={SPEAKING_DIAGNOSTIC_SCENARIO_ID} />
    </div>
  );
}
