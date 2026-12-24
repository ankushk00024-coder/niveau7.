/**
 * "Pick up where you left off" inside a lesson: the questions, the place and the first answers are kept on this device while a
 * lesson is open, so closing the tab, a phone call or "Leave for now" never loses it. One lesson at a time, for 7 days.
 * The key starts with n7.mock. so another account on the same browser never sees it.
 */
import { read, write } from "@/lib/data/store";
import type { Exercise } from "./engine";

const KEY = "n7.mock.lessonPlace";
const MAX_AGE = 7 * 86_400_000;

export type Outcome = "correct" | "wrong" | "skipped";
export type LessonPlace = { id: string; queue: Exercise[]; i: number; results: [string, Outcome][]; retried: string[]; seconds: number; at: number };

/** Is this saved place usable for this lesson, now? */
export function usablePlace(p: LessonPlace | null, id: string, now = Date.now()): LessonPlace | null {
  if (!p || p.id !== id || !Array.isArray(p.queue) || !Array.isArray(p.results) || !Array.isArray(p.retried)) return null;
  if (!(now - p.at < MAX_AGE) || !Number.isInteger(p.i) || p.i < 1 || p.i >= p.queue.length) return null;
  if (p.queue.some((e) => !e || typeof e.key !== "string" || !e.key.startsWith(`${id}:`))) return null;
  return p;
}
export const loadPlace = (id: string) => usablePlace(read<LessonPlace>(KEY), id);
export const savePlace = (p: LessonPlace) => write(KEY, p);
export function clearPlace(id: string) {
  try {
    if (read<LessonPlace>(KEY)?.id === id) localStorage.removeItem(KEY);
  } catch {
    /* storage blocked */
  }
}
