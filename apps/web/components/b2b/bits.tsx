"use client";

import { motion } from "motion/react";
import { EyeOff } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { activityStatus, SKILLS, type ClientSnapshot, type ShareScope } from "@/lib/b2b/cohort";
import { SKILL_HUE, SKILL_ICON, SKILL_NAME } from "@/components/trust/bits";
import { cn } from "@/lib/cn";

export function Hidden({ label, className }: { label?: string; className?: string }) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-light px-2 py-0.5 text-[11px] text-slate-ink", className)} title={t({ en: "The client chose not to share this", fr: "Le client a choisi de ne pas partager ceci" })}>
      <EyeOff size={11} /> {label ?? t({ en: "not shared", fr: "non partagé" })}
    </span>
  );
}

/** Seven Meter in miniature: four skill bars on a 3–12 scale with the target tick. */
export function MiniMeter({ c, tall }: { c: ClientSnapshot; tall?: boolean }) {
  const { t } = useI18n();
  if (!c.levels) return <Hidden label={t({ en: "levels not shared", fr: "niveaux non partagés" })} />;
  const pos = (v: number) => `${((Math.min(12, Math.max(3, v)) - 3) / 9) * 100}%`;
  return (
    <div className={cn("space-y-1.5", tall && "space-y-2.5")} aria-label="Seven Meter">
      {SKILLS.map((s, i) => {
        const lv = c.levels![s];
        const Icon = SKILL_ICON[s];
        return (
          <div key={s} className="flex items-center gap-2">
            <Icon size={tall ? 14 : 12} style={{ color: SKILL_HUE[s] }} className="shrink-0" aria-label={t(SKILL_NAME[s])} />
            <div className={cn("relative flex-1 rounded-full bg-light", tall ? "h-2.5" : "h-1.5")}>
              {lv && <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: lv.mean >= c.target ? "#34d399" : SKILL_HUE[s] }} initial={{ width: 0 }} animate={{ width: pos(lv.mean) }} transition={{ delay: i * 0.05, duration: 0.7 }} />}
              <span className="absolute -top-0.5 h-[calc(100%+4px)] w-0.5 rounded bg-navy/40" style={{ left: pos(c.target) }} />
            </div>
            <span className={cn("w-7 text-right font-mono text-navy", tall ? "text-[13px]" : "text-[11px]")}>{lv ? lv.mean.toFixed(1) : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ReadinessRing({ value, size = 52 }: { value: number | null; size?: number }) {
  const { t } = useI18n();
  if (value == null) return <Hidden label={t({ en: "readiness —", fr: "préparation —" })} />;
  const R = size / 2 - 5;
  const C = 2 * Math.PI * R;
  const color = value >= 0.8 ? "#34d399" : value >= 0.6 ? "#f6c453" : "#ff4458";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`readiness ${Math.round(value * 100)}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="rgba(20,33,61,0.08)" strokeWidth={5} />
        <motion.circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - value) }} transition={{ duration: 0.9 }} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-mono text-[12px] font-semibold text-navy">{Math.round(value * 100)}%</span>
    </div>
  );
}

export function ActivityPill({ c }: { c: ClientSnapshot }) {
  const { t } = useI18n();
  const a = activityStatus(c.last_active);
  if (a === "hidden") return <Hidden label={t({ en: "activity —", fr: "activité —" })} />;
  const map = {
    active: { cls: "bg-mint/15 text-emerald-700", en: "Active", fr: "Actif" },
    slipping: { cls: "bg-gold/20 text-[#7a5300]", en: "Slipping", fr: "Ralentit" },
    inactive: { cls: "bg-maple/10 text-maple", en: "Inactive", fr: "Inactif" },
  }[a];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold", map.cls)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {t(map)}
      {c.minutes_7d != null && <span className="font-mono font-normal">· {c.minutes_7d} min/7d</span>}
    </span>
  );
}

export const SCOPE_LABEL: Record<keyof ShareScope, { en: string; fr: string }> = {
  levels: { en: "Skill levels (Seven Meter)", fr: "Niveaux (Septomètre)" },
  readiness: { en: "Readiness to book", fr: "Préparation à l’examen" },
  activity: { en: "Practice activity", fr: "Activité d’entraînement" },
  samples: { en: "Writing samples", fr: "Extraits d’écrits" },
};
