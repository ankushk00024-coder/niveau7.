"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock, HeartHandshake, Loader2, Mic } from "lucide-react";
import { SpotlightCard } from "@/components/fx/Spotlight";
import { ExaminerAvatar } from "@/components/speaking/Avatar";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { useActiveGoal } from "@/lib/useGoal";
import { formatDate } from "@/lib/goals";
import { PERSONAS, SPEAKING_BLUEPRINTS, SPEAKING_SCENARIOS } from "@/lib/speaking/content";
import type { Attempt } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function SpeakHub() {
  const { t, locale } = useI18n();
  const { goal } = useActiveGoal();
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    data.listAttempts({ skill: "speaking" }).then(setAttempts);
    data.getAbandonStreak().then(setStreak);
  }, []);

  const groups = useMemo(() => {
    const g = [
      { exam: "TEF Canada", key: "TEF_CANADA", list: SPEAKING_BLUEPRINTS.filter((b) => b.exam === "TEF_CANADA") },
      { exam: "TCF Canada", key: "TCF_CANADA", list: SPEAKING_BLUEPRINTS.filter((b) => b.exam === "TCF_CANADA") },
    ];
    return goal?.exam === "TCF_CANADA" ? g.reverse() : g;
  }, [goal]);

  return (
    <div className="space-y-8">
      <header className="grain relative isolate overflow-hidden rounded-[28px] bg-ink-900 p-6 text-white sm:p-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-aqua/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-maple/30 blur-3xl" />
        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
              <Mic size={13} className="text-aqua" /> Examiner Twin
            </span>
            <h1 className="mt-4 text-[2.2rem] font-semibold leading-[1.02] tracking-[-0.03em]">
              {t({ en: "Speak with an examiner", fr: "Parlez avec un examinateur" })} <span className="font-display font-normal italic text-aqua">{t({ en: "who answers back.", fr: "qui vous répond." })}</span>
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-white/65">
              {t({
                en: "Exact TEF and TCF speaking formats, in Québécois, European or Acadian French. Turn the pressure up for exam nerves, or down with Confidence Mode.",
                fr: "Formats oraux exacts du TEF et du TCF, avec un accent québécois, européen ou acadien. Montez la pression, ou baissez-la avec le mode confiance.",
              })}
            </p>
          </div>
          <div className="hidden -space-x-6 md:flex">
            {PERSONAS.slice(0, 4).map((p, i) => (
              <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.1 }}>
                <ExaminerAvatar persona={p} state="idle" size={86} />
              </motion.div>
            ))}
          </div>
        </div>
      </header>

      <AnimatePresence>
        {streak >= 2 && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col justify-between gap-4 rounded-[22px] border border-mint/40 bg-gradient-to-r from-mint/15 to-white p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-mint text-white">
                <HeartHandshake size={20} />
              </span>
              <div>
                <div className="font-semibold text-navy">{t({ en: "Want to try Confidence Mode?", fr: "Envie d’essayer le mode confiance ?" })}</div>
                <p className="text-[13.5px] text-slate-ink">
                  {t({ en: "Speaking under pressure is hard. A gentle examiner, no timer, redo any answer — and no score unless you ask.", fr: "Parler sous pression, c’est difficile. Un examinateur doux, sans minuterie, des réponses à refaire — et aucune note sauf si vous la demandez." })}
                </p>
              </div>
            </div>
            <Link href="/app/speak/TCF_EO_T1?mode=confidence" className="shrink-0 rounded-xl bg-navy px-4 py-2.5 text-[13.5px] font-semibold text-white">
              {t({ en: "Try it", fr: "Essayer" })}
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {groups.map((g, gi) => (
        <section key={g.key}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold text-navy">{g.exam} · Expression orale</h2>
            {goal?.exam === g.key && <span className="rounded-full bg-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal">{t({ en: "Your exam", fr: "Votre examen" })}</span>}
          </div>
          <div className={cn("grid gap-4", g.list.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            {g.list.map((b, i) => {
              const persona = PERSONAS.find((p) => p.id === SPEAKING_SCENARIOS.find((s) => s.blueprint_id === b.id)?.persona_id) ?? PERSONAS[0];
              return (
                <motion.div key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: gi * 0.1 + i * 0.06 }} whileHover={{ y: -4 }}>
                  <Link href={`/app/speak/${b.id}`} className="block h-full">
                    <SpotlightCard color={`hsl(${persona.hue} 80% 60% / 0.18)`} className="h-full rounded-[22px] border border-navy/[0.06] bg-white">
                      <div className="relative flex h-full flex-col p-5">
                        <div className="flex items-start justify-between">
                          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-ink">{b.name}</span>
                          <ExaminerAvatar persona={persona} state="idle" size={44} />
                        </div>
                        <div className="mt-2 text-[1.15rem] font-semibold leading-snug text-navy">{t({ en: b.short_en, fr: b.short_fr })}</div>
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-slate-ink">{t({ en: b.instructions_en, fr: b.instructions_fr })}</p>
                        <div className="mt-auto flex items-center justify-between pt-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-light px-2.5 py-1 text-[12px] text-slate-ink">
                            <Clock size={12} /> {Math.round((b.time_limit_sec + b.prep_time_sec) / 60)} min
                          </span>
                          <ArrowRight size={16} className="text-navy transition-transform group-hover:translate-x-1" />
                        </div>
                      </div>
                    </SpotlightCard>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>
      ))}

      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-navy">{t({ en: "Your sessions", fr: "Vos séances" })}</h2>
        {!attempts && <div className="h-24 animate-pulse rounded-[22px] bg-white" />}
        {attempts?.length === 0 && (
          <div className="rounded-[22px] border border-dashed border-navy/15 bg-white/60 px-6 py-10 text-center text-[14px] text-slate-ink">
            {t({ en: "No scored sessions yet. TCF Tâche 1 is a gentle 2-minute start.", fr: "Aucune séance notée. La tâche 1 du TCF est un départ en douceur de 2 minutes." })}
          </div>
        )}
        <div className="space-y-2">
          {attempts?.map((a, i) => {
            const bp = SPEAKING_BLUEPRINTS.find((b) => b.id === a.blueprint_id);
            const r = a.speaking_result;
            const pending = a.status === "queued" || a.status === "processing";
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                <Link href={`/app/attempts/${a.id}`} className="flex items-center gap-4 rounded-2xl border border-navy/[0.06] bg-white px-4 py-3.5 transition hover:border-navy/20">
                  <span className={cn("grid h-11 w-14 shrink-0 place-items-center rounded-xl font-display text-[1.35rem] leading-none", !r ? "bg-light text-slate-ink" : r.overall >= 7 ? "bg-mint/15 text-emerald-700" : r.overall >= 5 ? "bg-gold/20 text-amber-700" : "bg-maple/10 text-maple")}>
                    {r ? `${r.uncertain ? "~" : ""}${r.overall.toFixed(1)}` : "…"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium text-navy">
                      {bp?.name} · {bp ? t({ en: bp.short_en, fr: bp.short_fr }) : ""}
                      {a.context === "diagnostic" && <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-[10.5px] font-semibold uppercase text-amber-700">Gap Radar</span>}
                    </div>
                    <div className="truncate text-[12.5px] text-slate-ink">
                      {formatDate(a.created_at.slice(0, 10), locale, { month: "short", day: "numeric" })} · {a.word_count} {t({ en: "words spoken", fr: "mots prononcés" })}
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
