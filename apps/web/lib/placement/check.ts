/**
 * Quick level check (onboarding): 6 short questions rising A1 → A2 → B1 (two each). A 7th, B2 question is asked only to
 * learners who got more than 4 of the 6 right — never more than 7 questions. The result is a CEFR stage (A1/A2/B1/B2)
 * plus a rough NCLC starting point (wide SD); the full level test refines it later. Original content — not exam items.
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
  { id: "a2-1", stage: "A2", q: "Hier, je ___ au cinéma avec mes amis.", options: ["vais", "suis allé", "irai"], answer: 1 },
  { id: "a2-2", stage: "A2", text: "À louer : 4 ½ près du métro, 1 200 $ par mois, chauffage inclus.", q: "Qu’est-ce qui est inclus dans le prix ?", options: ["Le chauffage", "L’électricité", "Internet"], answer: 0 },
  { id: "b1-1", stage: "B1", text: "En raison de travaux, la ligne orange sera fermée ce week-end entre Berri et Jean-Talon. Des navettes gratuites seront offertes.", q: "Que propose-t-on aux usagers ?", options: ["Un remboursement", "Des autobus gratuits", "Un billet à prix réduit"], answer: 1 },
  { id: "b1-2", stage: "B1", q: "Elle a refusé l’offre, ___ le salaire était intéressant.", options: ["parce que", "même si", "donc"], answer: 1 },
  { id: "b2-1", stage: "B2", q: "Il est essentiel que chaque employé ___ informé des nouvelles règles.", options: ["est", "soit", "sera"], answer: 1 },
];

/** Answer index, or -1 for "I don't know" (counts as wrong — guessing is discouraged). */
export type Answers = Record<string, number>;

export const BASE_COUNT = 6; // A1 ×2, A2 ×2, B1 ×2
export const MAX_QUESTIONS = 7;
/** More than 4 right out of the first 6 unlocks the 7th (B2) question. */
export const BONUS_AFTER = 4;

const correctIn = (qs: PlacementQ[], answers: Answers) => qs.reduce((n, q) => n + (answers[q.id] === q.answer ? 1 : 0), 0);

/** Questions to ask, in order, given the answers so far (6, or 7 for strong learners). */
export function questionsToAsk(answers: Answers): PlacementQ[] {
  const base = PLACEMENT.slice(0, BASE_COUNT);
  const baseDone = base.every((q) => q.id in answers);
  return baseDone && correctIn(base, answers) > BONUS_AFTER ? PLACEMENT.slice(0, MAX_QUESTIONS) : base;
}

export function nextQuestion(answers: Answers): PlacementQ | null {
  return questionsToAsk(answers).find((q) => !(q.id in answers)) ?? null;
}

export interface PlacementResult {
  nclc: number;
  cefr: Cefr;
  /** index of the CEFR stage reached (A1 = 0 … B2 = 3) */
  passed: number;
  answered: number;
  correct: number;
}

/** NCLC starting point by number right out of the first 6 (index = correct). */
const BY_BASE = [1.5, 2, 3, 4, 5, 6, 6.5];

export function scorePlacement(answers: Answers): PlacementResult {
  const asked = questionsToAsk(answers);
  const c6 = correctIn(PLACEMENT.slice(0, BASE_COUNT), answers);
  const bonus = asked.length === MAX_QUESTIONS && answers[PLACEMENT[MAX_QUESTIONS - 1].id] === PLACEMENT[MAX_QUESTIONS - 1].answer;
  const nclc = bonus ? (c6 >= 6 ? 7.5 : 7) : BY_BASE[c6];
  const cefr = cefrOf(nclc);
  return { nclc, cefr, passed: STAGES.indexOf(cefr), answered: asked.filter((q) => q.id in answers).length, correct: correctIn(asked, answers) };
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
