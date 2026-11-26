"use client";

import { ScrollText } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";

const S: LegalSection[] = [
  {
    h: { en: "The service", fr: "Le service" },
    p: [{ en: "Niveau 7 is a practice and coaching app for TEF Canada and TCF Canada. Our scores are practice estimates, not official results, and we are not affiliated with France Éducation international, CCI Paris Île-de-France or IRCC.", fr: "Niveau 7 est une appli d’entraînement pour le TEF Canada et le TCF Canada. Nos scores sont des estimations d’entraînement, pas des résultats officiels, et nous ne sommes affiliés ni à France Éducation international, ni à la CCI Paris Île-de-France, ni à IRCC." }],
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
    h: { en: "Plans, renewals and refunds", fr: "Forfaits, renouvellements et remboursements" },
    p: [
      { en: "Sprint renews monthly until you cancel; the Exam Pack is a single payment for 12 weeks. Cancelling keeps access until the end of the paid period. Purchases in the App Store or Google Play follow their refund rules.", fr: "Sprint se renouvelle chaque mois jusqu’à l’annulation ; le Forfait Examen est un paiement unique de 12 semaines. Annuler conserve l’accès jusqu’à la fin de la période payée. Les achats App Store ou Google Play suivent leurs règles de remboursement." },
      { en: "Pass guarantee (Exam Pack): if you complete at least 80% of your plan’s missions, finish at least two Practice exams, and then upload a verified official result below your target, we add 12 free weeks. One claim per Exam Pack.", fr: "Garantie de réussite (Forfait Examen) : si vous terminez au moins 80 % des missions, au moins deux examens blancs, puis téléversez un résultat officiel vérifié sous votre cible, nous ajoutons 12 semaines gratuites. Une demande par Forfait Examen." },
    ],
  },
  {
    h: { en: "Fair use and exam integrity", fr: "Usage loyal et intégrité de l’examen" },
    p: [{ en: "Don’t share real exam questions anywhere in Niveau 7 (chat, duels, Exam topics) — we remove them. Be kind in squads and duels; we moderate abuse and spam.", fr: "Ne partagez jamais de vraies questions d’examen dans Niveau 7 (discussion, duels, Sujets d’examen) — nous les retirons. Soyez bienveillant dans les escouades et les duels ; nous modérons les abus." }],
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
  return <LegalPage icon={<ScrollText size={24} />} kicker={{ en: "Terms of use", fr: "Conditions d’utilisation" }} title={{ en: "Plain-language terms.", fr: "Des conditions en langage clair." }} updated="2026-11-25" sections={S} />;
}
