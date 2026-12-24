/**
 * Where the learner stopped in a guided lesson, on this device only (no recordings, just the step number). Without it, free
 * learners, who have a few minutes a day, would start again from sentence 1 every day and never reach the paragraph.
 * The key starts with n7.mock. so another account on the same browser never sees it.
 */
import { read, write } from "@/lib/data/store";

const KEY = "n7.mock.guidedPlace";
const all = () => read<Record<string, number>>(KEY) ?? {};
export const loadStep = (lessonId: string) => all()[lessonId] ?? 0;
export function saveStep(lessonId: string, step: number) {
  const { [lessonId]: _old, ...rest } = all();
  write(KEY, step > 0 ? { ...rest, [lessonId]: step } : rest);
}
