/**
 * "French from zero" is free up to FREE_LESSONS (the whole first unit); the other lessons and the final test need a plan.
 * A lesson already finished stays open for good, so nobody loses what they did before the limit (or before a plan ended).
 * Same rule on the server: `private.course_free` in supabase/migrations/20261225000100_course_free_lessons.sql.
 */
import { ALL_LESSONS, CHECKPOINT_ID, LESSON_COUNT, type Unit } from "./content";
import type { CourseProgress } from "./engine";

export const FREE_LESSONS = 4;
export const PAID_LESSONS = LESSON_COUNT - FREE_LESSONS;
export const LAST_FREE_LESSON = ALL_LESSONS[FREE_LESSONS - 1].id;

export function isFreeLesson(id: string) {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  return i >= 0 && i < FREE_LESSONS;
}

/** Does this learner need a plan to open this lesson (or the final test)? */
export function needsPlan(p: CourseProgress, id: string, hasAccess: boolean) {
  if (hasAccess || isFreeLesson(id)) return false;
  // the final test stays open for whoever has finished every lesson
  return id === CHECKPOINT_ID ? !p.checkpoint?.passed && ALL_LESSONS.some((l) => !p.done[l.id]) : !p.done[id];
}

/** A unit's guidebook opens with its first open lesson. */
export function guideNeedsPlan(p: CourseProgress, u: Unit, hasAccess: boolean) {
  return u.lessons.every((l) => needsPlan(p, l.id, hasAccess));
}
