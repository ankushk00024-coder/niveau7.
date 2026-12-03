/**
 * The course "road": one curved line through every lesson circle (and the final trophy), filled up to the
 * lesson the learner is on. Pure maths so it is tested; the path component only measures circle centres.
 */
import { ALL_LESSONS } from "./content";
import { nextLessonId, type CourseProgress } from "./engine";

/** sessionStorage key: the lesson just finished, so the path can congratulate the learner */
export const JUST_DONE_KEY = "n7.basics.justDone";

export type Pt = { x: number; y: number };

/** One SVG path per gap between two stops: a soft S-curve (vertical tangents) like a winding road. */
export function roadSegments(points: Pt[]): string[] {
  const out: string[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i];
    const b = points[i + 1];
    const my = (a.y + b.y) / 2;
    out.push(
      `M ${r(a.x)} ${r(a.y)} C ${r(a.x)} ${r(my)}, ${r(b.x)} ${r(my)}, ${r(b.x)} ${r(b.y)}`,
    );
  }
  return out;
}
const r = (n: number) => Math.round(n * 10) / 10;

/**
 * How many road segments are filled. Stops = every lesson in order, then the trophy. The road reaches the
 * lesson the learner should do next; when every lesson is done it reaches the trophy.
 */
export function filledSegments(
  p: CourseProgress,
  stops = ALL_LESSONS.length + 1,
): number {
  const next = nextLessonId(p);
  const idx = next
    ? ALL_LESSONS.findIndex((l) => l.id === next)
    : ALL_LESSONS.length;
  return Math.max(0, Math.min(stops - 1, idx));
}

/** Segments to draw instantly vs. animate: what was filled at the last visit stays, the new part draws in. */
export function fillPlan(filled: number, seenBefore: number | null) {
  const from =
    seenBefore == null ? filled : Math.max(0, Math.min(filled, seenBefore));
  return { instant: from, animate: filled - from };
}
