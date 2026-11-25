"use client";

import Link from "next/link";
import { Bot } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";
import { useI18n } from "@/lib/i18n";

const S: LegalSection[] = [
  {
    h: { en: "Where we use AI", fr: "Où nous utilisons l’IA" },
    p: [
      { en: "Scoring and feedback on writing and speaking (three graders, a judge, then a calibrator), the AI examiner in Examiner Twin, Coach explanations, generated practice content, and motivation messages.", fr: "Notation et retours à l’écrit et à l’oral (trois correcteurs, un juge, puis un calibrateur), l’examinateur IA d’Examiner Twin, les explications du Coach, le contenu d’entraînement généré et les messages de motivation." },
      { en: "During the public preview, scoring runs on deterministic rules labelled “Preview scoring”; AI models replace them once our accuracy gates are met.", fr: "Pendant l’aperçu public, la notation utilise des règles déterministes indiquées « Notation d’aperçu » ; les modèles d’IA les remplaceront une fois nos seuils de précision atteints." },
    ],
  },
  {
    h: { en: "How we keep it honest", fr: "Comment nous restons honnêtes" },
    p: [
      { en: "Every score comes with an uncertainty range. Until each skill has 150 examiner-marked samples, scores carry a “Beta estimate” label.", fr: "Chaque score a un intervalle d’incertitude. Tant que chaque compétence n’a pas 150 échantillons notés par des examinateurs, les scores portent la mention « Estimation bêta »." },
      { en: "We compare our scores with certified examiners and learners’ real results, check every first-language group for bias, and publish the numbers.", fr: "Nous comparons nos scores à des examinateurs certifiés et aux vrais résultats, vérifions les biais par langue maternelle et publions les chiffres." },
    ],
  },
  {
    h: { en: "Humans in the loop", fr: "Des humains dans la boucle" },
    p: [{ en: "Generated content is reviewed by people before it goes live. You can book a certified examiner to mark a mock next to the AI. First-language explanations are labelled as drafts until a native speaker approves them.", fr: "Le contenu généré est relu par des personnes avant publication. Vous pouvez réserver un examinateur certifié pour corriger un examen blanc à côté de l’IA. Les explications en langue maternelle sont indiquées comme brouillons jusqu’à validation." }],
  },
  {
    h: { en: "What AI providers receive", fr: "Ce que reçoivent les fournisseurs d’IA" },
    p: [{ en: "Only the text or audio needed for the task, with no name or email. Providers may not train on your data under our agreements.", fr: "Uniquement le texte ou l’audio nécessaire, sans nom ni courriel. Nos ententes interdisent aux fournisseurs d’entraîner leurs modèles sur vos données." }],
  },
  {
    h: { en: "Decisions that matter", fr: "Décisions importantes" },
    p: [{ en: "No automated decision in Niveau 7 affects your legal rights. Readiness and booking advice are suggestions; you decide when to book your exam.", fr: "Aucune décision automatisée de Niveau 7 n’affecte vos droits. La préparation et les conseils de réservation sont des suggestions ; vous décidez quand réserver." }],
  },
];

export default function AiDisclosurePage() {
  const { t } = useI18n();
  return (
    <LegalPage
      icon={<Bot size={24} />}
      kicker={{ en: "AI disclosure", fr: "Divulgation IA" }}
      title={{ en: "How we use AI — plainly.", fr: "Notre usage de l’IA — clairement." }}
      updated="2026-11-25"
      sections={S}
      aside={
        <Link href="/accuracy" className="block rounded-[22px] bg-ink-900 p-5 text-white">
          <div className="font-semibold">{t({ en: "Accuracy report", fr: "Rapport de précision" })}</div>
          <p className="mt-1 text-[13px] text-white/65">{t({ en: "See how close our scores are to certified examiners.", fr: "Voyez l’écart entre nos scores et ceux d’examinateurs certifiés." })}</p>
        </Link>
      }
    />
  );
}
