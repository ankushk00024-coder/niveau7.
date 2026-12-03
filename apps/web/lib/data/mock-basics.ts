/**
 * Browser preview of the beginner course ("French from zero") + streak reminder settings. On Supabase the course
 * progress comes from practice records (`basics_progress`) and the streak from `streak_me`; this keeps the device copy.
 */
import { xpFor, type CourseProgress } from "@/lib/course/engine";
import { CHECKPOINT_ID } from "@/lib/course/content";
import type { ReminderPrefs } from "@/lib/types";
import type { DataSource } from "./source";
import { read, wait, write } from "./store";
import { deviceStreak, logEffort } from "./mock-plan";

import { deviceCourse, deviceProfile, saveDeviceCourse } from "./course-store";
import { writingMock } from "./mock-writing";
export { deviceCourse, EMPTY_COURSE } from "./course-store";

const K = { reminders: "n7.mock.reminders" };

/** Merge one finished lesson into a progress object (pure; shared with the Supabase source). */
export function withLesson(p: CourseProgress, id: string, r: { correct: number; total: number }, at = new Date().toISOString()): CourseProgress {
  const accuracy = r.total > 0 ? Math.max(0, Math.min(1, r.correct / r.total)) : 0;
  if (id === CHECKPOINT_ID) {
    const passed = accuracy >= 0.8 || !!p.checkpoint?.passed;
    return { ...p, checkpoint: { passed, score: Math.max(accuracy, p.checkpoint?.score ?? 0), at } };
  }
  const prev = p.done[id];
  return { ...p, done: { ...p.done, [id]: { xp: Math.max(prev?.xp ?? 0, xpFor(accuracy)), accuracy: Math.max(prev?.accuracy ?? 0, accuracy), at: prev?.at ?? at } } };
}

export const DEFAULT_REMINDERS: ReminderPrefs = { enabled: true, remind_at: "19:00", email: true, push: true, push_devices: 0 };

export const basicsMock: Pick<DataSource, "getPracticeProfile" | "getCourseProgress" | "completeLesson" | "getReminderPrefs" | "setReminderPrefs" | "enablePush"> = {
  async getCourseProgress() {
    return deviceCourse();
  },
  async getPracticeProfile() {
    return deviceProfile(await writingMock.getLearnerLevel());
  },
  async completeLesson(id, r) {
    await wait(120);
    const before = deviceStreak();
    const progress = withLesson(deviceCourse(), id, r);
    saveDeviceCourse(progress);
    logEffort(null, Math.max(1, Math.round(r.seconds / 60)));
    const accuracy = r.total ? r.correct / r.total : 0;
    return { progress, before, streak: deviceStreak(), xp: id === CHECKPOINT_ID ? 0 : xpFor(accuracy) };
  },
  async getReminderPrefs() {
    return { ...DEFAULT_REMINDERS, ...(read<Partial<ReminderPrefs>>(K.reminders) ?? {}) };
  },
  async setReminderPrefs(p) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.remind_at) || p.remind_at < "06:00" || p.remind_at > "22:00") throw new Error("VALIDATION");
    const cur = await basicsMock.getReminderPrefs();
    const next = { ...cur, ...p };
    write(K.reminders, next);
    return next;
  },
  async enablePush() {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    const perm = await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
    return perm === "granted" ? "granted" : "denied";
  },
};
