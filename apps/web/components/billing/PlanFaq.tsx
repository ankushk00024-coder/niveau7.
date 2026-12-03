"use client";

import { useI18n, type Bi } from "@/lib/i18n";

const FAQ: { q: Bi; a: Bi }[] = [
  {
    q: { en: "What can I do for free?", fr: "Que puis-je faire gratuitement ?" },
    a: {
      en: "Writing and listening practice, vocabulary, French from zero and the score tools are free for good. Every other feature works once a day for an hour: open it and practise. After that, come back tomorrow or choose a plan.",
      fr: "L’écrit, l’écoute, le vocabulaire, le français depuis zéro et les outils de score sont gratuits pour toujours. Les autres fonctions marchent une fois par jour pendant une heure. Ensuite, revenez demain ou choisissez un forfait.",
    },
  },
  {
    q: { en: "What’s the difference between Premium and Pro?", fr: "Quelle différence entre Premium et Pro ?" },
    a: {
      en: "Premium opens every practice feature without limits. Pro adds full mock tests (the whole TEF or TCF Canada, timed like the real exam and built by AI for your level), PDF question packs on the themes that come up most, and early access to new features.",
      fr: "Premium ouvre toutes les fonctions de pratique sans limite. Pro ajoute les examens blancs complets (tout le TEF ou le TCF Canada, chronométré comme le vrai et créé par l’IA pour votre niveau), les recueils de questions PDF sur les thèmes fréquents et l’accès en avant-première aux nouveautés.",
    },
  },
  {
    q: { en: "Can I switch plans?", fr: "Puis-je changer de forfait ?" },
    a: {
      en: "Yes, any time from Plans. Moving up to Pro charges only the difference for the rest of your month. Moving down to Premium credits the unused part to your next invoice.",
      fr: "Oui, à tout moment depuis Forfaits. Passer à Pro ne facture que la différence pour le reste du mois. Revenir à Premium crédite la partie non utilisée sur votre prochaine facture.",
    },
  },
  {
    q: { en: "How do I cancel?", fr: "Comment annuler ?" },
    a: {
      en: "From Billing, in two taps, on Stripe’s secure page. You keep your plan until the end of the month you paid for.",
      fr: "Depuis Facturation, en deux gestes, sur la page sécurisée de Stripe. Vous gardez votre forfait jusqu’à la fin du mois payé.",
    },
  },
  {
    q: { en: "How do I pay?", fr: "Comment payer ?" },
    a: {
      en: "By card, Apple Pay or Google Pay through Stripe. Prices are in Canadian dollars and renew monthly.",
      fr: "Par carte, Apple Pay ou Google Pay via Stripe. Prix en dollars canadiens, renouvelés chaque mois.",
    },
  },
];

export function PlanFaq() {
  const { t } = useI18n();
  return (
    <section aria-labelledby="faq-title">
      <h2 id="faq-title" className="text-[1.4rem] font-bold text-navy">
        {t({ en: "Questions", fr: "Questions" })}
      </h2>
      <div className="mt-4 divide-y divide-navy/[0.07] rounded-[24px] border border-navy/[0.08] bg-white">
        {FAQ.map((f) => (
          <details key={f.q.en} className="group px-5 py-4 [&_summary::-webkit-details-marker]:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15.5px] font-bold text-navy">
              {t(f.q)}
              <span className="text-[20px] leading-none text-slate-ink transition-transform group-open:rotate-45" aria-hidden>
                +
              </span>
            </summary>
            <p className="mt-2 text-[15px] leading-relaxed text-slate-ink">{t(f.a)}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
