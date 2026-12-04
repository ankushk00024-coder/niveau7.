/**
 * Guides (audit E3): answer-first articles on what candidates search for. Each section is a question with a short direct answer
 * (≤ 60 words, published as FAQPage), a little context and an official source. Facts match lib/core/crs.ts and IRCC's pages.
 */
import type { Bi } from "@/lib/i18n";
import { SOURCES } from "./sources";

type Source = (typeof SOURCES)[keyof typeof SOURCES];
export type GuideSection = { id: string; q: Bi; answer: Bi; more?: Bi; source: Source };
export type Guide = {
  route: string;
  title: Bi;
  description: Bi;
  intro: Bi;
  published: string;
  about: string[];
  sections: GuideSection[];
};

export const GUIDES: Guide[] = [
  {
    route: "guide-nclc-7",
    title: { en: "What is NCLC 7? The French level for Canadian PR", fr: "Qu’est-ce que le NCLC 7 ? Le niveau de français pour la RP" },
    description: {
      en: "NCLC 7 explained: what the level means, why it matters for Express Entry and Canadian PR, and how TEF Canada and TCF Canada results map to it.",
      fr: "Le NCLC 7 expliqué : ce que veut dire ce niveau, pourquoi il compte pour Entrée express et la RP, et comment le TEF et le TCF Canada s’y rattachent.",
    },
    intro: {
      en: "NCLC 7 is the French level most Express Entry candidates aim for. Here is what it means, in plain words.",
      fr: "Le NCLC 7 est le niveau de français visé par la plupart des candidats à Entrée express. Voici ce qu’il veut dire, simplement.",
    },
    published: "2026-12-04",
    about: ["NCLC 7", "Express Entry", "TEF Canada", "TCF Canada"],
    sections: [
      {
        id: "meaning",
        q: { en: "What does NCLC 7 mean?", fr: "Que veut dire NCLC 7 ?" },
        answer: {
          en: "NCLC stands for Niveaux de compétence linguistique canadiens, Canada’s scale for French ability. It is the French counterpart of the CLB used for English. Level 7 describes a capable, independent user who can handle most everyday and work situations.",
          fr: "NCLC signifie Niveaux de compétence linguistique canadiens, l’échelle canadienne du français. C’est l’équivalent des CLB utilisés pour l’anglais. Le niveau 7 décrit une personne autonome, à l’aise dans la plupart des situations courantes et professionnelles.",
        },
        more: {
          en: "Each of the four skills gets its own level: listening, reading, writing and speaking. A candidate can be NCLC 8 in reading and NCLC 6 in speaking at the same time.",
          fr: "Chacune des quatre compétences a son propre niveau : compréhension orale, compréhension écrite, expression écrite et expression orale. On peut être au NCLC 8 en lecture et au NCLC 6 à l’oral en même temps.",
        },
        source: SOURCES.tests,
      },
      {
        id: "why",
        q: { en: "Why does NCLC 7 matter for Express Entry?", fr: "Pourquoi le NCLC 7 compte-t-il pour Entrée express ?" },
        answer: {
          en: "NCLC 7 or higher in all four skills unlocks additional CRS points for French: 50 with English at CLB 5 or higher, 25 otherwise. It is also the level IRCC asks for in French-language category draws.",
          fr: "Le NCLC 7 ou plus dans les quatre compétences ouvre des points CRS supplémentaires pour le français : 50 avec un anglais au CLB 5 ou plus, 25 sinon. C’est aussi le niveau demandé par IRCC pour les rondes de la catégorie francophone.",
        },
        source: SOURCES.crs,
      },
      {
        id: "tests",
        q: { en: "Which tests give you an NCLC level?", fr: "Quels tests donnent un niveau NCLC ?" },
        answer: {
          en: "For Express Entry, IRCC accepts TEF Canada and TCF Canada. Your score in each skill is converted to an NCLC level, and results are valid for two years from the test date.",
          fr: "Pour Entrée express, IRCC accepte le TEF Canada et le TCF Canada. Votre score dans chaque compétence est converti en niveau NCLC, et les résultats sont valides deux ans à partir de la date du test.",
        },
        source: SOURCES.tests,
      },
      {
        id: "time",
        q: { en: "How long does it take to reach NCLC 7?", fr: "Combien de temps faut-il pour atteindre le NCLC 7 ?" },
        answer: {
          en: "It depends on where you start. As a rough guide, learners need several hundred hours of study from zero to the B2 range that NCLC 7 sits in; someone already at B1 may need a few months of focused exam practice.",
          fr: "Tout dépend du point de départ. À titre indicatif, il faut plusieurs centaines d’heures d’étude pour passer de zéro au niveau B2 où se situe le NCLC 7 ; une personne déjà au B1 peut avoir besoin de quelques mois de pratique ciblée.",
        },
        more: {
          en: "Parlé 7’s free level check takes about two minutes and gives you a starting estimate; your plan then focuses on the skill furthest from 7.",
          fr: "Le test de niveau gratuit de Parlé 7 prend environ deux minutes et donne une première estimation ; votre plan cible ensuite la compétence la plus éloignée du 7.",
        },
        source: SOURCES.tests,
      },
    ],
  },
  {
    route: "guide-tef-tcf",
    title: { en: "TEF Canada vs TCF Canada: which French test to take", fr: "TEF Canada ou TCF Canada : quel test de français choisir" },
    description: {
      en: "TEF Canada and TCF Canada compared: who runs them, what they test, how results count for Express Entry and how to choose the one that suits you.",
      fr: "TEF Canada et TCF Canada comparés : qui les organise, ce qu’ils évaluent, comment les résultats comptent pour Entrée express et comment choisir.",
    },
    intro: {
      en: "Both tests are accepted by IRCC and both measure the same four skills. The right one is the one you can book soon and feel comfortable with.",
      fr: "Les deux tests sont acceptés par IRCC et mesurent les mêmes quatre compétences. Le bon choix est celui que vous pouvez réserver vite et avec lequel vous êtes à l’aise.",
    },
    published: "2026-12-04",
    about: ["TEF Canada", "TCF Canada", "Express Entry"],
    sections: [
      {
        id: "accepted",
        q: { en: "Does IRCC accept both TEF Canada and TCF Canada?", fr: "IRCC accepte-t-il le TEF Canada et le TCF Canada ?" },
        answer: {
          en: "Yes. For Express Entry, IRCC accepts both TEF Canada and TCF Canada as proof of French. Each result is converted to an NCLC level per skill, so neither test gives more CRS points for the same ability.",
          fr: "Oui. Pour Entrée express, IRCC accepte le TEF Canada et le TCF Canada comme preuve de français. Chaque résultat est converti en niveau NCLC par compétence : aucun des deux ne donne plus de points CRS pour un même niveau.",
        },
        source: SOURCES.tests,
      },
      {
        id: "who",
        q: { en: "Who runs each test?", fr: "Qui organise chaque test ?" },
        answer: {
          en: "TEF Canada is run by the CCI Paris Île-de-France (Le français des affaires). TCF Canada is run by France Éducation international. Both are taken at approved centres in Canada and abroad.",
          fr: "Le TEF Canada est organisé par la CCI Paris Île-de-France (Le français des affaires). Le TCF Canada est organisé par France Éducation international. Les deux se passent dans des centres agréés au Canada et à l’étranger.",
        },
        source: SOURCES.tef,
      },
      {
        id: "skills",
        q: { en: "What do the two tests measure?", fr: "Que mesurent les deux tests ?" },
        answer: {
          en: "Both measure listening, reading, writing and speaking. Listening and reading are multiple-choice; writing and speaking are tasks marked by trained examiners. Formats, timings and task types differ, so practise with the format you will sit.",
          fr: "Les deux mesurent la compréhension orale, la compréhension écrite, l’expression écrite et l’expression orale. L’écoute et la lecture sont à choix multiples ; l’écrit et l’oral sont des tâches notées par des examinateurs formés. Formats, durées et tâches diffèrent : entraînez-vous sur le format que vous passerez.",
        },
        source: SOURCES.tcf,
      },
      {
        id: "choose",
        q: { en: "How do I choose between them?", fr: "Comment choisir entre les deux ?" },
        answer: {
          en: "Pick the test with the earliest date at a centre near you, then check the retake rules and fees on the organiser’s site. If both are available, take a practice test in each format and choose the one where you feel more at ease.",
          fr: "Choisissez le test avec la date la plus proche dans un centre près de chez vous, puis vérifiez les règles de reprise et les frais sur le site de l’organisme. Si les deux sont possibles, faites un essai dans chaque format et gardez celui où vous êtes le plus à l’aise.",
        },
        source: SOURCES.tcf,
      },
    ],
  },
  {
    route: "guide-crs-french",
    title: { en: "CRS points for French: how much NCLC 7 adds", fr: "Points CRS pour le français : ce que rapporte le NCLC 7" },
    description: {
      en: "How French raises your Express Entry CRS score: second-language points, the 25 or 50 additional points at NCLC 7, and French-language category draws.",
      fr: "Comment le français augmente votre score CRS : points de seconde langue, les 25 ou 50 points supplémentaires au NCLC 7 et les rondes francophones.",
    },
    intro: {
      en: "French can be one of the fastest ways to raise a CRS score. These are the rules, with the numbers.",
      fr: "Le français est souvent l’un des moyens les plus rapides d’augmenter un score CRS. Voici les règles, avec les chiffres.",
    },
    published: "2026-12-04",
    about: ["Comprehensive Ranking System", "Express Entry", "NCLC 7"],
    sections: [
      {
        id: "additional",
        q: { en: "How many additional points does French give?", fr: "Combien de points supplémentaires le français donne-t-il ?" },
        answer: {
          en: "With NCLC 7 or higher in all four French skills you get 50 additional points if your English is CLB 5 or higher in all four skills, or 25 points if your English is lower or you have no English test.",
          fr: "Avec le NCLC 7 ou plus dans les quatre compétences en français, vous obtenez 50 points supplémentaires si votre anglais est au CLB 5 ou plus partout, ou 25 points si votre anglais est plus bas ou sans test d’anglais.",
        },
        source: SOURCES.crs,
      },
      {
        id: "second",
        q: { en: "What are second official language points?", fr: "Que sont les points de seconde langue officielle ?" },
        answer: {
          en: "When English is your first official language, French also counts as a second one: per skill, NCLC 5–6 earns 1 point, NCLC 7–8 earns 3 and NCLC 9 or more earns 6, up to 24 points in total (22 with a spouse).",
          fr: "Quand l’anglais est votre première langue officielle, le français compte aussi comme seconde : par compétence, le NCLC 5–6 rapporte 1 point, le NCLC 7–8 en rapporte 3 et le NCLC 9 ou plus en rapporte 6, jusqu’à 24 points au total (22 avec conjoint).",
        },
        source: SOURCES.crs,
      },
      {
        id: "categories",
        q: { en: "What are French-language category draws?", fr: "Que sont les rondes de la catégorie francophone ?" },
        answer: {
          en: "IRCC holds Express Entry rounds for candidates with strong French. To be eligible you need NCLC 7 or higher in all four skills. These draws have often had lower cut-off scores than general rounds.",
          fr: "IRCC organise des rondes d’Entrée express pour les candidats ayant un bon niveau de français. Il faut le NCLC 7 ou plus dans les quatre compétences. Ces rondes ont souvent eu des seuils plus bas que les rondes générales.",
        },
        source: SOURCES.categories,
      },
      {
        id: "estimate",
        q: { en: "How can I estimate my own French points?", fr: "Comment estimer mes propres points pour le français ?" },
        answer: {
          en: "Use Parlé 7’s free CRS calculator: enter your French and English levels to see the points you have now and what NCLC 7 would add. It is an estimate; IRCC’s own tool gives your official score.",
          fr: "Utilisez le calculateur CRS gratuit de Parlé 7 : entrez vos niveaux de français et d’anglais pour voir vos points actuels et ce que le NCLC 7 ajouterait. C’est une estimation ; l’outil d’IRCC donne votre score officiel.",
        },
        source: SOURCES.crs,
      },
    ],
  },
];

export const guideByRoute = (route: string) => GUIDES.find((g) => g.route === route) ?? null;
