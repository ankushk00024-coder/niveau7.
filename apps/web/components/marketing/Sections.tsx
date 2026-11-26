"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "motion/react";
import { useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, Ear, Eye, HeartHandshake, Lock, Plus, Scale } from "lucide-react";
import { Reveal, WordsReveal } from "@/components/fx/Reveal";
import { Magnetic } from "@/components/fx/Magnetic";
import { Aurora } from "@/components/fx/Aurora";
import { CountUp } from "@/components/fx/CountUp";
import { Logo } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/cn";

/* ───────────── Marquee ───────────── */
export function Marquee() {
  const words = ["Expression orale", "NCLC 7", "Compréhension écrite", "TEF Canada", "Expression écrite", "TCF Canada", "Compréhension orale", "Entrée express", "PEQ", "Weakest link"];
  return (
    <div className="relative overflow-hidden border-y border-white/[0.06] bg-ink-900 py-6">
      <div className="flex w-max animate-marquee gap-10 whitespace-nowrap">
        {[...words, ...words].map((w, i) => (
          <span key={i} className="flex items-center gap-10 text-[clamp(1.4rem,3vw,2.2rem)] font-semibold tracking-tight text-white/[0.85]">
            <span className={i % 2 ? "font-display font-normal italic text-white/50" : ""}>{w}</span>
            <span className="text-maple-400">✦</span>
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-ink-900" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-ink-900" />
    </div>
  );
}

/* ───────────── How it works ───────────── */
export function HowItWorks() {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  const h = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const steps = [
    { n: "01", title: { en: "Set your goal", fr: "Fixez votre objectif" }, body: { en: "Express Entry, Quebec, citizenship or career. Pick TEF, TCF — or let us help you choose.", fr: "Entrée express, Québec, citoyenneté ou carrière. Choisissez le TEF, le TCF — ou laissez-nous vous aider." }, min: "3 min" },
    { n: "02", title: { en: "Find your gap", fr: "Trouvez votre écart" }, body: { en: "The Level test estimates all four skills, each with a margin, and names your weakest link.", fr: "Le Test de niveau estime les quatre compétences, chacune avec sa marge, et identifie votre maillon faible." }, min: "25 min" },
    { n: "03", title: { en: "Train what matters", fr: "Entraînez l’essentiel" }, body: { en: "Daily missions sized to your hours. Speaking with the AI examiner, essays through the X-Ray.", fr: "Des missions quotidiennes adaptées à vos heures. L’oral avec l’Examinateur jumeau, l’écrit avec la Radiographie." }, min: "15–30 min/day" },
    { n: "04", title: { en: "Book when you’re ready", fr: "Réservez quand vous êtes prêt" }, body: { en: "Readiness above 80% means every skill is likely to clear seven. Then — and only then — we say book.", fr: "Au-dessus de 80 %, chaque compétence devrait dépasser sept. Alors — et seulement alors — nous disons de réserver." }, min: "≥ 80%" },
  ];
  return (
    <section className="bg-paper py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <Reveal>
            <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-maple">{t({ en: "How it works", fr: "Comment ça marche" })}</span>
          </Reveal>
          <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-navy">
            <WordsReveal text={t({ en: "Four steps. One honest answer.", fr: "Quatre étapes. Une réponse honnête." })} />
          </h2>
        </div>
        <div ref={ref} className="relative mt-16 pl-10 sm:pl-16">
          <div className="absolute bottom-2 left-[15px] top-2 w-[2px] rounded bg-navy/[0.08] sm:left-[23px]" />
          <motion.div style={{ height: h }} className="absolute left-[15px] top-2 w-[2px] rounded bg-gradient-to-b from-maple via-gold to-mint sm:left-[23px]" />
          <div className="space-y-14">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={0.05 * i} className="relative">
                <span className="absolute -left-10 top-0 grid h-8 w-8 place-items-center rounded-full border-2 border-paper bg-navy font-mono text-[11px] font-semibold text-white shadow-[0_0_0_4px_rgba(20,33,61,0.06)] sm:-left-16 sm:h-12 sm:w-12 sm:text-sm">
                  {s.n}
                </span>
                <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-baseline">
                  <div>
                    <h3 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">{t(s.title)}</h3>
                    <p className="mt-2 max-w-xl text-[16px] leading-relaxed text-slate-ink">{t(s.body)}</p>
                  </div>
                  <span className="w-fit rounded-full border border-navy/10 bg-white px-3 py-1 font-mono text-[12px] text-navy">{s.min}</span>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Principles ───────────── */
export function Principles() {
  const { t } = useI18n();
  const items = [
    { icon: <Scale size={20} />, title: { en: "Honest measurement", fr: "Mesure honnête" }, body: { en: "Every score shows a range. If our graders disagree, we say “uncertain” instead of faking precision.", fr: "Chaque note affiche une fourchette. Si nos correcteurs divergent, nous disons « incertain » au lieu d’inventer une précision." }, color: "text-aqua" },
    { icon: <HeartHandshake size={20} />, title: { en: "Ethical engagement", fr: "Engagement éthique" }, body: { en: "No guilt copy, no streak-loss upsells, at most one notification a day.", fr: "Aucune culpabilisation, aucune vente liée à la perte de série, au plus une notification par jour." }, color: "text-maple-300" },
    { icon: <Lock size={20} />, title: { en: "Private by design", fr: "Confidentiel par conception" }, body: { en: "Data stays in Canada. Voice recording needs your consent. Delete everything in one tap.", fr: "Les données restent au Canada. L’enregistrement vocal exige votre consentement. Tout supprimer en un geste." }, color: "text-gold" },
    { icon: <Ear size={20} />, title: { en: "Fair to every accent", fr: "Équitable pour tous les accents" }, body: { en: "We audit scores by first language and correct any systematic under-scoring.", fr: "Nous vérifions les notes par langue maternelle et corrigeons toute sous-notation systématique." }, color: "text-mint" },
    { icon: <Eye size={20} />, title: { en: "Original content only", fr: "Contenu original uniquement" }, body: { en: "Tasks follow public exam formats. We never use leaked or memorised exam questions.", fr: "Les tâches suivent les formats publics. Jamais de questions d’examen divulguées ou mémorisées." }, color: "text-aqua" },
  ];
  return (
    <section className="grain relative overflow-hidden bg-navy py-28 text-white sm:py-36">
      <div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-maple/25 blur-[120px]" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Reveal>
              <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-gold">{t({ en: "Our principles", fr: "Nos principes" })}</span>
            </Reveal>
            <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
              <WordsReveal text={t({ en: "Built on trust,", fr: "Bâti sur la confiance," })} />{" "}
              <span className="font-display font-normal italic text-gold">
                <WordsReveal text={t({ en: "not hype.", fr: "pas sur le battage." })} delay={0.25} />
              </span>
            </h2>
            <Reveal delay={0.2} className="mt-10 grid grid-cols-2 gap-6">
              <div>
                <div className="font-display text-6xl text-white">
                  <CountUp to={4} />
                </div>
                <div className="mt-1 text-[13px] text-white/55">{t({ en: "skills, one readiness score", fr: "compétences, une seule préparation" })}</div>
              </div>
              <div>
                <div className="font-display text-6xl text-white">
                  <CountUp to={1} />
                </div>
                <div className="mt-1 text-[13px] text-white/55">{t({ en: "nudge a day, maximum", fr: "rappel par jour, maximum" })}</div>
              </div>
            </Reveal>
          </div>
          <div className="space-y-3">
            {items.map((it, i) => (
              <Reveal key={i} delay={i * 0.05}>
                <div className="group flex gap-5 rounded-[22px] border border-white/[0.08] bg-white/[0.03] p-6 transition duration-500 hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.06]">
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/[0.07] transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110", it.color)}>{it.icon}</span>
                  <div>
                    <h3 className="text-lg font-semibold">{t(it.title)}</h3>
                    <p className="mt-1.5 text-[14.5px] leading-relaxed text-white/60">{t(it.body)}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── Exams ───────────── */
export function Exams() {
  const { t } = useI18n();
  const exams = [
    {
      name: "TEF Canada",
      org: "CCI Paris Île-de-France",
      rows: [
        [t({ en: "Speaking format", fr: "Format oral" }), t({ en: "A: get information · B: persuade", fr: "A : s’informer · B : convaincre" })],
        [t({ en: "Retake gap", fr: "Délai de reprise" }), t({ en: "20 days", fr: "20 jours" })],
        [t({ en: "NCLC 7 speaking", fr: "NCLC 7 oral" }), "310–348"],
        [t({ en: "Results valid", fr: "Validité" }), t({ en: "2 years", fr: "2 ans" })],
      ],
      grad: "from-maple/20 via-transparent",
    },
    {
      name: "TCF Canada",
      org: "France Éducation international",
      rows: [
        [t({ en: "Speaking format", fr: "Format oral" }), t({ en: "T1 interview · T2 interact · T3 opinion", fr: "T1 entretien · T2 interaction · T3 opinion" })],
        [t({ en: "Retake gap", fr: "Délai de reprise" }), t({ en: "30 days", fr: "30 jours" })],
        [t({ en: "NCLC 7 speaking", fr: "NCLC 7 oral" }), "10–11 / 20"],
        [t({ en: "Results valid", fr: "Validité" }), t({ en: "2 years", fr: "2 ans" })],
      ],
      grad: "from-teal/25 via-transparent",
    },
  ];
  return (
    <section id="exams" className="bg-light py-28 sm:py-36">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <Reveal>
            <span className="text-[12px] font-semibold uppercase tracking-[0.2em] text-teal">{t({ en: "Both accepted by IRCC", fr: "Tous deux acceptés par IRCC" })}</span>
          </Reveal>
          <h2 className="mt-4 text-[clamp(2rem,4.6vw,3.4rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-navy">
            <WordsReveal text={t({ en: "TEF or TCF? We’ll help you pick.", fr: "TEF ou TCF ? On vous aide à choisir." })} />
          </h2>
        </div>
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          {exams.map((e, i) => (
            <Reveal key={e.name} delay={i * 0.1}>
              <motion.div whileHover={{ y: -6 }} transition={{ type: "spring", stiffness: 300, damping: 22 }} className="relative overflow-hidden rounded-[28px] border border-navy/[0.07] bg-white p-7 shadow-[0_20px_60px_-40px_rgba(20,33,61,0.4)] sm:p-9">
                <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60", e.grad)} />
                <div className="relative">
                  <div className="text-[12px] text-slate-ink">{e.org}</div>
                  <div className="mt-1 text-3xl font-semibold tracking-tight text-navy">{e.name}</div>
                  <dl className="mt-7 divide-y divide-navy/[0.07]">
                    {e.rows.map(([k, v]) => (
                      <div key={k} className="flex items-baseline justify-between gap-4 py-3.5 text-[14px]">
                        <dt className="text-slate-ink">{k}</dt>
                        <dd className="text-right font-medium text-navy">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </motion.div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.2}>
          <p className="mx-auto mt-6 max-w-2xl text-center text-[12.5px] text-slate-ink">
            {t({
              en: "Conversion tables from the IRCC Express Entry language test page. Always verify current rules with official sources.",
              fr: "Tables de conversion de la page IRCC sur les tests linguistiques d’Entrée express. Vérifiez toujours les règles en vigueur auprès des sources officielles.",
            })}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────────── FAQ ───────────── */
export function Faq() {
  const { t } = useI18n();
  const [open, setOpen] = useState<number | null>(0);
  const qs = [
    { q: { en: "Is Niveau 7 a French course?", fr: "Niveau 7 est-il un cours de français ?" }, a: { en: "No. It’s an exam coach. We assume you’re already learning French and focus on getting your weakest TEF or TCF skill to the level you need.", fr: "Non. C’est un coach d’examen. Nous supposons que vous apprenez déjà le français et nous concentrons sur votre compétence la plus faible au TEF ou au TCF." } },
    { q: { en: "How accurate are the AI scores?", fr: "Les notes IA sont-elles fiables ?" }, a: { en: "Every score shows a range, not a fake-precise number. We calibrate against certified examiners and real certificates, and label scores “Beta estimate” until our checks pass.", fr: "Chaque note affiche une fourchette, pas un chiffre faussement précis. Nous calibrons avec des examinateurs certifiés et de vrais certificats, et affichons « estimation bêta » tant que nos contrôles ne sont pas validés." } },
    { q: { en: "Do you give immigration advice?", fr: "Donnez-vous des conseils en immigration ?" }, a: { en: "No. CRS and booking tools are informational only. For your situation, talk to a licensed immigration consultant (RCIC) or lawyer.", fr: "Non. Les outils SCG et de réservation sont indicatifs. Pour votre situation, consultez un consultant réglementé (CRIC) ou un avocat." } },
    { q: { en: "Where is my data stored?", fr: "Où sont stockées mes données ?" }, a: { en: "In a Canadian data region. Voice recordings need your explicit consent, are kept 90 days by default, and can be deleted in one tap.", fr: "Dans une région de données canadienne. Les enregistrements vocaux exigent votre consentement, sont conservés 90 jours par défaut et peuvent être supprimés en un geste." } },
  ];
  return (
    <section className="bg-paper py-28 sm:py-32">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className="text-center text-[clamp(2rem,4.6vw,3rem)] font-semibold tracking-[-0.03em] text-navy">
          <WordsReveal text={t({ en: "Questions, answered.", fr: "Vos questions, nos réponses." })} />
        </h2>
        <div className="mt-12 space-y-3">
          {qs.map((item, i) => (
            <Reveal key={i} delay={i * 0.05}>
              <div className={cn("rounded-2xl border bg-white transition-colors", open === i ? "border-navy/15" : "border-navy/[0.07]")}>
                <button onClick={() => setOpen(open === i ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6" aria-expanded={open === i}>
                  <span className="text-[16px] font-medium text-navy">{t(item.q)}</span>
                  <motion.span animate={{ rotate: open === i ? 45 : 0 }} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy/[0.05] text-navy">
                    <Plus size={16} />
                  </motion.span>
                </button>
                <motion.div initial={false} animate={{ height: open === i ? "auto" : 0, opacity: open === i ? 1 : 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }} className="overflow-hidden">
                  <p className="px-5 pb-5 text-[15px] leading-relaxed text-slate-ink sm:px-6">{t(item.a)}</p>
                </motion.div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────── Final CTA ───────────── */
export function FinalCta() {
  const { t } = useI18n();
  return (
    <section className="grain relative isolate overflow-hidden bg-ink-900 py-32 text-white sm:py-44">
      <Aurora className="opacity-80" />
      <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
          whileInView={{ scale: 1, opacity: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="text-shine mx-auto font-display text-[clamp(8rem,22vw,15rem)] italic leading-[0.8]"
        >
          7
        </motion.div>
        <h2 className="mt-6 text-[clamp(2rem,5vw,3.8rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
          <WordsReveal text={t({ en: "Seven is closer than you think.", fr: "Le sept est plus proche que vous ne le pensez." })} />
        </h2>
        <Reveal delay={0.2}>
          <p className="mx-auto mt-5 max-w-xl text-[17px] text-white/65">
            {t({ en: "Start with the free Level test. In 25 minutes you’ll know exactly where you stand — and what to do tonight.", fr: "Commencez par le test de niveau gratuit. En 25 minutes, vous saurez où vous en êtes — et quoi faire ce soir." })}
          </p>
        </Reveal>
        <Reveal delay={0.3} className="mt-10 flex justify-center">
          <Magnetic>
            <Link href="/sign-in?mode=signup" className="ring-conic group inline-flex items-center gap-2 rounded-full bg-white px-8 py-4 text-[16px] font-semibold text-ink-900 shadow-[0_20px_60px_-10px_rgba(255,255,255,0.35)] transition hover:scale-[1.03]">
              {t({ en: "Find my gap — free", fr: "Mesurer mon écart" })}
              <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </Magnetic>
        </Reveal>
      </div>
    </section>
  );
}

/* ───────────── Footer ───────────── */
export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="bg-ink-950 text-white/60">
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo dark />
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed">{t({ en: "Your shortest path to seven — and an honest answer about when you’re ready.", fr: "Votre chemin le plus court vers le sept — et une réponse honnête sur le moment où vous êtes prêt." })}</p>
          </div>
          {[
            { h: t({ en: "Product", fr: "Produit" }), l: [t({ en: "Level test", fr: "Test de niveau" }), "AI examiner", "Writing feedback", t({ en: "CRS calculator", fr: "Calculateur SCG" })] },
            { h: t({ en: "Company", fr: "Entreprise" }), l: [t({ en: "Accuracy report", fr: "Rapport de précision" }), t({ en: "Results Wall", fr: "Mur des résultats" }), t({ en: "For consultants", fr: "Pour consultants" }), t({ en: "Contact", fr: "Contact" })] },
            { h: t({ en: "Legal", fr: "Légal" }), l: [t({ en: "Privacy (Law 25)", fr: "Confidentialité (Loi 25)" }), t({ en: "Terms", fr: "Conditions" }), t({ en: "AI disclosure", fr: "Divulgation IA" }), t({ en: "Status", fr: "État du service" })] },
          ].map((c) => (
            <div key={c.h}>
              <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-white/60">{c.h}</div>
              <ul className="mt-4 space-y-2.5 text-[14px]">
                {c.l.map((x) => (
                  <li key={x}>
                    <a href={x === t({ en: "CRS calculator", fr: "Calculateur SCG" }) ? "/crs-calculator" : x === t({ en: "Level test", fr: "Test de niveau" }) ? "/sign-in?mode=signup" : x === t({ en: "Accuracy report", fr: "Rapport de précision" }) ? "/accuracy" : x === t({ en: "Results Wall", fr: "Mur des résultats" }) ? "/results" : x === t({ en: "Privacy (Law 25)", fr: "Confidentialité (Loi 25)" }) ? "/privacy" : x === t({ en: "Terms", fr: "Conditions" }) ? "/terms" : x === t({ en: "AI disclosure", fr: "Divulgation IA" }) ? "/ai-disclosure" : x === t({ en: "Status", fr: "État du service" }) ? "/status" : x === t({ en: "For consultants", fr: "Pour consultants" }) ? "/b2b" : x === t({ en: "Contact", fr: "Contact" }) ? "/privacy#s8" : "/#method"} className="inline-flex items-center gap-1 transition hover:text-white">
                      {x}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-[12.5px] leading-relaxed">
          {t({
            en: "Niveau 7 is not affiliated with IRCC, CCI Paris Île-de-France or France Éducation international. CRS and booking tools are informational and are not immigration advice. ",
            fr: "Niveau 7 n’est affilié ni à IRCC, ni à la CCI Paris Île-de-France, ni à France Éducation international. Les outils SCG et de réservation sont indicatifs et ne constituent pas un conseil en immigration. ",
          })}
          <a href="https://college-ic.ca/protecting-the-public/find-an-immigration-consultant" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-white underline underline-offset-4">
            {t({ en: "Find a licensed consultant (RCIC)", fr: "Trouver un consultant agréé (CRIC)" })}
            <ArrowUpRight size={12} />
          </a>
        </div>
        <div className="mt-8 flex flex-col justify-between gap-3 text-[12.5px] text-white/60 sm:flex-row">
          <span>© {new Date().getFullYear()} Niveau 7</span>
          <span>{t({ en: "Made in Canada · Privacy-first (Law 25)", fr: "Fait au Canada · Confidentialité d’abord (Loi 25)" })}</span>
        </div>
      </div>
    </footer>
  );
}
