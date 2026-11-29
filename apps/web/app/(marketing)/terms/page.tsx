"use client";

import { ScrollText } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";

const S: LegalSection[] = [
  {
    h: { en: "The service", fr: "Le service" },
    p: [{ en: "Parlé 7 is a practice and coaching app for TEF Canada and TCF Canada. Our scores are practice estimates, not official results, and we are not affiliated with France Éducation international, CCI Paris Île-de-France or IRCC.", fr: "Parlé 7 est une appli d’entraînement pour le TEF Canada et le TCF Canada. Nos scores sont des estimations d’entraînement, pas des résultats officiels, et nous ne sommes affiliés ni à France Éducation international, ni à la CCI Paris Île-de-France, ni à IRCC." }],
  },
  {
    h: { en: "Not immigration advice", fr: "Pas un conseil en immigration" },
    p: [{ en: "CRS, draw and booking tools are informational. For advice on your immigration case, speak with a licensed consultant (RCIC) or a lawyer.", fr: "Les outils SCG, tirages et réservation sont informatifs. Pour un conseil sur votre dossier, consultez un consultant réglementé (CRCIC) ou un avocat." }],
  },
  {
    h: { en: "Your account", fr: "Votre compte" },
    p: [{ en: "You must be 18 or over. Keep your sign-in secure. One account per person; consultant seats are personal and can’t be shared.", fr: "Vous devez avoir 18 ans ou plus. Protégez votre connexion. Un compte par personne ; les places consultant sont personnelles." }],
  },
  {
    h: { en: "Premium, renewals and refunds", fr: "Premium, renouvellements et remboursements" },
    p: [
      {
        en: "Writing practice, listening practice and the score tools are free. Every other feature is part of Premium, which costs $29 CAD a month. No sales tax is added today; if that changes, we will tell you at least 30 days before. You can try each Premium feature once for free.",
        fr: "L’écrit, l’écoute et les outils de score sont gratuits. Toutes les autres fonctions font partie de Premium, à 29 $ CA par mois. Aucune taxe de vente n’est ajoutée aujourd’hui ; si cela change, nous vous préviendrons au moins 30 jours avant. Vous pouvez essayer chaque fonction Premium une fois gratuitement.",
      },
      {
        en: "Premium is a subscription that renews automatically each month and is charged to the card or Apple Pay you chose at checkout, until you cancel. You can cancel at any time from Plan and billing; you keep Premium until the end of the month you already paid for, and you won’t be charged again.",
        fr: "Premium est un abonnement renouvelé automatiquement chaque mois et prélevé sur la carte ou Apple Pay choisi au paiement, jusqu’à l’annulation. Vous pouvez annuler à tout moment depuis Forfait et facturation ; vous gardez Premium jusqu’à la fin du mois déjà payé, sans nouveau prélèvement.",
      },
      {
        en: "If a renewal payment fails, our payment processor retries it automatically for up to about two weeks and you keep access for 7 days while you update your card. After that, Premium pauses until a payment succeeds.",
        fr: "Si un paiement de renouvellement échoue, notre processeur de paiement le retente automatiquement pendant environ deux semaines et vous gardez l’accès 7 jours, le temps de mettre votre carte à jour. Ensuite, Premium est suspendu jusqu’à ce qu’un paiement réussisse.",
      },
      {
        en: "If you were charged by mistake, contact us and we will refund you. A full refund ends the Premium period it paid for; a partial refund does not. Nothing here limits refund rights you have under Quebec or Canadian consumer law.",
        fr: "Si vous avez été débité par erreur, contactez-nous et nous vous rembourserons. Un remboursement complet met fin à la période Premium payée ; un remboursement partiel non. Rien ici ne limite vos droits au remboursement en vertu des lois québécoises ou canadiennes sur la consommation.",
      },
      {
        en: "Payments are processed by Stripe. We never see or store your full card number. Prices may change; we will tell you at least 30 days before a change applies to your subscription.",
        fr: "Les paiements sont traités par Stripe. Nous ne voyons ni ne conservons jamais votre numéro de carte complet. Les prix peuvent changer ; nous vous préviendrons au moins 30 jours avant qu’un changement s’applique à votre abonnement.",
      },
    ],
  },
  {
    h: { en: "Fair use and exam integrity", fr: "Usage loyal et intégrité de l’examen" },
    p: [{ en: "Don’t share real exam questions anywhere in Parlé 7 (chat, duels, Exam topics) — we remove them. Be kind in squads and duels; we moderate abuse and spam.", fr: "Ne partagez jamais de vraies questions d’examen dans Parlé 7 (discussion, duels, Sujets d’examen) — nous les retirons. Soyez bienveillant dans les escouades et les duels ; nous modérons les abus." }],
  },
  {
    h: { en: "Your content", fr: "Votre contenu" },
    p: [{ en: "You own what you write and say. You let us process it to provide the service and, only if you opt in, to improve scoring.", fr: "Vous restez propriétaire de ce que vous écrivez et dites. Vous nous autorisez à le traiter pour fournir le service et, seulement si vous y consentez, pour améliorer la notation." }],
  },
  {
    h: { en: "Liability", fr: "Responsabilité" },
    p: [{ en: "We work hard on accuracy and publish how accurate we are, but we can’t guarantee an exam result. Nothing here limits rights you have under Quebec or Canadian consumer law.", fr: "Nous travaillons fort sur la précision et la publions, mais ne pouvons garantir un résultat d’examen. Rien ici ne limite vos droits en vertu des lois québécoises ou canadiennes sur la consommation." }],
  },
];

export default function TermsPage() {
  return <LegalPage icon={<ScrollText size={24} />} kicker={{ en: "Terms of use", fr: "Conditions d’utilisation" }} title={{ en: "Plain-language terms.", fr: "Des conditions en langage clair." }} updated="2026-11-29" sections={S} />;
}
