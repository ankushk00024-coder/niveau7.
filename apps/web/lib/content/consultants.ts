/** Consultant landing page questions: visible on /consultants and published as FAQPage JSON-LD. */
import type { Bi } from "@/lib/i18n";
import { SOURCES } from "./sources";

export const CONSULTANTS_UPDATED = "2026-12-04";

type Source = (typeof SOURCES)[keyof typeof SOURCES];

export const CONSULTANT_FAQ: { q: Bi; a: Bi; source?: Source }[] = [
  {
    q: { en: "What do my clients see?", fr: "Que voient mes clients ?" },
    a: {
      en: "Their own Parlé 7 account: an AI examiner for speaking, writing feedback, listening and reading practice at their level, and a plan that starts with the skill holding their score back.",
      fr: "Leur propre compte Parlé 7 : un examinateur IA pour l’oral, une correction de l’écrit, de l’écoute et de la lecture à leur niveau, et un plan qui commence par la compétence qui freine leur score.",
    },
  },
  {
    q: { en: "What can I see about a client?", fr: "Que puis-je voir d’un client ?" },
    a: {
      en: "Only what the client agrees to share: levels, readiness and activity by default, writing samples if they opt in. Recordings, messages, payments and first language are never shared.",
      fr: "Seulement ce que le client accepte de partager : niveaux, préparation et activité par défaut, textes écrits s’il l’accepte. Enregistrements, messages, paiements et langue maternelle ne sont jamais partagés.",
    },
  },
  {
    q: { en: "Is Parlé 7 affiliated with IRCC or the test makers?", fr: "Parlé 7 est-il affilié à IRCC ou aux organismes des tests ?" },
    a: {
      en: "No. Parlé 7 is independent and is not affiliated with IRCC, CCI Paris Île-de-France (TEF Canada) or France Éducation international (TCF Canada). It prepares clients for the tests IRCC accepts.",
      fr: "Non. Parlé 7 est indépendant et n’est affilié ni à IRCC, ni à la CCI Paris Île-de-France (TEF Canada), ni à France Éducation international (TCF Canada). Il prépare aux tests acceptés par IRCC.",
    },
    source: SOURCES.tests,
  },
  {
    q: { en: "How do we start?", fr: "Comment commencer ?" },
    a: {
      en: "Write to hello@parle7.com with your firm’s name and how many clients you prepare each year. We set up your console, then you invite clients with a link.",
      fr: "Écrivez à hello@parle7.com avec le nom de votre cabinet et le nombre de clients que vous préparez par an. Nous créons votre console, puis vous invitez vos clients par un lien.",
    },
  },
];
