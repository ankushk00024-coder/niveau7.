"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, FlaskConical, Info, Scale, ShieldCheck, Target } from "lucide-react";
import { Nav } from "@/components/marketing/Nav";
import { Footer } from "@/components/marketing/Sections";
import { Aurora } from "@/components/fx/Aurora";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { l1Name, SKILL_HUE, SKILL_ICON, SKILL_NAME } from "@/components/trust/bits";
import { GOLD_TARGET } from "@/lib/ml/metrics";
import type { AccuracyReport } from "@/lib/types";
import { cn } from "@/lib/cn";

const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function AccuracyPage() {
  const { t, locale } = useI18n();
  const [r, setR] = useState<AccuracyReport | null | undefined>(undefined);
  useEffect(() => {
    data.getAccuracyReport().then(setR);
  }, []);

  return (
    <main className="overflow-x-clip bg-paper">
      <Nav />
      <section className="grain relative isolate overflow-hidden bg-ink-900 pb-32 pt-32 text-white sm:pt-40">
        <Aurora />
        <div className="relative mx-auto max-w-3xl px-4 text-center sm:px-6">
          <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <Scale size={24} />
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} className="mt-6 text-[clamp(2.2rem,6vw,4rem)] font-semibold leading-[0.98] tracking-[-0.035em]">
            {t({ en: "How accurate are we?", fr: "Quelle est notre précision ?" })} <span className="text-gradient-maple font-display font-normal italic">{t({ en: "Here are the numbers.", fr: "Voici les chiffres." })}</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mx-auto mt-5 max-w-xl text-[16.5px] text-white/65">
            {t({ en: "We compare our scores with certified examiners and with learners’ real TEF/TCF results — and publish what we find, including the parts that aren’t good enough yet.", fr: "Nous comparons nos scores à ceux d’examinateurs certifiés et aux vrais résultats TEF/TCF des apprenants — et publions ce que nous trouvons, y compris ce qui n’est pas encore assez bon." })}
          </motion.p>
          {r && (
            <p className="mt-5 text-[13px] text-white/45">
              {t({ en: "Generated", fr: "Généré le" })} {formatDate(r.generated_at, locale)} · {t({ en: "data", fr: "données" })} {r.date_from ? formatDate(r.date_from, locale, { month: "short", day: "numeric", year: "numeric" }) : "—"} → {r.date_to ? formatDate(r.date_to, locale, { month: "short", day: "numeric", year: "numeric" }) : "—"}
            </p>
          )}
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-20 max-w-5xl space-y-5 px-4 pb-20 sm:px-6">
        {r === undefined && <div className="h-64 animate-pulse rounded-[28px] bg-white" />}
        {r === null && (
          <section className="rounded-[28px] bg-white p-8 text-center shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)]">
            <FlaskConical className="mx-auto text-teal" />
            <h2 className="mt-3 text-xl font-semibold text-navy">{t({ en: "The first report is being prepared.", fr: "Le premier rapport est en préparation." })}</h2>
            <p className="mx-auto mt-2 max-w-md text-[14.5px] text-slate-ink">{t({ en: "It’s published as soon as our team runs it — even while the sample is small, and labelled as such.", fr: "Il est publié dès que l’équipe le génère — même si l’échantillon est petit, et indiqué comme tel." })}</p>
          </section>
        )}
        {r && (
          <>
            <section className="rounded-[28px] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.4)] sm:p-8" data-testid="accuracy-scoring">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-navy">
                  <ShieldCheck size={18} className="text-teal" /> {t({ en: "Our scores vs certified examiners", fr: "Nos scores vs examinateurs certifiés" })}
                </h2>
                {r.scoring.some((s) => s.n < GOLD_TARGET) && (
                  <span className="rounded-full bg-gold/20 px-3 py-1 text-[12px] font-semibold text-[#7a5300]" data-testid="small-n">
                    {t({ en: "Small sample — beta estimate", fr: "Petit échantillon — estimation bêta" })}
                  </span>
                )}
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {r.scoring.map((s, i) => {
                  const Icon = SKILL_ICON[s.skill];
                  return (
                    <motion.div key={s.skill} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="relative overflow-hidden rounded-[22px] bg-light/60 p-5">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-navy">
                        <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ background: SKILL_HUE[s.skill] }}>
                          <Icon size={15} />
                        </span>
                        {t(SKILL_NAME[s.skill])}
                      </div>
                      {s.n === 0 ? (
                        <p className="mt-4 text-[14px] text-slate-ink">{t({ en: "No examiner-marked samples yet.", fr: "Pas encore d’échantillons notés par des examinateurs." })}</p>
                      ) : (
                        <>
                          <div className="mt-4 flex items-baseline gap-2">
                            <span className="font-display text-[3.2rem] leading-none text-navy">{pct(s.within1)}</span>
                            <span className="text-[13px] text-slate-ink">{t({ en: "within ±1 NCLC", fr: "à ±1 NCLC près" })}</span>
                          </div>
                          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                            <motion.div className="h-full rounded-full bg-gradient-to-r from-teal to-mint" initial={{ width: 0 }} whileInView={{ width: pct(s.within1) }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 }} />
                          </div>
                          <div className="mt-3 flex gap-4 text-[12.5px] text-slate-ink">
                            <span>
                              n = <b className="font-mono text-navy">{s.n}</b>
                            </span>
                            <span>
                              MAE <b className="font-mono text-navy">{s.mae.toFixed(2)}</b>
                            </span>
                            <span className="truncate font-mono text-[11px]">{s.model_id}</span>
                          </div>
                        </>
                      )}
                    </motion.div>
                  );
                })}
              </div>
              <p className="mt-4 text-[12.5px] text-slate-ink">{t({ en: "Our target before scores lose the “beta” label: within ±1 NCLC on at least 90% of samples, with at least 150 examiner-marked samples per skill.", fr: "Notre objectif avant de retirer l’étiquette « bêta » : à ±1 NCLC près sur au moins 90 % des échantillons, avec au moins 150 échantillons notés par skill." })}</p>
            </section>

            <section className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
              <div className="rounded-[28px] bg-white p-6 sm:p-8" data-testid="accuracy-predictions">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-navy">
                  <Target size={18} className="text-maple" /> {t({ en: "Predictions vs real results", fr: "Prédictions vs vrais résultats" })}
                </h2>
                <p className="mt-1 text-[13px] text-slate-ink">{t({ en: `Our estimate in the 2 weeks before the test vs the official certificate · ${r.n_certificates} verified certificate${r.n_certificates === 1 ? "" : "s"}.`, fr: `Notre estimation dans les 2 semaines avant l’examen vs l’attestation officielle · ${r.n_certificates} attestation${r.n_certificates === 1 ? "" : "s"} vérifiée${r.n_certificates === 1 ? "" : "s"}.` })}</p>
                <div className="mt-4 space-y-2.5">
                  {r.predictions.map((p) => {
                    const Icon = SKILL_ICON[p.skill];
                    return (
                      <div key={p.skill} className="flex items-center gap-3 rounded-2xl bg-light/60 px-4 py-3 text-[13.5px]">
                        <Icon size={15} style={{ color: SKILL_HUE[p.skill] }} />
                        <span className="flex-1 text-navy">{t(SKILL_NAME[p.skill])}</span>
                        {p.n ? (
                          <span className="font-mono text-navy">
                            {pct(p.within1)} <span className="text-slate-ink">±1 · n {p.n}</span>
                          </span>
                        ) : (
                          <span className="text-[12.5px] text-slate-ink">{t({ en: "not enough data yet", fr: "pas encore assez de données" })}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[12.5px] text-slate-ink">
                  {t({ en: "Readiness calibration (ECE):", fr: "Calibration de la préparation (ECE) :" })} <b className="font-mono text-navy">{r.readiness_ece != null ? r.readiness_ece.toFixed(3) : t({ en: "needs ≥ 10 certificates", fr: "≥ 10 attestations requises" })}</b>
                </p>
              </div>
              <div className="rounded-[28px] bg-white p-6 sm:p-8">
                <h2 className="text-lg font-semibold text-navy">{t({ en: "By first language", fr: "Par langue maternelle" })}</h2>
                <p className="mt-1 text-[13px] text-slate-ink">{t({ en: "We check every group so no accent is scored unfairly.", fr: "Nous vérifions chaque groupe pour qu’aucun accent ne soit noté injustement." })}</p>
                <div className="mt-4 space-y-2">
                  {r.by_l1.length === 0 && <p className="text-[13px] text-slate-ink">—</p>}
                  {r.by_l1.map((g) => (
                    <div key={g.l1} className="flex items-center gap-3 text-[13px]">
                      <span className="w-24 shrink-0 text-navy">{l1Name(g.l1) ?? g.l1}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-light">
                        <motion.span className={cn("block h-full rounded-full", g.within1 >= 0.9 ? "bg-mint" : "bg-gold")} initial={{ width: 0 }} animate={{ width: pct(g.within1) }} transition={{ duration: 0.8, delay: 0.3 }} />
                      </span>
                      <span className="w-20 text-right font-mono text-[12px] text-slate-ink">
                        {pct(g.within1)} · {g.n}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        <section className="rounded-[28px] border border-navy/[0.06] bg-white p-6 sm:p-8" data-testid="limitations">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-navy">
            <Info size={18} /> {t({ en: "Honest limitations", fr: "Limites, en toute honnêteté" })}
          </h2>
          <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-slate-ink">
            {[
              { en: "Small samples move a lot. Until each skill has 150+ examiner-marked samples, treat these numbers as early signals, not guarantees.", fr: "Les petits échantillons bougent beaucoup. Tant que chaque compétence n’a pas 150 échantillons notés, considérez ces chiffres comme des signaux précoces, pas des garanties." },
              { en: "Learners who share certificates may not be typical — people who did well are more likely to share.", fr: "Les apprenants qui partagent leur attestation ne sont peut-être pas représentatifs — ceux qui ont réussi partagent plus volontiers." },
              { en: "Speaking scores are based on transcripts today; pronunciation is not yet scored acoustically.", fr: "Les scores d’oral se basent aujourd’hui sur des transcriptions ; la prononciation n’est pas encore notée acoustiquement." },
              { en: "Real exam conditions (stress, a different examiner, the day itself) add variation no model can remove.", fr: "Les vraies conditions d’examen (stress, autre examinateur, le jour même) ajoutent une variation qu’aucun modèle ne supprime." },
              { en: "Niveau 7 is not affiliated with France Éducation international or CCI Paris Île-de-France. Our scores are practice estimates, not official results.", fr: "Niveau 7 n’est pas affilié à France Éducation international ni à la CCI Paris Île-de-France. Nos scores sont des estimations d’entraînement, pas des résultats officiels." },
            ].map((x, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-maple" /> {t(x)}
              </li>
            ))}
          </ul>
          <Link href="/results" className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold text-teal">
            {t({ en: "See verified learner results", fr: "Voir les résultats vérifiés" })} <ArrowRight size={15} />
          </Link>
        </section>
      </div>
      <Footer />
    </main>
  );
}
