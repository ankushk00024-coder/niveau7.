"use client";

import { Fragment } from "react";
import { Check, Minus } from "lucide-react";
import { useI18n, type Bi } from "@/lib/i18n";
import { formatPrice, PLANS } from "@/lib/billing/catalog";
import { cn } from "@/lib/cn";

type Cell = true | false | Bi;
const ONCE: Bi = { en: "5 min a day", fr: "5 min par jour" };
const ROWS: { label: Bi; free: Cell; premium: Cell; pro: Cell; group?: Bi }[] = [
  { group: { en: "Learn and practise", fr: "Apprendre et pratiquer" }, label: { en: "Writing practice with feedback", fr: "Écrit avec corrections" }, free: true, premium: true, pro: true },
  { label: { en: "Listening practice, Canadian accents", fr: "Écoute, accents canadiens" }, free: true, premium: true, pro: true },
  { label: { en: "Vocabulary with pictures", fr: "Vocabulaire en images" }, free: true, premium: true, pro: true },
  { label: { en: "French from zero (beginner course)", fr: "Français depuis zéro (cours débutant)" }, free: { en: "First 4 lessons", fr: "4 premières leçons" }, premium: true, pro: true },
  { label: { en: "Speaking with an AI examiner", fr: "Oral avec un examinateur IA" }, free: ONCE, premium: true, pro: true },
  { label: { en: "Reading practice", fr: "Lecture" }, free: ONCE, premium: true, pro: true },
  { label: { en: "Pronunciation, sound by sound", fr: "Prononciation, son par son" }, free: ONCE, premium: true, pro: true },
  { label: { en: "Level test and daily plan", fr: "Test de niveau et plan quotidien" }, free: ONCE, premium: true, pro: true },
  { label: { en: "Repeat mistakes, opinion practice, story, duels", fr: "Erreurs fréquentes, opinion, histoire, duels" }, free: ONCE, premium: true, pro: true },
  { label: { en: "English translations of questions", fr: "Traductions des questions en anglais" }, free: { en: "5 in total", fr: "5 au total" }, premium: { en: "Unlimited", fr: "Illimitées" }, pro: { en: "Unlimited", fr: "Illimitées" } },
  { label: { en: "Study with friends (create a squad)", fr: "Étudier avec des amis (créer une escouade)" }, free: { en: "Join only", fr: "Rejoindre" }, premium: true, pro: true },
  { group: { en: "Exam ready", fr: "Prêt pour l’examen" }, label: { en: "Full mock tests (TEF / TCF), built for your level", fr: "Examens blancs complets (TEF / TCF), à votre niveau" }, free: false, premium: false, pro: true },
  { label: { en: "PDF question packs to download", fr: "Recueils de questions PDF à télécharger" }, free: false, premium: false, pro: true },
  { label: { en: "Early access to new features", fr: "Accès en avant-première aux nouveautés" }, free: false, premium: false, pro: true },
];

/** Feature-by-feature comparison of Free, Premium and Pro. */
export function PlanCompare() {
  const { t, locale } = useI18n();
  const cell = (c: Cell) =>
    c === true ? (
      <Check size={19} className="mx-auto text-[#2b7a0b]" aria-label={t({ en: "Included", fr: "Inclus" })} />
    ) : c === false ? (
      <Minus size={18} className="mx-auto text-[#9aa6bb]" aria-label={t({ en: "Not included", fr: "Non inclus" })} />
    ) : (
      <span className="text-[13px] font-semibold text-navy">{t(c)}</span>
    );
  const head = (name: string, price: string | null, hl = false) => (
    <th scope="col" className={cn("w-[19%] px-2 py-4 text-center align-bottom", hl && "bg-maple/[0.05]")}>
      <span className="block text-[15px] font-bold text-navy">{name}</span>
      <span className="block text-[12.5px] font-medium text-slate-ink">{price}</span>
    </th>
  );
  return (
    <div className="overflow-x-auto rounded-[24px] border border-navy/[0.08] bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy" data-testid="plan-compare" tabIndex={0} role="region" aria-label={t({ en: "Compare plans", fr: "Comparer les offres" })}>
      <table className="w-full min-w-[560px] text-left text-[14px]">
        <caption className="sr-only">{t({ en: "What each plan includes", fr: "Ce que comprend chaque forfait" })}</caption>
        <thead className="border-b border-navy/[0.08]">
          <tr>
            <th scope="col" className="px-5 py-4 text-[13px] font-semibold text-slate-ink">
              {t({ en: "Feature", fr: "Fonction" })}
            </th>
            {head(t({ en: "Free", fr: "Gratuit" }), formatPrice(0, "cad", locale))}
            {head("Premium", `${formatPrice(PLANS.premium_monthly.amount, "cad", locale)} / ${t({ en: "mo", fr: "mois" })}`)}
            {head("Pro", `${formatPrice(PLANS.pro_monthly.amount, "cad", locale)} / ${t({ en: "mo", fr: "mois" })}`, true)}
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <Fragment key={r.label.en}>
              {r.group && (
                <tr className="bg-light/70">
                  <th scope="rowgroup" colSpan={4} className="px-5 py-2 text-[12.5px] font-bold text-navy">
                    {t(r.group)}
                  </th>
                </tr>
              )}
              <tr className="border-t border-navy/[0.05]">
                <th scope="row" className="px-5 py-3 font-medium text-navy">
                  {t(r.label)}
                </th>
                <td className="px-2 py-3 text-center">{cell(r.free)}</td>
                <td className="px-2 py-3 text-center">{cell(r.premium)}</td>
                <td className="bg-maple/[0.05] px-2 py-3 text-center">{cell(r.pro)}</td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
