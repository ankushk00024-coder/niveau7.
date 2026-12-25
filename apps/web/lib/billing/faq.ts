/** Pricing questions: shown on /pricing (PlanFaq) and published as FAQPage JSON-LD, so both always say the same thing. */
import type { Bi } from "@/lib/i18n";

export const PRICING_FAQ: { q: Bi; a: Bi }[] = [
  {
    q: { en: "What can I do for free?", fr: "Que puis-je faire gratuitement ?" },
    a: {
      en: "Writing and listening practice, vocabulary, the first 4 lessons of French from zero and the score tools are free for good. Every other feature can be tried for 5 minutes a day: open it and practise. After that, come back tomorrow or choose a plan.",
      fr: "L’écrit, l’écoute, le vocabulaire, les 4 premières leçons du français depuis zéro et les outils de score sont gratuits pour toujours. Les autres fonctions s’essaient 5 minutes par jour. Ensuite, revenez demain ou choisissez un forfait.",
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
