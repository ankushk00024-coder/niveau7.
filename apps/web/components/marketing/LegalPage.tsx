"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { useI18n, type Bi } from "@/lib/i18n";

export interface LegalSection {
  h: Bi;
  p: Bi[];
  /** optional bullet list shown after the paragraphs */
  items?: Bi[];
  /** optional paragraphs shown after the list */
  after?: Bi[];
}

/** Shared layout for /privacy, /terms, /ai-disclosure — bilingual, with a visible draft banner. */
export function LegalPage({ title, kicker, updated, sections, aside, icon, summary }: { title: Bi; kicker: Bi; updated: string; sections: LegalSection[]; aside?: ReactNode; icon: ReactNode; summary?: Bi[] }) {
  const { t } = useI18n();
  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="relative isolate overflow-hidden bg-ink-900 pb-28 pt-32 text-white sm:pt-40">
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            {icon}
          </motion.div>
          <div className="mt-5 text-[14px] font-semibold text-white/70">{t(kicker)}</div>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="mt-2 text-[clamp(2.2rem,6vw,3.6rem)] font-semibold leading-[1] tracking-[-0.035em]">
            {t(title)}
          </motion.h1>
          <p className="mt-4 text-[13px] text-white/60">
            {t({ en: "Last updated", fr: "Dernière mise à jour" })} {updated}
          </p>
        </div>
      </section>
      <div className="relative z-10 mx-auto -mt-16 grid max-w-5xl gap-5 px-4 pb-20 sm:px-6 lg:grid-cols-[1fr_280px]">
        <article className="space-y-6 rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)] sm:p-9">
          {summary && (
            <section className="rounded-2xl bg-light px-5 py-4" data-testid="legal-summary" aria-label={t({ en: "In short", fr: "En bref" })}>
              <h2 className="text-[15px] font-semibold text-navy">{t({ en: "In short", fr: "En bref" })}</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-slate-ink marker:text-maple-400">
                {summary.map((x, i) => (
                  <li key={i}>{t(x)}</li>
                ))}
              </ul>
            </section>
          )}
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
                {s.items && (
                  <ul className="list-disc space-y-1.5 pl-5 marker:text-navy/40">
                    {s.items.map((x, k) => (
                      <li key={k}>{t(x)}</li>
                    ))}
                  </ul>
                )}
                {s.after?.map((p, k) => (
                  <p key={`a${k}`}>{t(p)}</p>
                ))}
              </div>
            </motion.section>
          ))}
          <p className="border-t border-navy/[0.06] pt-5 text-[13px] leading-relaxed text-slate-ink">
            {t({
              en: "Written in plain language for the public preview of Parlé 7. It will be reviewed by a lawyer before the commercial launch; if anything changes in a way that matters to you, we will tell you first.",
              fr: "Rédigé en langage clair pour l’aperçu public de Parlé 7. Il sera relu par un avocat avant le lancement commercial ; si quelque chose d’important pour vous change, nous vous le dirons d’abord.",
            })}
          </p>
        </article>
        <aside className="h-fit space-y-3 lg:sticky lg:top-24">
          <nav className="rounded-[22px] bg-white p-4 text-[13px]" aria-label={t({ en: "On this page", fr: "Sur cette page" })}>
            <div className="mb-2 text-[13px] font-semibold text-slate-ink">{t({ en: "On this page", fr: "Sur cette page" })}</div>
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
