"use client";

import { BadgeCheck, BookOpen, Clock, Headphones, Mic, PenLine, XCircle } from "lucide-react";
import { useI18n, type Bi } from "@/lib/i18n";
import { L1_OPTIONS } from "@/lib/goals";
import type { HumanReview, Skill, Verification } from "@/lib/types";
import { cn } from "@/lib/cn";

export const SKILL_ICON: Record<Skill, typeof Mic> = { listening: Headphones, reading: BookOpen, writing: PenLine, speaking: Mic };
export const SKILL_NAME: Record<Skill, Bi> = {
  listening: { en: "Listening", fr: "Compréhension orale" },
  reading: { en: "Reading", fr: "Compréhension écrite" },
  writing: { en: "Writing", fr: "Expression écrite" },
  speaking: { en: "Speaking", fr: "Expression orale" },
};
export const SKILL_HUE: Record<Skill, string> = { listening: "#2a6f97", reading: "#3f9ccf", writing: "#f6c453", speaking: "#ff4458" };
export const SKILLS4: Skill[] = ["listening", "reading", "writing", "speaking"];

/** English name of a first language (“Hindi speaker”), never the learner’s identity. */
export function l1Name(code: string | null | undefined): string | null {
  if (!code || code === "other" || code === "unknown") return null;
  const row = L1_OPTIONS.find(([v]) => v === code);
  if (!row) return code;
  const parts = row[1].split("·");
  return (parts[1] ?? parts[0]).trim();
}
export const EXAM_NAME = { TEF_CANADA: "TEF Canada", TCF_CANADA: "TCF Canada" } as const;

export function VerificationPill({ v, className }: { v: Verification; className?: string }) {
  const { t } = useI18n();
  const map = {
    self_reported: { cls: "bg-gold/20 text-[#7a5300]", icon: Clock, label: t({ en: "In review", fr: "En vérification" }) },
    document_checked: { cls: "bg-mint/20 text-emerald-800", icon: BadgeCheck, label: t({ en: "Verified", fr: "Vérifié" }) },
    rejected: { cls: "bg-maple/10 text-maple", icon: XCircle, label: t({ en: "Not verified", fr: "Non vérifié" }) },
  }[v];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", map.cls, className)} data-testid="verification">
      <map.icon size={12} /> {map.label}
    </span>
  );
}

/** A toggle switch with label + hint. */
export function Toggle({ on, onChange, label, hint, testId, dark }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string; testId?: string; dark?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} data-testid={testId} className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition", on ? "bg-mint" : dark ? "bg-white/20" : "bg-navy/15")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
      </button>
      <span>
        <span className={cn("block text-[14px] font-medium", dark ? "text-white" : "text-navy")}>{label}</span>
        {hint && <span className={cn("block text-[12.5px]", dark ? "text-white/55" : "text-slate-ink")}>{hint}</span>}
      </span>
    </label>
  );
}

export const REVIEW_STATUS_STYLE: Record<HumanReview["status"], string> = {
  requested: "bg-gold/20 text-[#7a5300]",
  assigned: "bg-teal/15 text-teal",
  done: "bg-mint/20 text-emerald-800",
  cancelled: "bg-navy/10 text-slate-ink",
};
export function reviewStatusLabel(s: HumanReview["status"], t: (b: Bi) => string) {
  return {
    requested: t({ en: "Booked", fr: "Réservée" }),
    assigned: t({ en: "With examiner", fr: "Chez l’examinateur" }),
    done: t({ en: "Marked", fr: "Corrigée" }),
    cancelled: t({ en: "Cancelled", fr: "Annulée" }),
  }[s];
}
