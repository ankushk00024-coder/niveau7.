/**
 * Browser preview of the beginner course ("French from zero") + streak reminder settings. On Supabase the course
 * progress comes from practice records (`basics_progress`) and the streak from `streak_me`; this keeps the device copy.
 */
import { xpFor, type CourseProgress } from "@/lib/course/engine";
import { CHECKPOINT_ID } from "@/lib/course/content";
import type { ReminderPrefs } from "@/lib/types";
import type { DataSource } from "./source";
import { read, wait, write } from "./store";
import { deviceStreak, logEffort, practicedDays } from "./mock-plan";

import { deviceCourse, deviceProfile, saveDeviceCourse, ZERO_START_KEY } from "./course-store";
import { writingMock } from "./mock-writing";
export { deviceCourse, EMPTY_COURSE } from "./course-store";

const K = { reminders: "n7.mock.reminders", review: "n7.mock.review", reviewPrompt: "n7.mock.reviewPrompt" };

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

export const basicsMock: Pick<DataSource, "getReviewState" | "submitReview" | "dismissReview" | "setStartMode" | "getPracticeProfile" | "getCourseProgress" | "completeLesson" | "getReminderPrefs" | "setReminderPrefs" | "enablePush" | "sendTestPush" | "naturalClip" | "examinerClipUrls" | "transcribeSpeech"> = {
  async getCourseProgress() {
    return deviceCourse();
  },
  async getReviewState() {
    const r = read<{ rating: number; comment: string | null } | null>(K.review);
    const p = read<{ dismissed: number; at: number }>(K.reviewPrompt) ?? { dismissed: 0, at: 0 };
    const days = Math.max(practicedDays().length, deviceStreak().current);
    const eligible = days >= 3;
    return {
      eligible,
      active_days: days,
      reviewed: !!r,
      rating: r?.rating ?? null,
      comment: r?.comment ?? null,
      dismissed: p.dismissed,
      card: days >= 2 && !r,
      show: eligible && !r && p.dismissed < 2 && Date.now() - p.at > 7 * 86_400_000,
    };
  },
  async submitReview({ rating, comment }) {
    await wait(200);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("VALIDATION");
    const c = comment?.trim() || null;
    if (c && c.length > 2000) throw new Error("VALIDATION");
    write(K.review, { rating, comment: c });
  },
  async dismissReview() {
    const p = read<{ dismissed: number; at: number }>(K.reviewPrompt) ?? { dismissed: 0, at: 0 };
    write(K.reviewPrompt, { dismissed: p.dismissed + 1, at: Date.now() });
  },
  async setStartMode(mode) {
    try {
      if (mode === "zero") localStorage.setItem(ZERO_START_KEY, "1");
      else localStorage.removeItem(ZERO_START_KEY);
    } catch {
      /* device only */
    }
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
  async transcribeSpeech() {
    return null; // preview: no server; the browser's own recogniser is used
  },
  async examinerClipUrls(sentences) {
    return { urls: sentences.map(() => null), set: "shared" };
  },
  async naturalClip() {
    return null; // preview: the device's own French voice
  },
  async sendTestPush(locale) {
    // preview: show the notification locally (no push server)
    if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return "no_device";
    new Notification(locale === "fr" ? "Les notifications fonctionnent" : "Notifications are on", { icon: "/icons/icon-192.png" });
    return "sent";
  },
};
