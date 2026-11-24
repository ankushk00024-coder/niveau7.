"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Heart, Languages, TrendingUp } from "lucide-react";
import { AnimatedNumber } from "@/components/fx/AnimatedNumber";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { Chip, Field, Segmented, Stepper, Switch, inputCls } from "@/components/ui/form";
import { crsFrenchImpact, uniform, type CrsNote, type CrsOutput } from "@/lib/core/crs";
import { data } from "@/lib/data";
import { formatDate } from "@/lib/goals";
import { useI18n, type Bi } from "@/lib/i18n";
import type { DrawEvent } from "@/lib/types";
import { cn } from "@/lib/cn";

export type CrsForm = {
  currentCrs: string;
  /** Overall French estimate; null = don't know. 4 = below 5. */
  french: number | null;
  target: number;
  hasEnglishTest: boolean;
  englishClbMin: number;
  hasSpouse: boolean;
  frenchIsFirst: boolean;
};

export const DEFAULT_CRS_FORM: CrsForm = { currentCrs: "", french: null, target: 7, hasEnglishTest: true, englishClbMin: 9, hasSpouse: false, frenchIsFirst: false };

export function parseCrs(v: string): number | null {
  if (!v.trim()) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 1200 ? n : null;
}

export function computeCrs(f: CrsForm): CrsOutput {
  return crsFrenchImpact({
    current: f.french == null ? null : uniform(f.french),
    target: uniform(f.target),
    hasEnglishTest: f.hasEnglishTest,
    englishClbMin: f.hasEnglishTest ? f.englishClbMin : null,
    hasSpouse: f.hasSpouse,
    currentCrs: parseCrs(f.currentCrs),
    frenchIsFirst: f.frenchIsFirst,
  });
}

const NOTE_TEXT: Record<CrsNote, Bi> = {
  complex_case: { en: "", fr: "" },
  unknown_current: { en: "We counted your current French as 0 points. The Gap Radar will give you a real estimate.", fr: "Nous avons compté votre français actuel à 0 point. Le Radar d’écart vous donnera une vraie estimation." },
  spouse_cap: { en: "With a spouse, second-language points are capped at 22.", fr: "Avec un conjoint, les points de langue seconde sont plafonnés à 22." },
  needs_all_four: { en: "The +50 / +25 French bonus needs NCLC 7 in all four skills.", fr: "Le bonus francophone de +50 / +25 exige le NCLC 7 dans les quatre compétences." },
  english_clb_low: { en: "You’d get +25, not +50: the full bonus needs English CLB 5+ in all four abilities.", fr: "Vous obtiendriez +25, pas +50 : le bonus complet exige un NCLC anglais de 5+ dans les quatre habiletés." },
  already_eligible: { en: "You already have NCLC 7+ everywhere — nice. Keep your results valid.", fr: "Vous avez déjà le NCLC 7+ partout — bravo. Gardez vos résultats valides." },
};

export function CrsPanel({ value, onChange, compact = false }: { value: CrsForm; onChange: (f: CrsForm) => void; compact?: boolean }) {
  const { t, locale } = useI18n();
  const [draws, setDraws] = useState<DrawEvent[] | null>(null);
  useEffect(() => {
    data.listDraws().then((d) => setDraws(d.filter((x) => /french/i.test(x.category)).slice(0, 3)));
  }, []);
  const out = useMemo(() => computeCrs(value), [value]);
  const set = <K extends keyof CrsForm>(k: K, v: CrsForm[K]) => onChange({ ...value, [k]: v });
  const crsInvalid = value.currentCrs.trim() !== "" && parseCrs(value.currentCrs) == null;

  const frenchChips: { v: number | null; l: Bi }[] = [
    { v: null, l: { en: "Don’t know", fr: "Je ne sais pas" } },
    { v: 4, l: { en: "Below 5", fr: "Moins de 5" } },
    { v: 5, l: { en: "5", fr: "5" } },
    { v: 6, l: { en: "6", fr: "6" } },
    { v: 7, l: { en: "7", fr: "7" } },
    { v: 8, l: { en: "8", fr: "8" } },
    { v: 9, l: { en: "9+", fr: "9+" } },
  ];

  return (
    <div className={cn("grid gap-5", !compact && "lg:grid-cols-[1fr_1.05fr]")}>
      {/* Inputs */}
      <div className="space-y-5 rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
        <Field htmlFor="crs-current" label={t({ en: "Your current CRS score", fr: "Votre score SCG actuel" })} hint={crsInvalid ? undefined : t({ en: "Optional — from your Express Entry profile.", fr: "Facultatif — tiré de votre profil Entrée express." })}>
          <input
            id="crs-current"
            inputMode="numeric"
            placeholder="e.g. 468"
            value={value.currentCrs}
            onChange={(e) => set("currentCrs", e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
            className={cn(inputCls, "font-mono", crsInvalid && "border-maple/60")}
            aria-invalid={crsInvalid}
          />
          {crsInvalid && <p className="mt-1.5 text-[12px] text-maple">{t({ en: "CRS scores run from 0 to 1,200.", fr: "Les scores SCG vont de 0 à 1 200." })}</p>}
        </Field>

        <Field label={t({ en: "Your French today (overall NCLC)", fr: "Votre français aujourd’hui (NCLC global)" })}>
          <div className="flex flex-wrap gap-2">
            {frenchChips.map((c) => (
              <Chip key={String(c.v)} selected={value.french === c.v} onClick={() => set("french", c.v)}>
                {t(c.l)}
              </Chip>
            ))}
          </div>
        </Field>

        <Field label={t({ en: "Target level", fr: "Niveau visé" })}>
          <Segmented
            value={value.target}
            ariaLabel="Target"
            onChange={(v) => set("target", v)}
            options={[
              { value: 7, label: "NCLC 7" },
              { value: 8, label: "NCLC 8" },
              { value: 9, label: "NCLC 9+" },
            ]}
          />
        </Field>

        <div className="space-y-4 rounded-2xl bg-light/70 p-4">
          <Switch icon={<Languages size={18} />} on={value.hasEnglishTest} onChange={(v) => set("hasEnglishTest", v)} label={t({ en: "I have an English test result", fr: "J’ai un résultat de test d’anglais" })} hint="IELTS, CELPIP, PTE Core" />
          <AnimatePresence initial={false}>
            {value.hasEnglishTest && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <Field label={t({ en: "Lowest English CLB across the four abilities", fr: "NCLC anglais le plus bas des quatre habiletés" })}>
                  <Stepper ariaLabel="English CLB" value={value.englishClbMin} min={1} max={12} onChange={(v) => set("englishClbMin", v)} format={(v) => `CLB ${v}`} />
                </Field>
              </motion.div>
            )}
          </AnimatePresence>
          <Switch icon={<Heart size={18} />} on={value.hasSpouse} onChange={(v) => set("hasSpouse", v)} label={t({ en: "My spouse or partner is coming with me", fr: "Mon conjoint m’accompagne" })} />
          <Switch
            icon={<AlertTriangle size={18} />}
            on={value.frenchIsFirst}
            onChange={(v) => set("frenchIsFirst", v)}
            label={t({ en: "My French is stronger than my English", fr: "Mon français est plus fort que mon anglais" })}
            hint={t({ en: "French would be your first official language.", fr: "Le français serait votre première langue officielle." })}
          />
        </div>
      </div>

      {/* Result */}
      <div className="space-y-4">
        <motion.div layout className="grain relative isolate overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white sm:p-7">
          <div className={cn("absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl transition-colors duration-700", out.complexCase ? "bg-gold/30" : out.eligibleFrenchCategory ? "bg-mint/30" : "bg-maple/35")} />
          {out.complexCase ? (
            <div className="relative">
              <AlertTriangle className="text-gold" />
              <h3 className="mt-4 text-xl font-semibold">{t({ en: "This one’s a complex case", fr: "C’est un cas complexe" })}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/65">
                {t({
                  en: "When French is your first official language, points are scored differently and depend on your whole profile. Please check with a licensed consultant before planning around a number.",
                  fr: "Lorsque le français est votre première langue officielle, les points se calculent autrement et dépendent de tout votre profil. Vérifiez auprès d’un consultant agréé avant de planifier autour d’un chiffre.",
                })}
              </p>
            </div>
          ) : (
            <div className="relative">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">
                {t({ en: `What NCLC ${value.target >= 9 ? "9+" : value.target} could add`, fr: `Ce que le NCLC ${value.target >= 9 ? "9+" : value.target} pourrait ajouter` })}
              </div>
              <div className="mt-2 flex items-end gap-3">
                <span className={cn("font-display text-[5.5rem] leading-[0.85]", out.delta > 0 ? "text-gradient-maple" : "text-white")}>
                  <AnimatedNumber value={out.delta} signed />
                </span>
                <span className="mb-2 text-white/60">{t({ en: "CRS points", fr: "points SCG" })}</span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <Stat label={t({ en: "French points now", fr: "Points français actuels" })} value={out.currentFrenchPoints} />
                <Stat label={t({ en: "At your target", fr: "À votre cible" })} value={out.projectedAtTarget} highlight />
              </div>

              <div className="mt-4 space-y-2.5">
                <Bar label={t({ en: "Second-language points", fr: "Points de langue seconde" })} now={out.breakdown.current.secondLanguage} next={out.breakdown.target.secondLanguage} max={value.hasSpouse ? 22 : 24} />
                <Bar label={t({ en: "Additional French points", fr: "Points francophones supplémentaires" })} now={out.breakdown.current.additional} next={out.breakdown.target.additional} max={50} />
              </div>

              {out.projectedCrs != null && (
                <div className="mt-5 flex items-center justify-between rounded-2xl bg-white/[0.06] px-4 py-3">
                  <span className="flex items-center gap-2 text-[13.5px] text-white/70">
                    <TrendingUp size={16} className="text-mint" /> {t({ en: "Projected CRS", fr: "SCG projeté" })}
                  </span>
                  <span className="font-mono text-2xl font-semibold">
                    <AnimatedNumber value={out.projectedCrs} />
                  </span>
                </div>
              )}

              <div className={cn("mt-4 flex items-center gap-2 rounded-2xl px-4 py-3 text-[13.5px]", out.eligibleFrenchCategory ? "bg-mint/15 text-mint" : "bg-white/[0.05] text-white/60")}>
                <BadgeCheck size={17} className="shrink-0" />
                {out.eligibleFrenchCategory
                  ? t({ en: "Eligible for French-language proficiency draws at this level", fr: "Admissible aux tirages pour la connaissance du français à ce niveau" })
                  : t({ en: "French category draws need NCLC 7 in all four skills", fr: "Les tirages francophones exigent le NCLC 7 dans les quatre compétences" })}
              </div>
            </div>
          )}
        </motion.div>

        {!out.complexCase && out.notes.filter((n) => n !== "complex_case").length > 0 && (
          <ul className="space-y-2">
            {out.notes.map((n) => (
              <motion.li key={n} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-navy/[0.07] bg-white px-4 py-2.5 text-[13px] text-slate-ink">
                {t(NOTE_TEXT[n])}
              </motion.li>
            ))}
          </ul>
        )}

        <div className="rounded-[24px] border border-navy/[0.07] bg-white p-5">
          <div className="flex items-baseline justify-between">
            <h4 className="text-[14px] font-semibold text-navy">{t({ en: "Recent French-category cut-offs", fr: "Seuils récents des tirages francophones" })}</h4>
            <span className="text-[11px] uppercase tracking-wider text-slate-ink">{t({ en: "entered by our team", fr: "saisis par notre équipe" })}</span>
          </div>
          <div className="mt-3 divide-y divide-navy/[0.06]">
            {!draws && Array.from({ length: 3 }).map((_, i) => <div key={i} className="my-2 h-8 animate-pulse rounded-lg bg-navy/[0.04]" />)}
            {draws && draws.length === 0 && <p className="py-3 text-[13px] text-slate-ink">{t({ en: "No draws entered yet.", fr: "Aucun tirage saisi pour l’instant." })}</p>}
            {draws?.map((d) => {
              const above = out.projectedCrs != null && !out.complexCase && out.eligibleFrenchCategory ? out.projectedCrs >= d.crs_cutoff : null;
              return (
                <div key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                  <span className="text-slate-ink">{formatDate(d.draw_date, locale, { year: "numeric", month: "short", day: "numeric" })}</span>
                  <span className="flex items-center gap-3">
                    {above != null && (
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", above ? "bg-mint/15 text-emerald-700" : "bg-navy/[0.05] text-slate-ink")}>
                        {above ? t({ en: "you’d clear it", fr: "au-dessus" }) : t({ en: "below", fr: "en dessous" })}
                      </span>
                    )}
                    <span className="font-mono font-semibold text-navy">{d.crs_cutoff}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <Disclaimer />
      </div>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl p-4", highlight ? "bg-white/10 ring-1 ring-white/15" : "bg-white/[0.04]")}>
      <div className="text-[11.5px] text-white/55">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold">
        <AnimatedNumber value={value} />
      </div>
    </div>
  );
}

function Bar({ label, now, next, max }: { label: string; now: number; next: number; max: number }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11.5px] text-white/55">
        <span>{label}</span>
        <span className="font-mono">
          {now} → <span className="text-white">{next}</span>
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-white/10">
        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-maple-400 to-gold" animate={{ width: `${(next / max) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
        <motion.div className="absolute inset-y-0 left-0 rounded-full bg-white/50" animate={{ width: `${(now / max) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
      </div>
    </div>
  );
}
