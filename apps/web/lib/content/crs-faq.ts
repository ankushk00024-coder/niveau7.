/** CRS questions shown under the calculator (visible text) and published as FAQPage JSON-LD; rules match lib/core/crs.ts. */
import type { Bi } from "@/lib/i18n";
import { SOURCES } from "./sources";

export const CRS_FAQ_UPDATED = "2026-12-04";

export const CRS_FAQ: { q: Bi; a: Bi; source: (typeof SOURCES)[keyof typeof SOURCES] }[] = [
  {
    q: { en: "How many CRS points is NCLC 7 in French worth?", fr: "Combien de points CRS vaut le NCLC 7 en français ?" },
    a: {
      en: "NCLC 7 or higher in all four French skills adds 50 points when your English is CLB 5 or higher in all four skills, or 25 points when it is lower or you have no English test. French as a second language also earns up to 24 points (22 with a spouse).",
      fr: "Le NCLC 7 ou plus dans les quatre compétences en français ajoute 50 points si votre anglais est au CLB 5 ou plus partout, ou 25 points s’il est plus bas ou sans test d’anglais. Le français comme seconde langue rapporte aussi jusqu’à 24 points (22 avec conjoint).",
    },
    source: SOURCES.crs,
  },
  {
    q: { en: "Do I need NCLC 7 in every skill?", fr: "Faut-il le NCLC 7 dans chaque compétence ?" },
    a: {
      en: "Yes, for the additional French points: listening, reading, writing and speaking must all be NCLC 7 or higher. One skill at NCLC 6 removes those points, although each skill still earns second-language points from NCLC 5.",
      fr: "Oui, pour les points supplémentaires : compréhension orale, compréhension écrite, expression écrite et expression orale doivent toutes être au NCLC 7 ou plus. Une seule compétence au NCLC 6 les annule, même si chaque compétence rapporte des points de seconde langue dès le NCLC 5.",
    },
    source: SOURCES.crs,
  },
  {
    q: { en: "Which French tests does IRCC accept for Express Entry?", fr: "Quels tests de français IRCC accepte-t-il pour Entrée express ?" },
    a: {
      en: "IRCC accepts TEF Canada and TCF Canada. Results are valid for two years from the test date and are converted to NCLC levels for each of the four skills.",
      fr: "IRCC accepte le TEF Canada et le TCF Canada. Les résultats sont valides deux ans à partir de la date du test et sont convertis en niveaux NCLC pour chacune des quatre compétences.",
    },
    source: SOURCES.tests,
  },
  {
    q: { en: "Is this calculator immigration advice?", fr: "Ce calculateur est-il un conseil en immigration ?" },
    a: {
      en: "No. It estimates the French-related points from IRCC’s published criteria. For your full score use IRCC’s official tool, and for advice speak to a licensed consultant (RCIC) or a lawyer.",
      fr: "Non. Il estime les points liés au français d’après les critères publiés par IRCC. Pour votre score complet, utilisez l’outil officiel d’IRCC ; pour un conseil, parlez à un consultant réglementé (CRIC) ou à un avocat.",
    },
    source: SOURCES.crs,
  },
];
