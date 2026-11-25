"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CalendarClock, CalendarX2, HelpCircle, RotateCcw, Sparkles } from "lucide-react";
import { Disclaimer } from "@/components/ui/Disclaimer";
import { Field, Segmented, inputCls } from "@/components/ui/form";
import { BELOW_MIN, SCORE_RANGE, SKILLS, nclcLabel, toNclc, type ConvExam, type ScoreIssue, type SkillResult } from "@/lib/core/nclc";
import { examDates, parseDate } from "@/lib/core/rules";
import { data } from "@/lib/data";
import { SKILL_LABEL, formatDate, todayIso } from "@/lib/goals";
import { useI18n, type Bi } from "@/lib/i18n";
import type { Skill } from "@/lib/types";
import { cn } from "@/lib/cn";

type Scores = Record<Skill, string>;
const EMPTY: Scores = { listening: "", reading: "", writing: "", speaking: "" };

export const ISSUE_TEXT: Record<ScoreIssue, Bi> = {
  not_a_number: { en: "Enter a number.", fr: "Entrez un nombre." },
  not_integer: { en: "Use whole numbers, as printed.", fr: "Utilisez des nombres entiers, comme sur le relevé." },
  below_range: { en: "That’s below the lowest possible score.", fr: "C’est sous le score le plus bas possible." },
  above_range: { en: "That’s above the highest possible score.", fr: "C’est au-dessus du score le plus élevé possible." },
  tef_new_scale: {
    en: "Looks like the newer 0–699 score. Use the “Équivalence ancien score” column instead.",
    fr: "Cela ressemble au nouveau score sur 699. Utilisez plutôt la colonne « Équivalence ancien score ».",
  },
};

export function ScoreTranslator() {
  const { t, locale } = useI18n();
  const [exam, setExam] = useState<ConvExam>("TEF_CANADA");
  const [scores, setScores] = useState<Scores>(EMPTY);
  const [testDate, setTestDate] = useState("");
  const [showHelper, setShowHelper] = useState(false);
  const tracked = useRef(false);

  const results = useMemo(
    () =>
      Object.fromEntries(SKILLS.map((s) => [s, scores[s].trim() === "" ? null : toNclc(exam, s, Number(scores[s]))])) as Record<Skill, SkillResult | null>,
    [scores, exam],
  );
  const ok = SKILLS.map((s) => results[s]).filter((r): r is Extract<SkillResult, { ok: true }> => !!r && r.ok);
  const complete = ok.length === 4;
  const weakest = complete ? ok.reduce((a, b) => (a.nclc <= b.nclc ? a : b)) : null;
  const dateValid = testDate !== "" && parseDate(testDate) != null && testDate <= todayIso();
  const dateFuture = testDate !== "" && parseDate(testDate) != null && testDate > todayIso();
  const dates = dateValid ? examDates(exam, testDate, todayIso()) : null;
  const anyTefWrongColumn = SKILLS.some((s) => results[s] && !results[s]!.ok && (results[s] as { issue: ScoreIssue }).issue === "tef_new_scale");

  useEffect(() => {
    if (complete && !tracked.current) {
      tracked.current = true;
      data.track({ name: "score_translated", props: { exam } });
    }
  }, [complete, exam]);

  function switchExam(e: ConvExam) {
    setExam(e);
    setScores(EMPTY);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
      <div className="space-y-5 rounded-[24px] border border-navy/[0.07] bg-white p-5 sm:p-6">
        <Field label={t({ en: "Which test did you take?", fr: "Quel test avez-vous passé ?" })}>
          <Segmented
            value={exam}
            onChange={switchExam}
            ariaLabel="Exam"
            options={[
              { value: "TEF_CANADA", label: "TEF Canada" },
              { value: "TCF_CANADA", label: "TCF Canada" },
            ]}
          />
        </Field>

        {exam === "TEF_CANADA" && (
          <div>
            <button type="button" onClick={() => setShowHelper(!showHelper)} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-teal hover:underline" aria-expanded={showHelper}>
              <HelpCircle size={15} /> {t({ en: "Which number do I use?", fr: "Quel chiffre utiliser ?" })}
            </button>
            <AnimatePresence initial={false}>
              {showHelper && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <TefHelper />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {SKILLS.map((s) => {
            const r = results[s];
            const range = SCORE_RANGE[exam][s];
            const bad = r && !r.ok;
            return (
              <div key={s}>
                <label htmlFor={`sc-${s}`} className="mb-1.5 flex items-baseline justify-between text-[13px] font-medium text-navy">
                  <span>
                    <span className="mr-1.5 font-mono text-[11px] text-slate-ink">{SKILL_LABEL[s].code}</span>
                    {t(SKILL_LABEL[s])}
                  </span>
                  <span className="font-mono text-[11px] font-normal text-slate-ink">
                    {range.min}–{range.max}
                  </span>
                </label>
                <div className="relative">
                  <input
                    id={`sc-${s}`}
                    inputMode="numeric"
                    value={scores[s]}
                    onChange={(e) => setScores({ ...scores, [s]: e.target.value.replace(/[^\d.]/g, "").slice(0, 4) })}
                    placeholder={exam === "TCF_CANADA" && (s === "writing" || s === "speaking") ? "/20" : "—"}
                    aria-invalid={!!bad}
                    className={cn(inputCls, "pr-16 font-mono", bad && "border-maple/60 focus:border-maple/60 focus:ring-maple/10")}
                  />
                  <AnimatePresence>
                    {r?.ok && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        className={cn("absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 font-mono text-[12px] font-semibold", r.nclc >= 7 ? "bg-mint/15 text-emerald-700" : "bg-maple/10 text-maple")}
                      >
                        {nclcLabel(r.nclc)}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                {bad && <p className="mt-1 text-[12px] leading-snug text-maple">{t(ISSUE_TEXT[(r as { issue: ScoreIssue }).issue])}</p>}
              </div>
            );
          })}
        </div>

        {anyTefWrongColumn && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3 rounded-2xl bg-gold/15 p-4 text-[13px] text-navy">
            <AlertTriangle size={18} className="shrink-0 text-amber-600" />
            {t({
              en: "IRCC converts TEF Canada results using the “Équivalence ancien score” column on your certificate — not the score out of 699.",
              fr: "IRCC convertit les résultats du TEF Canada avec la colonne « Équivalence ancien score » de votre attestation — pas le score sur 699.",
            })}
          </motion.div>
        )}

        <Field htmlFor="test-date" label={t({ en: "Test date", fr: "Date du test" })} hint={t({ en: "For expiry and the earliest retake date.", fr: "Pour la date d’expiration et la reprise la plus proche." })}>
          <input id="test-date" type="date" max={todayIso()} value={testDate} onChange={(e) => setTestDate(e.target.value)} className={cn(inputCls, dateFuture && "border-maple/60")} />
          {dateFuture && <p className="mt-1.5 text-[12px] text-maple">{t({ en: "The test date can’t be in the future.", fr: "La date du test ne peut pas être dans le futur." })}</p>}
        </Field>
        <button type="button" onClick={() => (setScores(EMPTY), setTestDate(""))} className="inline-flex items-center gap-1.5 text-[13px] text-slate-ink hover:text-navy">
          <RotateCcw size={14} /> {t({ en: "Clear", fr: "Effacer" })}
        </button>
      </div>

      <div className="space-y-4">
        <div className="grain relative isolate overflow-hidden rounded-[24px] bg-ink-900 p-6 text-white sm:p-7">
          <div className={cn("absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl transition-colors duration-700", !complete ? "bg-teal/30" : weakest!.nclc >= 7 ? "bg-mint/30" : "bg-maple/35")} />
          <div className="relative">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{t({ en: "Your NCLC levels", fr: "Vos niveaux NCLC" })}</div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SKILLS.map((s, i) => {
                const r = results[s];
                const n = r?.ok ? r.nclc : null;
                const isWeak = weakest?.skill === s;
                return (
                  <motion.div key={s} layout className={cn("relative rounded-2xl p-4 text-center ring-1 transition-colors", isWeak ? "bg-maple/15 ring-maple-400/50" : "bg-white/[0.04] ring-white/10")}>
                    <div className="text-[11px] text-white/55">{t(SKILL_LABEL[s])}</div>
                    <Gauge value={n} delay={i * 0.05} />
                    {isWeak && <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-maple-300">{t({ en: "weakest link", fr: "maillon faible" })}</div>}
                  </motion.div>
                );
              })}
            </div>
            <AnimatePresence mode="wait">
              {complete ? (
                <motion.p key="done" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 flex gap-2 text-[14.5px] leading-relaxed text-white/75">
                  <Sparkles size={17} className="mt-0.5 shrink-0 text-gold" />
                  {weakest!.nclc >= 7
                    ? t({ en: "NCLC 7 or higher in all four skills. That’s the level Express Entry’s French bonus looks for.", fr: "NCLC 7 ou plus dans les quatre compétences. C’est le niveau recherché par le bonus francophone d’Entrée express." })
                    : weakest!.nclc <= BELOW_MIN
                      ? t({ en: `${SKILL_LABEL[weakest!.skill].en} is below NCLC 4 — that’s the one holding the result back.`, fr: `${SKILL_LABEL[weakest!.skill].fr} est sous le NCLC 4 — c’est elle qui retient le résultat.` })
                      : t({
                          en: `${SKILL_LABEL[weakest!.skill].en} is at ${weakest!.nclc}. Your overall result counts as your weakest skill.`,
                          fr: `${SKILL_LABEL[weakest!.skill].fr} est à ${weakest!.nclc}. Votre résultat global équivaut à votre compétence la plus faible.`,
                        })}
                </motion.p>
              ) : (
                <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-5 text-[14px] text-white/50">
                  {t({ en: "Enter all four scores to see your weakest link.", fr: "Entrez les quatre scores pour voir votre maillon faible." })}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <DateCard
            icon={<CalendarX2 size={18} />}
            label={t({ en: "Results valid until", fr: "Résultats valides jusqu’au" })}
            value={dates ? formatDate(dates.expires, locale) : "—"}
            note={dates ? (dates.expired ? t({ en: "Expired — you’ll need a new test for a new profile.", fr: "Expirés — un nouveau test sera nécessaire." }) : t({ en: "2 years from the test date", fr: "2 ans après la date du test" })) : t({ en: "Add your test date", fr: "Ajoutez la date du test" })}
            warn={dates?.expired}
          />
          <DateCard
            icon={<CalendarClock size={18} />}
            label={t({ en: "Earliest retake", fr: "Reprise au plus tôt" })}
            value={dates ? formatDate(dates.earliestRetake, locale) : "—"}
            note={dates ? t({ en: `${dates.retakeGapDays} days after the test`, fr: `${dates.retakeGapDays} jours après le test` }) : t({ en: "Add your test date", fr: "Ajoutez la date du test" })}
          />
        </div>
        {dates?.remarkSuspended && (
          <p className="rounded-2xl bg-gold/15 px-4 py-3 text-[13px] text-navy">
            {t({ en: "Note: TCF re-marking is suspended for sessions from 1 September 2026, so plan on a retake rather than a review.", fr: "À noter : la révision des notes du TCF est suspendue pour les sessions depuis le 1er septembre 2026 ; prévoyez plutôt une reprise." })}
          </p>
        )}
        <Disclaimer />
      </div>
    </div>
  );
}

function Gauge({ value, delay }: { value: number | null; delay: number }) {
  const R = 26;
  const C = Math.PI * R; // half circle
  const frac = value == null ? 0 : Math.min(1, Math.max(0, (value - 3) / 7));
  const color = value == null ? "rgba(255,255,255,0.2)" : value >= 7 ? "#34d399" : value >= 5 ? "#f6c453" : "#ff4458";
  return (
    <div className="relative mx-auto mt-2 h-[52px] w-[76px]">
      <svg viewBox="0 0 64 36" className="h-full w-full">
        <path d="M6 32 A26 26 0 0 1 58 32" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" strokeLinecap="round" />
        <motion.path d="M6 32 A26 26 0 0 1 58 32" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - frac), stroke: color }} initial={{ strokeDashoffset: C }} transition={{ duration: 1, delay, ease: [0.16, 1, 0.3, 1] }} />
      </svg>
      <motion.div key={String(value)} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="absolute inset-x-0 bottom-0 font-display text-[28px] leading-none">
        {value == null ? "—" : nclcLabel(value)}
      </motion.div>
    </div>
  );
}

function DateCard({ icon, label, value, note, warn }: { icon: React.ReactNode; label: string; value: string; note: string; warn?: boolean }) {
  return (
    <div className={cn("rounded-[20px] border bg-white p-5", warn ? "border-maple/30" : "border-navy/[0.07]")}>
      <div className="flex items-center gap-2 text-[12.5px] text-slate-ink">
        <span className={warn ? "text-maple" : "text-teal"}>{icon}</span>
        {label}
      </div>
      <div className="mt-2 text-[17px] font-semibold text-navy">{value}</div>
      <div className={cn("mt-0.5 text-[12px]", warn ? "text-maple" : "text-slate-ink")}>{note}</div>
    </div>
  );
}

/** Schematic of a TEF results table (not a real certificate) showing which column to read. */
function TefHelper() {
  const { t } = useI18n();
  const rows = [
    ["Compréhension orale", "512", "293"],
    ["Compréhension écrite", "538", "251"],
    ["Expression écrite", "455", "362"],
    ["Expression orale", "421", "331"],
  ];
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-navy/10 bg-paper">
      <div className="grid grid-cols-[1.4fr_0.8fr_1fr] border-b border-navy/10 bg-navy/[0.04] text-[11px] font-semibold uppercase tracking-wide text-slate-ink">
        <div className="px-3 py-2">Épreuve</div>
        <div className="px-3 py-2">Score /699</div>
        <div className="bg-maple/10 px-3 py-2 text-maple">Équivalence ancien score</div>
      </div>
      {rows.map((r, i) => (
        <div key={r[0]} className="grid grid-cols-[1.4fr_0.8fr_1fr] text-[12.5px]">
          <div className="px-3 py-2 text-navy">{r[0]}</div>
          <div className="px-3 py-2 font-mono text-slate-ink/60 line-through">{r[1]}</div>
          <motion.div initial={{ backgroundColor: "rgba(200,16,46,0)" }} animate={{ backgroundColor: "rgba(200,16,46,0.08)" }} transition={{ delay: 0.2 + i * 0.08 }} className="px-3 py-2 font-mono font-semibold text-maple">
            {r[2]}
          </motion.div>
        </div>
      ))}
      <p className="border-t border-navy/10 px-3 py-2 text-[11.5px] text-slate-ink">
        {t({ en: "Illustration only. Enter the numbers from the highlighted column.", fr: "Illustration seulement. Entrez les chiffres de la colonne surlignée." })}
      </p>
    </div>
  );
}
