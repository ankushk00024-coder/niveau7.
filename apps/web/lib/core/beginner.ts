/**
 * Beginner practice (team request 3 Dec): while a learner who started from zero has not finished "French from zero",
 * every practice feature stays very basic and short — A1 content only and fewer questions. Once the course is done
 * (or their measured level passes A1), normal level matching takes over and strong learners get hard content.
 */
import { courseComplete, type CourseProgress } from "@/lib/course/engine";

/** NCLC below this = still at A1 (A2 starts at NCLC 3.5 on our scale). */
export const BEGINNER_BELOW = 3.5;
/** Highest content level served in beginner practice (NCLC ≈ A1). */
export const BEGINNER_MAX_LEVEL = 3;
/** Questions per listening / reading practice set for beginners (normal sets have 10). */
export const BEGINNER_SET_SIZE = 5;

export type PracticeProfile = {
  beginner: boolean;
  /** overall NCLC level (measured skills, else the level check), null when unknown */
  level: number | null;
  /** content ceiling for practice; null = normal level matching */
  maxLevel: number | null;
  setSize: number;
};

/**
 * A learner practises in beginner mode when they have not finished the beginner course and either their level is
 * still A1, or nothing is known yet but they chose "I'm starting from zero".
 */
export function practiceProfile(level: number | null, course: CourseProgress, startedFromZero: boolean, normalSize = 10): PracticeProfile {
  const beginner = !courseComplete(course) && (level == null ? startedFromZero : level < BEGINNER_BELOW);
  return { beginner, level, maxLevel: beginner ? BEGINNER_MAX_LEVEL : null, setSize: beginner ? Math.min(normalSize, BEGINNER_SET_SIZE) : normalSize };
}

/** Items a beginner may get: at or under the ceiling. Falls back to the easiest items when too few qualify. */
export function capForBeginner<T>(items: T[], levelOf: (t: T) => number, maxLevel: number | null, need = 1): T[] {
  if (maxLevel == null) return items;
  const within = items.filter((i) => levelOf(i) <= maxLevel);
  if (within.length >= need) return within;
  return [...items].sort((a, b) => levelOf(a) - levelOf(b)).slice(0, Math.max(need, within.length));
}
