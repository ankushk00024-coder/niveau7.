"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { Aurora } from "@/components/fx/Aurora";
import { useI18n, type Bi } from "@/lib/i18n";

export interface LegalSection {
  h: Bi;
  p: Bi[];
}

/** Shared layout for /privacy, /terms, /ai-disclosure — bilingual, with a visible draft banner. */
export function LegalPage({ title, kicker, updated, sections, aside, icon }: { title: Bi; kicker: Bi; updated: string; sections: LegalSection[]; aside?: ReactNode; icon: ReactNode }) {
  const { t } = useI18n();
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="grain relative isolate overflow-hidden bg-ink-900 pb-28 pt-32 text-white sm:pt-40">
        <Aurora />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            {icon}
          </motion.div>
          <div className="mt-5 text-[12px] font-semibold uppercase tracking-[0.18em] text-white/50">{t(kicker)}</div>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="mt-2 text-[clamp(2.2rem,6vw,3.6rem)] font-semibold leading-[1] tracking-[-0.035em]">
            {t(title)}
          </motion.h1>
          <p className="mt-4 text-[13px] text-white/50">
            {t({ en: "Last updated", fr: "Dernière mise à jour" })} {updated}
          </p>
        </div>
      </section>
      <div className="relative z-10 mx-auto -mt-16 grid max-w-5xl gap-5 px-4 pb-20 sm:px-6 lg:grid-cols-[1fr_280px]">
        <article className="space-y-6 rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)] sm:p-9">
          <p className="rounded-2xl bg-gold/15 px-4 py-3 text-[13px] text-[#7a5300]">{t({ en: "Draft for the public preview — to be reviewed by counsel before the commercial launch.", fr: "Version provisoire pour l’aperçu public — à faire relire par un juriste avant le lancement commercial." })}</p>
          {sections.map((s, i) => (
            <motion.section key={i} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.05 }} id={`s${i + 1}`}>
              <h2 className="text-[1.15rem] font-semibold text-navy">
                <span className="mr-2 font-mono text-[13px] text-slate-ink">{String(i + 1).padStart(2, "0")}</span>
                {t(s.h)}
              </h2>
              <div className="mt-2 space-y-2.5 text-[14.5px] leading-relaxed text-slate-ink">
                {s.p.map((p, k) => (
                  <p key={k}>{t(p)}</p>
                ))}
              </div>
            </motion.section>
          ))}
        </article>
        <aside className="h-fit space-y-3 lg:sticky lg:top-24">
          <nav className="rounded-[22px] bg-white p-4 text-[13px]" aria-label={t({ en: "On this page", fr: "Sur cette page" })}>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{t({ en: "On this page", fr: "Sur cette page" })}</div>
            <ol className="space-y-1.5">
              {sections.map((s, i) => (
                <li key={i}>
                  <a href={`#s${i + 1}`} className="text-navy/80 hover:text-navy">
                    {t(s.h)}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {aside}
        </aside>
      </div>
      <Footer />
    </main>
  );
}
