/**
 * PRD M7 — Motivation agent (A8) copy + rules. The bandit picks an arm; the copy comes from these
 * reviewed templates (en/fr). Every rendered nudge passes the tone linter: no loss framing, no
 * fake urgency, no guilt. Frequency rules: quiet hours 21:30–08:00 local, at most 1 nudge per day,
 * nothing after 2 ignored nudges in a row (until the learner comes back on their own).
 */
import type { Bi } from "@/lib/i18n";

export type NudgeArm = "progress" | "weakest_link" | "streak_kind" | "tiny_step" | "social" | "fresh_start" | "draw_day";
export const NUDGE_ARMS: NudgeArm[] = ["progress", "weakest_link", "streak_kind", "tiny_step", "social", "fresh_start"];

export interface NudgeContext {
  name: string;
  weakest: string | null;
  weakestFr: string | null;
  gap: number | null; // NCLC points to target on the weakest skill
  minutes: number; // suggested session length
  streak: number;
  squadActive: number | null; // squadmates who practised today
  cutoff?: number | null;
}

/** Words and phrases the Motivation agent must never use (EN + FR). */
export const BANNED = [
  "lose", "losing", "lost", "fail", "failing", "failure", "last chance", "hurry", "don't miss", "dont miss", "running out", "too late", "disappoint", "guilt", "shame", "lazy", "you should have", "behind everyone", "!!",
  "perdre", "perdu", "perdez", "échec", "échouer", "échouez", "dernière chance", "dépêchez", "trop tard", "décevoir", "honte", "paresseux", "ne ratez pas",
];

export function lintTone(text: string): string[] {
  const t = text.toLowerCase().replace(/’/g, "'");
  return BANNED.filter((w) => {
    if (w === "!!") return t.includes("!!");
    const re = new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}])`, "u");
    return re.test(t);
  });
}

type Tpl = (c: NudgeContext) => Bi;
export const TEMPLATES: Record<NudgeArm, Tpl[]> = {
  progress: [
    (c) => ({ en: `${c.name}, every session moves your Seven Meter. ${c.minutes} minutes today?`, fr: `${c.name}, chaque séance fait bouger votre Seven Meter. ${c.minutes} minutes aujourd’hui ?` }),
    (c) => ({ en: `You’re building something real, ${c.name}. A short ${c.minutes}-minute mission is ready.`, fr: `Vous construisez quelque chose de solide, ${c.name}. Une mission de ${c.minutes} minutes vous attend.` }),
  ],
  weakest_link: [
    (c) => (c.gap != null && c.gap > 0 && c.weakest ? { en: `${c.gap.toFixed(1)} from 7 in ${c.weakest}. One focused set gets you closer.`, fr: `À ${c.gap.toFixed(1)} du 7 en ${c.weakestFr}. Une série ciblée vous en rapproche.` } : { en: `Your plan has one focused set on your weakest skill today.`, fr: `Votre plan prévoit une série ciblée sur votre point faible aujourd’hui.` }),
  ],
  streak_kind: [
    (c) => (c.streak > 0 ? { en: `${c.streak} qualified days so far. Today’s ${c.minutes} minutes keep the rhythm going.`, fr: `${c.streak} jours validés. Les ${c.minutes} minutes d’aujourd’hui gardent le rythme.` } : { en: `A fresh streak starts with one session. ${c.minutes} minutes is plenty.`, fr: `Une nouvelle série commence par une séance. ${c.minutes} minutes suffisent.` }),
  ],
  tiny_step: [
    () => ({ en: `Short on time? A 3-minute Genome review still counts as practice.`, fr: `Peu de temps ? Une révision du génome de 3 minutes compte quand même.` }),
    () => ({ en: `Two minutes, one sentence, out loud. Small steps add up.`, fr: `Deux minutes, une phrase, à voix haute. Les petits pas s’additionnent.` }),
  ],
  social: [
    (c) => (c.squadActive ? { en: `${c.squadActive} of your squad practised today. Join them for ${c.minutes} minutes?`, fr: `${c.squadActive} membres de votre escouade ont pratiqué aujourd’hui. ${c.minutes} minutes avec eux ?` } : { en: `Your squad is working toward the same exam window. Today’s mission is ready when you are.`, fr: `Votre escouade vise la même période d’examen. La mission du jour vous attend.` }),
  ],
  fresh_start: [
    () => ({ en: `New week, clean slate. Your plan for the week is ready.`, fr: `Nouvelle semaine, page blanche. Votre plan de la semaine est prêt.` }),
  ],
  draw_day: [
    (c) => ({ en: `A French-category draw is out${c.cutoff ? ` (cut-off ${c.cutoff})` : ""}. See what it means for you, then a 15-minute challenge.`, fr: `Un tirage francophone vient d’avoir lieu${c.cutoff ? ` (seuil ${c.cutoff})` : ""}. Voyez ce que cela signifie pour vous, puis un défi de 15 minutes.` }),
  ],
};

export function renderNudge(arm: NudgeArm, ctx: NudgeContext, variant = 0): Bi {
  const list = TEMPLATES[arm];
  const copy = list[variant % list.length](ctx);
  const bad = [...lintTone(copy.en), ...lintTone(copy.fr)];
  if (bad.length) throw new Error(`TONE_LINT: ${bad.join(", ")}`);
  return copy;
}

// ── scheduling rules ──
export const QUIET_START = { h: 21, m: 30 };
export const QUIET_END = { h: 8, m: 0 };
export const MAX_PER_DAY = 1;
export const PAUSE_AFTER_IGNORED = 2;

/** Local wall-clock parts for a timezone (falls back to UTC on an unknown zone). */
export function localParts(now: Date, tz: string) {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  }
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, h: Number(g("hour")) % 24, m: Number(g("minute")) };
}

export function inQuietHours(now: Date, tz: string) {
  const { h, m } = localParts(now, tz);
  const mins = h * 60 + m;
  return mins >= QUIET_START.h * 60 + QUIET_START.m || mins < QUIET_END.h * 60 + QUIET_END.m;
}

/** Minutes until quiet hours end (0 when not in quiet hours). */
export function minutesUntilAllowed(now: Date, tz: string) {
  if (!inQuietHours(now, tz)) return 0;
  const { h, m } = localParts(now, tz);
  const mins = h * 60 + m;
  const end = QUIET_END.h * 60 + QUIET_END.m;
  return mins < end ? end - mins : 24 * 60 - mins + end;
}

export interface SendRecord {
  sent_at: string;
  opened_at: string | null;
  practised_after: boolean | null; // null until the 24 h reward job has run
}

export type NudgeDecision = { ok: true } | { ok: false; reason: "disabled" | "quiet_hours" | "daily_cap" | "paused_after_ignored" | "already_practised" };

export function canNudge(args: { now: Date; tz: string; enabled: boolean; log: SendRecord[]; practisedToday: boolean; lastPractice: string | null }): NudgeDecision {
  if (!args.enabled) return { ok: false, reason: "disabled" };
  if (args.practisedToday) return { ok: false, reason: "already_practised" };
  if (inQuietHours(args.now, args.tz)) return { ok: false, reason: "quiet_hours" };
  const today = localParts(args.now, args.tz).date;
  const sentToday = args.log.filter((s) => localParts(new Date(s.sent_at), args.tz).date === today).length;
  if (sentToday >= MAX_PER_DAY) return { ok: false, reason: "daily_cap" };
  // two ignored nudges in a row pause nudging until the learner comes back on their own
  const sorted = [...args.log].sort((a, b) => b.sent_at.localeCompare(a.sent_at));
  let ignored = 0;
  for (const s of sorted) {
    if (s.opened_at || s.practised_after) break;
    ignored++;
  }
  const cameBack = args.lastPractice && sorted[0] && args.lastPractice > sorted[0].sent_at;
  if (ignored >= PAUSE_AFTER_IGNORED && !cameBack) return { ok: false, reason: "paused_after_ignored" };
  return { ok: true };
}

/** Reward 24 h after a send: opening counts a little, practising counts most. */
export function nudgeReward(opened: boolean, effortMinutesWithin24h: number) {
  return Math.round((0.3 * (opened ? 1 : 0) + 0.7 * Math.min(1, effortMinutesWithin24h / 15)) * 1000) / 1000;
}
