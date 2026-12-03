/** Device copy of the beginner course progress (kept in sync from the server on Supabase). No other data imports. */
import type { CourseProgress } from "@/lib/course/engine";
import { practiceProfile, type PracticeProfile } from "@/lib/core/beginner";
import { read, write } from "./store";

const COURSE_KEY = "n7.mock.basics";
/** set when the learner chose "I'm starting from zero" (kept after onboarding) */
export const ZERO_START_KEY = "n7.zeroStart";
export const EMPTY_COURSE: CourseProgress = { done: {}, checkpoint: null };

export function deviceCourse(): CourseProgress {
  const p = read<CourseProgress>(COURSE_KEY);
  return p && p.done ? p : EMPTY_COURSE;
}
export function saveDeviceCourse(p: CourseProgress) {
  write(COURSE_KEY, p);
}
export function startedFromZero() {
  try {
    return typeof window !== "undefined" && localStorage.getItem(ZERO_START_KEY) === "1";
  } catch {
    return false;
  }
}
/** Beginner practice profile from what this device knows (level + course progress). */
export function deviceProfile(level: number | null, normalSize = 10): PracticeProfile {
  return practiceProfile(level, deviceCourse(), startedFromZero(), normalSize);
}
