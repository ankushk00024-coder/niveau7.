"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { ArrowRight, Award, BadgeCheck, FileText, Gift, Plus, ShieldCheck, Target, Users } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/goals";
import { EXAM_NAME, SKILL_HUE, SKILL_ICON, SKILL_NAME, SKILLS4, Toggle, VerificationPill } from "@/components/trust/bits";
import type { Certificate, ResultPair } from "@/lib/types";
import { cn } from "@/lib/cn";

export default function ResultsPage() {
  const { t, locale } = useI18n();
  const [certs, setCerts] = useState<Certificate[] | null>(null);
  const [pairs, setPairs] = useState<ResultPair[]>([]);

  useEffect(() => {
    Promise.all([data.listCertificates(), data.listResultPairs()]).then(([c, p]) => {
      setCerts(c);
      setPairs(p);
    });
  }, []);

  async function patch(id: string, p: { wall_opt_in?: boolean; consent_research?: boolean }) {
    const c = await data.updateCertificate(id, p);
    setCerts((xs) => (xs ?? []).map((x) => (x.id === c.id ? c : x)));
  }

  return (
    <div className="space-y-5">
      <section className="grain relative isolate overflow-hidden rounded-[30px] bg-ink-900 p-6 text-white sm:p-9">
        <div className="absolute -right-16 -top-24 h-80 w-80 rounded-full bg-gold/25 blur-3xl" aria-hidden />
        <div className="absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-teal/25 blur-3xl" aria-hidden />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <motion.div initial={{ rotate: -12, scale: 0.7, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200, damping: 16 }} className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-gold to-maple text-ink-900">
              <Award size={26} />
            </motion.div>
            <h1 className="mt-5 text-[2.2rem] font-semibold leading-[1.04] tracking-[-0.03em]">
              {t({ en: "Your real results.", fr: "Vos vrais résultats." })} <span className="font-display font-normal italic text-gold">{t({ en: "Our honest scorecard.", fr: "Notre bulletin honnête." })}</span>
            </h1>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/65">{t({ en: "Upload your TEF or TCF certificate and we’ll show how close our predictions were. Verified results earn a free month (or a donation) and make our accuracy numbers real.", fr: "Téléversez votre attestation TEF ou TCF et nous vous montrerons à quel point nos prédictions étaient justes. Les résultats vérifiés vous valent un mois gratuit (ou un don) et rendent nos chiffres de précision réels." })}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/app/results/new" className="ring-conic inline-flex h-12 items-center gap-2 rounded-2xl bg-white px-5 text-[15px] font-semibold text-ink-900">
                <Plus size={17} /> {t({ en: "Add a certificate", fr: "Ajouter une attestation" })}
              </Link>
              <Link href="/results" className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white/10 px-5 text-[14px] font-medium text-white hover:bg-white/15">
                <Users size={16} /> {t({ en: "Results Wall", fr: "Mur des résultats" })}
              </Link>
              <Link href="/accuracy" className="inline-flex h-12 items-center gap-2 rounded-2xl bg-white/10 px-5 text-[14px] font-medium text-white hover:bg-white/15">
                <ShieldCheck size={16} /> {t({ en: "Accuracy report", fr: "Rapport de précision" })}
              </Link>
            </div>
          </div>
          <ol className="space-y-2.5">
            {[
              { i: FileText, en: "Upload a photo or PDF — about 2 minutes", fr: "Téléversez une photo ou un PDF — environ 2 minutes" },
              { i: Target, en: "We pair it with our predictions from the 2 weeks before", fr: "Nous l’associons à nos prédictions des 2 semaines précédentes" },
              { i: BadgeCheck, en: "Our team verifies the document", fr: "Notre équipe vérifie le document" },
              { i: Gift, en: "Your thank-you is applied", fr: "Votre remerciement est appliqué" },
            ].map((s, k) => (
              <motion.li key={k} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 + k * 0.1 }} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-[13.5px] ring-1 ring-white/10">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10">
                  <s.i size={15} />
                </span>
                {t(s)}
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {!certs && <div className="h-48 animate-pulse rounded-[24px] bg-white" />}
      {certs && certs.length === 0 && (
        <section className="rounded-[24px] border border-dashed border-navy/15 bg-white px-6 py-12 text-center">
          <p className="text-[15px] font-medium text-navy">{t({ en: "No certificates yet.", fr: "Aucune attestation pour l’instant." })}</p>
          <p className="mt-1 text-[13.5px] text-slate-ink">{t({ en: "When your official result arrives, add it here — good news or not, it helps.", fr: "Quand votre résultat officiel arrive, ajoutez-le ici — bonne nouvelle ou non, ça aide." })}</p>
        </section>
      )}
      {certs?.map((c, ci) => {
        const ps = pairs.filter((p) => p.certificate_id === c.id);
        return (
          <motion.section key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: ci * 0.06 }} className="rounded-[24px] border border-navy/[0.06] bg-white p-5 sm:p-6" data-testid="certificate-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-slate-ink">{EXAM_NAME[c.exam]}</div>
                <h2 className="text-lg font-semibold text-navy">{formatDate(c.test_date, locale)}</h2>
              </div>
              <VerificationPill v={c.verification} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {SKILLS4.filter((s) => c.nclc[s] != null).map((s, i) => {
                const p = ps.find((x) => x.skill === s);
                const Icon = SKILL_ICON[s];
                return (
                  <motion.div key={s} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 + i * 0.06 }} className="rounded-2xl bg-light/60 p-3.5">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-slate-ink">
                      <Icon size={13} style={{ color: SKILL_HUE[s] }} /> {t(SKILL_NAME[s])}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-[1.9rem] leading-none text-navy">{c.nclc[s]}</span>
                      <span className="font-mono text-[11px] text-slate-ink">{c.raw_scores[s]}</span>
                    </div>
                    <div className="mt-1.5 text-[11.5px] text-slate-ink">
                      {p?.predicted != null ? (
                        <>
                          {t({ en: "we predicted", fr: "prédit" })} <b className="font-mono text-navy">{p.predicted.toFixed(1)}</b> <span className={cn("font-mono", p.abs_err! <= 1 ? "text-emerald-700" : "text-maple")}>(±{p.abs_err!.toFixed(1)})</span>
                        </>
                      ) : (
                        t({ en: "no prediction in the 2 weeks before", fr: "pas de prédiction dans les 2 semaines avant" })
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
            <div className="mt-4 grid gap-4 border-t border-navy/[0.06] pt-4 md:grid-cols-[1fr_1fr_auto] md:items-start">
              <Toggle on={c.wall_opt_in} onChange={(v) => patch(c.id, { wall_opt_in: v })} label={t({ en: "Show on the Results Wall", fr: "Afficher sur le mur des résultats" })} hint={c.verification === "document_checked" ? t({ en: "Anonymised: levels, weeks, first language.", fr: "Anonymisé : niveaux, semaines, langue maternelle." }) : t({ en: "Appears once verified.", fr: "Apparaît une fois vérifié." })} testId={`wall-${c.id}`} />
              <Toggle on={c.consent_research} onChange={(v) => patch(c.id, { consent_research: v })} label={t({ en: "Help improve accuracy", fr: "Aider à améliorer la précision" })} hint={t({ en: "Anonymised research use.", fr: "Usage de recherche anonymisé." })} />
              <div className="rounded-2xl bg-light/70 px-3.5 py-2.5 text-[12.5px]" data-testid="reward-status">
                <div className="flex items-center gap-1.5 font-semibold text-navy">
                  <Gift size={13} /> {t({ en: "Thank-you", fr: "Remerciement" })}
                </div>
                <div className="text-slate-ink">
                  {c.reward_status === "applied" ? c.reward_note : c.reward_status === "pending" ? (c.file_path ? t({ en: "Applied after verification", fr: "Appliqué après vérification" }) : t({ en: "Needs a document", fr: "Demande un document" })) : "—"}
                </div>
              </div>
            </div>
            {c.verification === "rejected" && c.reject_reason && <p className="mt-3 rounded-xl bg-maple/[0.06] px-3.5 py-2.5 text-[13px] text-maple">{c.reject_reason}</p>}
          </motion.section>
        );
      })}
      <Link href="/app/theme-radar" className="flex items-center justify-between rounded-[22px] bg-gradient-to-r from-teal/10 to-aqua/10 px-5 py-4 text-[14px] text-navy ring-1 ring-teal/20 transition hover:ring-teal/40" data-testid="theme-radar-link">
        <span>
          <b>Theme Radar</b> · {t({ en: "Just took the exam? Share the topic area (never the questions) to help others prepare.", fr: "Vous venez de passer l’examen ? Partagez le domaine (jamais les questions) pour aider les autres." })}
        </span>
        <ArrowRight size={16} />
      </Link>
      {certs && certs.length > 0 && (
        <Link href="/app/reviews" className="flex items-center justify-between rounded-[22px] border border-navy/[0.06] bg-white px-5 py-4 text-[14px] text-navy transition hover:border-navy/20">
          <span>{t({ en: "Want a certified examiner’s view of a mock before the real thing?", fr: "Envie de l’avis d’un examinateur certifié sur un examen blanc ?" })}</span>
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}
