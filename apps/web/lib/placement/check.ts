/**
 * Quick level check (onboarding). 12 original questions in four rising stages — A1, A2, B1, B2 — three each.
 * The check stops as soon as a stage is failed (fewer than 2 of 3 right), so beginners only ever see
 * beginner questions. The result is a rough starting level (wide SD); the full Gap Radar refines it.
 * Original content written for Niveau 7 — not real exam items.
 */
import type { Bi } from "@/lib/i18n";

export type Cefr = "A1" | "A2" | "B1" | "B2";
export interface PlacementQ {
  id: string;
  stage: Cefr;
  /** Short French text to read (optional) */
  text?: string;
  /** The question, in French */
  q: string;
  options: string[];
  answer: number;
}

export const STAGES: Cefr[] = ["A1", "A2", "B1", "B2"];

export const PLACEMENT: PlacementQ[] = [
  { id: "a1-1", stage: "A1", text: "Bonjour ! Je m’appelle Lina. J’habite à Montréal.", q: "Où habite Lina ?", options: ["À Paris", "À Montréal", "À Toronto"], answer: 1 },
  { id: "a1-2", stage: "A1", q: "Nous ___ canadiens.", options: ["est", "sommes", "êtes"], answer: 1 },
  { id: "a1-3", stage: "A1", text: "Le magasin ouvre à 9 h et ferme à 17 h.", q: "Le magasin ferme à…", options: ["9 h", "12 h", "17 h"], answer: 2 },

  { id: "a2-1", stage: "A2", q: "Hier, je ___ au cinéma avec mes amis.", options: ["vais", "suis allé", "irai"], answer: 1 },
  { id: "a2-2", stage: "A2", text: "À louer : 4 ½ près du métro, 1 200 $ par mois, chauffage inclus.", q: "Qu’est-ce qui est inclus dans le prix ?", options: ["Le chauffage", "L’électricité", "Internet"], answer: 0 },
  { id: "a2-3", stage: "A2", q: "Si tu es fatigué, tu ___ te reposer.", options: ["dois", "doit", "devons"], answer: 0 },

  { id: "b1-1", stage: "B1", text: "En raison de travaux, la ligne orange sera fermée ce week-end entre Berri et Jean-Talon. Des navettes gratuites seront offertes.", q: "Que propose-t-on aux usagers ?", options: ["Un remboursement", "Des autobus gratuits", "Un billet à prix réduit"], answer: 1 },
  { id: "b1-2", stage: "B1", q: "Je cherche un emploi ___ je pourrai utiliser mon français.", options: ["où", "que", "dont"], answer: 0 },
  { id: "b1-3", stage: "B1", q: "Elle a refusé l’offre, ___ le salaire était intéressant.", options: ["parce que", "même si", "donc"], answer: 1 },

  { id: "b2-1", stage: "B2", text: "Si le télétravail favorise la concentration, il tend aussi à fragiliser le sentiment d’appartenance à l’équipe.", q: "Selon l’auteur, le télétravail…", options: ["n’a que des avantages", "a un effet positif et un effet négatif", "nuit à la concentration"], answer: 1 },
  { id: "b2-2", stage: "B2", q: "Il est essentiel que chaque employé ___ informé des nouvelles règles.", options: ["est", "soit", "sera"], answer: 1 },
  { id: "b2-3", stage: "B2", text: "La ville a beau multiplier les campagnes, le gaspillage alimentaire ne recule guère.", q: "Que veut dire cette phrase ?", options: ["Les campagnes fonctionnent bien", "Les campagnes n’ont presque pas d’effet", "La ville a arrêté les campagnes"], answer: 1 },
];

/** Answer index, or -1 for "I don't know" (counts as wrong — guessing is discouraged). */
export type Answers = Record<string, number>;

const PASS = 2; // of 3

export function stageScore(stage: Cefr, answers: Answers) {
  return PLACEMENT.filter((q) => q.stage === stage).reduce((n, q) => n + (answers[q.id] === q.answer ? 1 : 0), 0);
}

/** Questions to ask, in order, given the answers so far. Stops after a failed stage. */
export function questionsToAsk(answers: Answers): PlacementQ[] {
  const out: PlacementQ[] = [];
  for (const st of STAGES) {
    const qs = PLACEMENT.filter((q) => q.stage === st);
    out.push(...qs);
    const complete = qs.every((q) => q.id in answers);
    if (!complete || stageScore(st, answers) < PASS) break;
  }
  return out;
}

export function nextQuestion(answers: Answers): PlacementQ | null {
  return questionsToAsk(answers).find((q) => !(q.id in answers)) ?? null;
}

export interface PlacementResult {
  nclc: number;
  cefr: Cefr;
  passed: number;
  answered: number;
  correct: number;
}

const BASE = [1.5, 3, 4.5, 6, 7.5]; // NCLC after passing 0–4 stages

/** Rough starting level: stages passed + half a level for 1 of 3 in the stage that stopped the check. */
export function scorePlacement(answers: Answers): PlacementResult {
  let passed = 0;
  let partial = 0;
  for (const st of STAGES) {
    const s = stageScore(st, answers);
    if (s >= PASS) passed++;
    else {
      partial = s === 1 ? 0.5 : 0;
      break;
    }
  }
  const nclc = Math.min(8, BASE[passed] + (passed < 4 ? partial : 0));
  const asked = questionsToAsk(answers);
  return { nclc, cefr: cefrOf(nclc), passed, answered: asked.filter((q) => q.id in answers).length, correct: asked.filter((q) => answers[q.id] === q.answer).length };
}

export function cefrOf(nclc: number): Cefr {
  return nclc < 3 ? "A1" : nclc < 5 ? "A2" : nclc < 7 ? "B1" : "B2";
}

export const CEFR_LABEL: Record<Cefr, Bi> = {
  A1: { en: "Beginner", fr: "Débutant" },
  A2: { en: "Elementary", fr: "Élémentaire" },
  B1: { en: "Intermediate", fr: "Intermédiaire" },
  B2: { en: "Upper intermediate", fr: "Intermédiaire avancé" },
};

/** SD of the starting estimate: a 3–12 question check is a rough guide, never a measurement. */
export const PLACEMENT_SD = 1.2;
