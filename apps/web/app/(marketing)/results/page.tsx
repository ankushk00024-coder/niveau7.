"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, Sparkles, TrendingUp } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { Aurora } from "@/components/fx/Aurora";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { EXAM_NAME, l1Name, SKILL_HUE, SKILL_ICON, SKILL_NAME } from "@/components/trust/bits";
import type { WallEntry } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function ResultsWallPage() {
  const { t } = useI18n();
  const [entries, setEntries] = useState<WallEntry[] | null>(null);
  useEffect(() => {
    data.getResultsWall().then(setEntries);
  }, []);

  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="grain relative isolate overflow-hidden bg-ink-900 pb-32 pt-32 text-white sm:pt-40">
        <Aurora />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="text-[clamp(2.2rem,6vw,4rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
            {t({ en: "Results Wall.", fr: "Le mur des résultats." })} <span className="text-gradient-maple font-display font-normal italic">{t({ en: "Verified, not cherry-picked.", fr: "Vérifiés, pas triés sur le volet." })}</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mx-auto mt-5 max-w-xl text-[16.5px] text-white/65">
            {t({ en: "Every story here comes from an official certificate our team checked, shared by a learner who chose to. No names — just levels, weeks and first language.", fr: "Chaque parcours ici vient d’une attestation officielle vérifiée par notre équipe, partagée par un apprenant qui l’a choisi. Aucun nom — seulement niveaux, semaines et langue maternelle." })}
          </motion.p>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-20 max-w-5xl px-4 pb-20 sm:px-6">
        {entries === null && <div className="h-56 animate-pulse rounded-[28px] bg-white" />}
        {entries && entries.length > 0 && (
          <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", entries.length === 1 && "mx-auto max-w-sm sm:grid-cols-1 lg:grid-cols-1", entries.length === 2 && "mx-auto max-w-3xl lg:grid-cols-2")} data-testid="wall">
            {entries.map((e, i) => (
              <WallCard key={e.id} e={e} i={i} />
            ))}
          </div>
        )}
        {entries && entries.length === 0 && (
          <section className="rounded-[28px] bg-white p-8 text-center shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)]" data-testid="wall-empty">
            <Sparkles className="mx-auto text-gold" />
            <h2 className="mt-3 text-xl font-semibold text-navy">{t({ en: "No verified stories yet.", fr: "Aucun parcours vérifié pour l’instant." })}</h2>
            <p className="mx-auto mt-2 max-w-md text-[14.5px] text-slate-ink">{t({ en: "We only show results we’ve verified. When learners share theirs, they’ll appear here — this is what one looks like:", fr: "Nous n’affichons que des résultats vérifiés. Quand des apprenants partagent les leurs, ils apparaîtront ici — en voici le format :" })}</p>
            <div className="mx-auto mt-6 max-w-sm text-left">
              <WallCard e={{ id: "example", exam: "TEF_CANADA", l1: "hi", skill: "speaking", from: 5.8, to: 7, weeks: 9, others: [{ skill: "writing", nclc: 7 }], verified_at: "", mine: false }} i={0} example />
            </div>
          </section>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/app/results/new" className="inline-flex h-12 items-center gap-2 rounded-2xl bg-navy px-6 text-[15px] font-semibold text-white">
            {t({ en: "Share your result", fr: "Partager votre résultat" })} <ArrowRight size={16} />
          </Link>
          <Link href="/accuracy" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-navy/10 bg-white px-6 text-[15px] font-semibold text-navy">
            {t({ en: "Accuracy report", fr: "Rapport de précision" })}
          </Link>
        </div>
      </div>
      <Footer />
    </main>
  );
}

function WallCard({ e, i, example }: { e: WallEntry; i: number; example?: boolean }) {
  const { t } = useI18n();
  const Icon = SKILL_ICON[e.skill];
  const l1 = l1Name(e.l1);
  return (
    <motion.article initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07, duration: 0.6, ease: [0.16, 1, 0.3, 1] }} whileHover={{ y: -4 }} className={cn("relative overflow-hidden rounded-[24px] bg-white p-5 shadow-[0_24px_60px_-36px_rgba(20,33,61,0.45)] ring-1", example ? "border border-dashed border-navy/20 ring-0" : "ring-navy/[0.06]")} data-testid="wall-card">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-2xl" style={{ background: SKILL_HUE[e.skill] }} aria-hidden />
      <div className="relative flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-navy">
          <Icon size={14} style={{ color: SKILL_HUE[e.skill] }} /> {t(SKILL_NAME[e.skill])}
        </span>
        {example ? (
          <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "Example", fr: "Exemple" })}</span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-mint/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
            <BadgeCheck size={11} /> {t({ en: "Verified", fr: "Vérifié" })}
            {e.mine && ` · ${t({ en: "you", fr: "vous" })}`}
          </span>
        )}
      </div>
      <div className="relative mt-4 flex items-baseline gap-2 font-display text-navy">
        <span className="text-[2rem] text-navy/45">{e.from.toFixed(1)}</span>
        <TrendingUp size={20} className="self-center text-mint" />
        <span className="text-[3rem] leading-none">{e.to}</span>
      </div>
      <p className="relative mt-2 text-[14px] text-navy">
        {t({ en: `in ${e.weeks} week${e.weeks > 1 ? "s" : ""}`, fr: `en ${e.weeks} semaine${e.weeks > 1 ? "s" : ""}` })}
        {l1 && <span className="text-slate-ink"> · {t({ en: `${l1} speaker`, fr: `langue maternelle : ${l1}` })}</span>}
        <span className="text-slate-ink"> · {EXAM_NAME[e.exam].split(" ")[0]}</span>
      </p>
      {e.others.length > 0 && (
        <div className="relative mt-3 flex flex-wrap gap-1.5">
          {e.others.map((o) => (
            <span key={o.skill} className="rounded-full bg-light px-2.5 py-0.5 text-[11.5px] text-slate-ink">
              {t(SKILL_NAME[o.skill])} <b className="font-mono text-navy">{o.nclc}</b>
            </span>
          ))}
        </div>
      )}
    </motion.article>
  );
}
