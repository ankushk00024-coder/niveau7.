"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Printer } from "lucide-react";
import { data } from "@/lib/data";
import { useI18n } from "@/lib/i18n";
import { formatDate, formatMonth } from "@/lib/goals";
import { activityStatus, onBrand, SKILLS, weakestSkill, type ClientSnapshot } from "@/lib/b2b/cohort";
import { SKILL_NAME } from "@/components/trust/bits";
import { useOrg } from "@/components/b2b/B2BShell";

/** Client progress report — white-labelled, A4, “Save as PDF” through the browser’s print dialog. */
export default function ClientReportPage() {
  const { id } = useParams<{ id: string }>();
  const { t, locale } = useI18n();
  const { org } = useOrg();
  const [c, setC] = useState<ClientSnapshot | null | undefined>(undefined);
  useEffect(() => {
    data.getClient(decodeURIComponent(id)).then(setC);
  }, [id]);
  if (c === undefined) return <div className="h-64 animate-pulse rounded-[24px] bg-white" />;
  if (!c) return <p className="text-slate-ink">{t({ en: "Client not found.", fr: "Client introuvable." })}</p>;

  const fg = onBrand(org.brand_color);
  const w = weakestSkill(c.levels);
  const act = activityStatus(c.last_active);
  const pos = (v: number) => `${((Math.min(12, Math.max(3, v)) - 3) / 9) * 100}%`;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/b2b/clients/${encodeURIComponent(c.id)}`} className="inline-flex items-center gap-1.5 text-[13.5px] text-slate-ink hover:text-navy">
          <ArrowLeft size={15} /> {c.name}
        </Link>
        <button onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-navy px-5 text-[14px] font-semibold text-white" data-testid="print-report">
          <Printer size={16} /> {t({ en: "Save as PDF / print", fr: "Enregistrer en PDF / imprimer" })}
        </button>
      </div>
      <article className="mx-auto max-w-[800px] overflow-hidden rounded-[18px] bg-white shadow-[0_30px_80px_-40px_rgba(20,33,61,0.35)] print:max-w-none print:rounded-none print:shadow-none" data-testid="report">
        <header className="flex items-center justify-between gap-4 px-8 py-6" style={{ background: org.brand_color, color: fg, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
          <div className="flex items-center gap-3">
            {org.logo_data_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_data_url} alt="" className="h-12 w-12 rounded-xl bg-white object-contain p-1" />
            )}
            <div>
              <div className="text-[18px] font-semibold">{org.name}</div>
              <div className="text-[12px] opacity-75">{t({ en: "French progress report", fr: "Rapport de progrès en français" })}</div>
            </div>
          </div>
          <div className="text-right text-[12px] opacity-80">{formatDate(new Date().toISOString(), locale)}</div>
        </header>
        <div className="space-y-6 px-8 py-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-navy/10 pb-5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-ink">{t({ en: "Client", fr: "Client" })}</div>
              <div className="text-[1.6rem] font-semibold text-navy">{c.name}</div>
            </div>
            <div className="text-right text-[13px] text-slate-ink">
              {c.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"} · {t({ en: "target", fr: "cible" })} NCLC {c.target}
              <br />
              {c.exam_date ? `${t({ en: "Exam", fr: "Examen" })}: ${formatMonth(c.exam_date, locale)}` : t({ en: "Exam date not set", fr: "Date d’examen non fixée" })}
            </div>
          </div>
          <section>
            <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-navy">{t({ en: "Estimated level by skill", fr: "Niveau estimé par compétence" })}</h2>
            {!c.levels ? (
              <p className="text-[13px] text-slate-ink">{t({ en: "Not shared by the client.", fr: "Non partagé par le client." })}</p>
            ) : (
              <table className="w-full text-[13px]">
                <tbody>
                  {SKILLS.map((s) => {
                    const lv = c.levels![s];
                    return (
                      <tr key={s} className="border-t border-navy/[0.06]">
                        <td className="w-40 py-2.5 font-medium text-navy">{t(SKILL_NAME[s])}</td>
                        <td className="py-2.5">
                          <div className="relative h-3 rounded-full bg-[#eef1f6]" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
                            {lv && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: pos(lv.mean), background: lv.mean >= c.target ? "#34d399" : org.brand_color, printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }} />}
                            <span className="absolute -top-1 h-5 w-0.5 bg-navy/50" style={{ left: pos(c.target) }} />
                          </div>
                        </td>
                        <td className="w-28 py-2.5 text-right font-mono text-navy">{lv ? `${lv.mean.toFixed(1)} ± ${(1.28 * lv.sd).toFixed(1)}` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-[#f5f7fb] p-4" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "Readiness", fr: "Préparation" })}</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-navy">{c.readiness != null ? `${Math.round(c.readiness * 100)}%` : "—"}</div>
              <div className="text-[11.5px] text-slate-ink">{t({ en: "chance of target in every skill", fr: "chance d’atteindre la cible partout" })}</div>
            </div>
            <div className="rounded-xl bg-[#f5f7fb] p-4" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "Weakest link", fr: "Maillon faible" })}</div>
              <div className="mt-1 text-xl font-semibold text-navy">{w ? t(SKILL_NAME[w]) : "—"}</div>
            </div>
            <div className="rounded-xl bg-[#f5f7fb] p-4" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-ink">{t({ en: "Practice (7 days)", fr: "Pratique (7 jours)" })}</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-navy">{c.minutes_7d != null ? `${c.minutes_7d} min` : "—"}</div>
              <div className="text-[11.5px] capitalize text-slate-ink">{act === "hidden" ? t({ en: "not shared", fr: "non partagé" }) : act}</div>
            </div>
          </section>
          <section className="rounded-xl border border-navy/10 p-4 text-[12px] leading-relaxed text-slate-ink">
            {t({
              en: "Levels are Niveau 7 practice estimates (80% interval shown), not official TEF/TCF results. Readiness assumes skills are independent. This report contains only what the client chose to share.",
              fr: "Les niveaux sont des estimations d’entraînement Niveau 7 (intervalle de 80 %), pas des résultats officiels TEF/TCF. La préparation suppose des compétences indépendantes. Ce rapport ne contient que ce que le client a choisi de partager.",
            })}
          </section>
        </div>
        <footer className="flex items-center justify-between border-t border-navy/[0.06] px-8 py-4 text-[11px] text-slate-ink">
          <span>{org.name}</span>
          <span>{t({ en: "Prepared with Niveau 7", fr: "Préparé avec Niveau 7" })}</span>
        </footer>
      </article>
    </div>
  );
}
