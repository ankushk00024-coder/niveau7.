/** FSRS scheduling for the Error Genome (PRD M5) via `ts-fsrs`. Cards are stored as JSON. */
import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from "ts-fsrs";

const scheduler = fsrs(generatorParameters({ enable_fuzz: false, request_retention: 0.9 }));

export type StoredCard = Omit<Card, "due" | "last_review"> & { due: string; last_review?: string };
export type ReviewGrade = "again" | "hard" | "good" | "easy";
const GRADE: Record<ReviewGrade, Grade> = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };

function toStored(c: Card): StoredCard {
  return { ...c, due: c.due.toISOString(), last_review: c.last_review ? c.last_review.toISOString() : undefined };
}
function fromStored(c: StoredCard): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

/** A new error type becomes due right away. */
export function newCard(now = new Date()): StoredCard {
  return toStored(createEmptyCard(now));
}

export function review(card: StoredCard, grade: ReviewGrade, now = new Date()): StoredCard {
  return toStored(scheduler.next(fromStored(card), now, GRADE[grade]).card);
}

export function isDue(card: StoredCard, now = new Date()) {
  return new Date(card.due).getTime() <= now.getTime();
}

/** Preview of the next interval for each button, e.g. { good: "3d" }. */
export function previewIntervals(card: StoredCard, now = new Date()): Record<ReviewGrade, string> {
  const out = {} as Record<ReviewGrade, string>;
  for (const g of Object.keys(GRADE) as ReviewGrade[]) {
    const next = scheduler.next(fromStored(card), now, GRADE[g]).card.due.getTime() - now.getTime();
    const mins = next / 60000;
    out[g] = mins < 60 ? `${Math.max(1, Math.round(mins))}m` : mins < 1440 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
  }
  return out;
}
