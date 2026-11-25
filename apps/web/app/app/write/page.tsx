"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, FileText, Loader2, PenLine } from "lucide-react";
import { SpotlightCard } from "@/components/fx/Spotlight";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { formatDate } from "@/lib/goals";
import type { Attempt, TaskBlueprint } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function WriteHub() {
  const { t, locale } = useI18n();
  const { goal } = useActiveGoal();
  const [blueprints, setBlueprints] = useState<TaskBlueprint[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    data.listBlueprints("writing").then(setBlueprints);
    data.listAttempts({ skill: "writing" }).then(setAttempts);
  }, []);

  const groups = useMemo(() => {
    if (!blueprints) return [];
    const tef = blueprints.filter((b) => b.exam === "TEF_CANADA");
    const tcf = blueprints.filter((b) => b.exam === "TCF_CANADA");
    const g = [
      { exam: "TEF Canada", list: tef, key: "TEF_CANADA" },
      { exam: "TCF Canada", list: tcf, key: "TCF_CANADA" },
    ];
    return goal?.exam === "TCF_CANADA" ? g.reverse() : g;
  }, [blueprints, goal]);

  return (
    <div className="space-y-8">
      <header className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-gold/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-maple/30 blur-3xl" />
        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
            <PenLine size={13} className="text-gold" /> Writing X-Ray
          </span>
          <h1 className="mt-4 text-[2.2rem] font-semibold leading-[1.02] tracking-[-0.03em]">
            {t({ en: "Write it. We’ll", fr: "Écrivez. On fait" })} <span className="font-display font-normal italic text-gold">{t({ en: "X-ray it.", fr: "la radio." })}</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/65">
            {t({
              en: "Three graders and a judge score your text against the rubric. You get one Top Fix, a minimal rewrite and an honest range — never a fake-precise number.",
              fr: "Trois correcteurs et un juge évaluent votre texte selon la grille. Vous recevez une correction clé, une réécriture minimale et une fourchette honnête — jamais un chiffre faussement précis.",
            })}
          </p>
        </div>
      </header>

      {groups.map((g, gi) => (
        <section key={g.key}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-navy">
              {g.exam} · {t({ en: "Expression écrite", fr: "Expression écrite" })}
            </h2>
            {goal?.exam === g.key && <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#1f5677]">{t({ en: "Your exam", fr: "Votre examen" })}</span>}
          </div>
          <div className={cn("grid gap-4", g.list.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {g.list.map((b, i) => (
              <motion.div key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.1 + i * 0.06 }} whileHover={{ y: -4 }}>
                <Link href={`/app/write/${b.id}`} className="block h-full">
                  <SpotlightCard color="rgba(246,196,83,0.22)" className="h-full rounded-[22px] border border-navy/[0.06] bg-white">
                    <div className="relative flex h-full flex-col p-5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-ink">{b.name}</span>
                        <ArrowRight size={16} className="text-navy transition-transform group-hover:translate-x-1" />
                      </div>
                      <div className="mt-3 text-[1.15rem] font-semibold leading-snug text-navy">{t({ en: b.short_en, fr: b.short_fr })}</div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-ink">{t({ en: b.instructions_en, fr: b.instructions_fr })}</p>
                      <div className="mt-auto flex gap-2 pt-4 text-[12px] text-slate-ink">
                        <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1">
                          <FileText size={12} /> {b.max_words ? `${b.min_words}–${b.max_words}` : `${b.min_words}+`}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1">
                          <Clock size={12} /> {Math.round(b.time_limit_sec / 60)} min
                        </span>
                      </div>
                    </div>
                  </SpotlightCard>
                </Link>
              </motion.div>
            ))}
          </div>
        </section>
      ))}
      {!blueprints && <div className="h-48 animate-pulse rounded-[22px] bg-white" />}

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-navy">{t({ en: "Your texts", fr: "Vos textes" })}</h2>
        {!attempts && <div className="h-24 animate-pulse rounded-[22px] bg-white" />}
        {attempts?.length === 0 && (
          <div className="rounded-[22px] border border-dashed border-navy/15 bg-white/60 px-6 py-10 text-center text-[14px] text-slate-ink">
            {t({ en: "Nothing yet. Your first X-Ray takes about 15 minutes.", fr: "Rien pour l’instant. Votre première radio prend environ 15 minutes." })}
          </div>
        )}
        <div className="space-y-2">
          {attempts?.map((a, i) => {
            const bp = blueprints?.find((b) => b.id === a.blueprint_id);
            const pending = a.status === "queued" || a.status === "processing";
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Link href={`/app/attempts/${a.id}`} className="flex items-center gap-4 rounded-2xl border border-navy/[0.06] bg-white px-4 py-3.5 transition hover:border-navy/20">
                  <ScoreChip a={a} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium text-navy">
                      {bp?.name ?? a.blueprint_id} · {bp ? t({ en: bp.short_en, fr: bp.short_fr }) : ""}
                      {a.context === "diagnostic" && <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[10.5px] font-semibold uppercase text-amber-700">Gap Radar</span>}
                    </div>
                    <div className="truncate text-[12.5px] text-slate-ink">
                      {formatDate(a.created_at.slice(0, 10), locale, { month: "short", day: "numeric" })} · {a.word_count} {t({ en: "words", fr: "mots" })}
                    </div>
                  </div>
                  {pending ? <Loader2 size={16} className="animate-spin text-slate-ink" /> : <ArrowRight size={16} className="text-slate-ink" />}
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ScoreChip({ a }: { a: Attempt }) {
  const r = a.result;
  if (!r) return <span className="grid h-11 w-14 place-items-center rounded-xl bg-light font-mono text-[12px] text-slate-ink">…</span>;
  return (
    <span className={cn("grid h-11 w-14 shrink-0 place-items-center rounded-xl font-display text-[1.35rem] leading-none", r.overall >= 7 ? "bg-mint/15 text-emerald-700" : r.overall >= 5 ? "bg-gold/20 text-amber-700" : "bg-maple/10 text-maple")}>
      {r.uncertain ? "~" : ""}
      {r.overall.toFixed(1)}
    </span>
  );
}
