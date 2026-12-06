"use client";

import Link from "next/link";
import { Bot } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";
import { useI18n } from "@/lib/i18n";

const S: LegalSection[] = [
  {
    h: { en: "Where we use AI", fr: "Où nous utilisons l’IA" },
    p: [
      { en: "Writing and speaking feedback, the AI examiner’s replies in speaking practice, first-language explanations, and (later) generated practice content and motivation messages.", fr: "Les retours à l’écrit et à l’oral, les répliques de l’examinateur IA, les explications dans votre langue et, plus tard, le contenu d’entraînement généré et les messages de motivation." },
      { en: "During the preview we use Google Gemini models. Your text or transcript is sent without your name or email. A rule-based checker gives a second opinion, and when the AI isn’t available you get rule-based “Preview scoring”, clearly labelled.", fr: "Pendant l’aperçu, nous utilisons les modèles Google Gemini. Votre texte ou transcription est envoyé sans votre nom ni votre courriel. Un vérificateur à base de règles donne un second avis ; si l’IA n’est pas disponible, vous recevez une « Notation d’aperçu » à base de règles, clairement indiquée." },
      { en: "Speaking feedback reads your transcript (when your browser can’t transcribe an answer, the AI writes it down from the recording). In the Pronunciation feature, your recording of the practice sentence is scored by sound (per syllable) by Lingolix in Germany; the audio is processed once and not stored by them. Recording always needs your voice consent.", fr: "Les retours à l’oral lisent votre transcription (si votre navigateur ne peut pas transcrire une réponse, l’IA la transcrit à partir de l’enregistrement). Dans l’exercice Prononciation, votre enregistrement de la phrase est noté par le son (syllabe par syllabe) par Lingolix en Allemagne ; l’audio est traité une fois et n’est pas conservé. L’enregistrement exige toujours votre consentement vocal." },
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
    p: [{ en: "No automated decision in Parlé 7 affects your legal rights. Readiness and booking advice are suggestions; you decide when to book your exam.", fr: "Aucune décision automatisée de Parlé 7 n’affecte vos droits. La préparation et les conseils de réservation sont des suggestions ; vous décidez quand réserver." }],
  },
];

export default function AiDisclosurePage() {
  const { t, lp } = useI18n();
  return (
    <LegalPage
      icon={<Bot size={24} />}
      kicker={{ en: "AI disclosure", fr: "Divulgation IA" }}
      title={{ en: "How we use AI — plainly.", fr: "Notre usage de l’IA — clairement." }}
      updated="2026-11-25"
      sections={S}
      aside={
        <Link href={lp("/accuracy")} className="block rounded-[22px] bg-ink-900 p-5 text-white">
          <div className="font-semibold">{t({ en: "Accuracy report", fr: "Rapport de précision" })}</div>
          <p className="mt-1 text-[13px] text-white/65">{t({ en: "See how close our scores are to certified examiners.", fr: "Voyez l’écart entre nos scores et ceux d’examinateurs certifiés." })}</p>
        </Link>
      }
    />
  );
}
