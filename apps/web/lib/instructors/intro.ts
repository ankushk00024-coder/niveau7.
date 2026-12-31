/**
 * Services, weekly hours and demo calls (pure, tested). A demo is a free first call: the learner picks an open time, the instructor
 * confirms it with a Google Meet link. Hours are kept in the instructor's own time zone; learners see times on their own clock.
 */
import { priceFor } from "./money";
import { clockZone, knownZone } from "./zones";

export type ServiceKind = "one_on_one" | "group" | "live" | "recorded" | "other";
export interface Service {
  title: string;
  detail?: string | null;
  minutes: number;
  price_cents: number;
  /** Absent = one-to-one (profiles made before kinds existed). */
  kind?: ServiceKind;
  /** Their own word for it, when kind is "other". */
  kind_name?: string | null;
  /** How many live sessions the price covers (default 1). */
  sessions?: number;
  /** A full course sold by its length instead of a number of sessions: the price covers this many months. */
  months?: number;
  /** Courses, group and live classes: when it runs, in their words ("Saturdays at 10 am"). */
  when?: string | null;
  /** Taken off the profile by the Parlé 7 team (for example a price higher than elsewhere). */
  hidden?: boolean;
}
export const SERVICE_KINDS: Record<ServiceKind, { en: string; fr: string }> = {
  one_on_one: { en: "One-to-one", fr: "Individuel" },
  group: { en: "Group", fr: "En groupe" },
  live: { en: "Live class", fr: "Classe en direct" },
  recorded: { en: "Recorded course", fr: "Cours enregistré" },
  other: { en: "Something else", fr: "Autre" },
};
/** Recorded courses are announced but can't be bought yet. */
export const comingSoon = (s: Service) => s.kind === "recorded";
export const MAX_SESSIONS = 500;
export const MAX_MONTHS = 24;
export const sessionsIn = (s: Service) => Math.max(1, Math.round(s.sessions ?? 1));
/** Months of a course sold by its length; 0 for a service sold by the session. */
export const monthsIn = (s: Pick<Service, "months">) => (s.months ? Math.min(MAX_MONTHS, Math.max(1, Math.round(s.months))) : 0);
export const monthsText = (n: number, fr: boolean) => (fr ? `${n} mois` : `${n} ${n === 1 ? "month" : "months"}`);
/** "Group, 6 sessions of 60 min", or "Group, 7 months" */
export function serviceLine(s: Service, fr: boolean): string {
  const kind = s.kind === "other" ? s.kind_name?.trim() || "" : s.kind ? SERVICE_KINDS[s.kind][fr ? "fr" : "en"] : "";
  const n = sessionsIn(s);
  const time = comingSoon(s) ? "" : monthsIn(s) ? monthsText(monthsIn(s), fr) : n > 1 ? `${n} ${fr ? "séances de" : "sessions of"} ${s.minutes} min` : `${s.minutes} min`;
  return [kind, time].filter(Boolean).join(", ");
}
/** Weekly teaching hours. day: 0 = Sunday … 6 = Saturday; from/to "HH:MM" in the instructor's time zone. */
export interface DayHours {
  day: number;
  from: string;
  to: string;
}

export const DEMO_MINUTES = 15;
/** Longest text a learner can write for an exam advisor when booking (the database keeps the same). */
export const QUESTIONS_MAX = 2000;
export const DEMO_NOTICE_HOURS = 12;
/** A paid session is booked at least a day ahead: the advisor has time to read the questions, and the 24-hour refund is real. */
export const SESSION_NOTICE_HOURS = 24;
export const DEMO_DAYS_AHEAD = 14;
const MIN = 60_000;

const mins = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  return m && +m[1] <= 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : NaN;
};
/** Drops impossible rows (empty, or ending before they start). */
export const cleanHours = (h: DayHours[] | null | undefined): DayHours[] => (h ?? []).filter((x) => x.day >= 0 && x.day <= 6 && mins(x.to) - mins(x.from) >= DEMO_MINUTES);

function parts(t: number, tz: string) {
  const o: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-US", { timeZone: clockZone(tz), hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(t)) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, asUtc: Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour, +o.minute) };
}
/** Clock time in a time zone → the exact moment (daylight saving included). */
export function zoned(y: number, m: number, d: number, minutes: number, tz: string): number {
  const want = Date.UTC(y, m - 1, d, 0, minutes);
  let t = want;
  for (let i = 0; i < 2; i++) t += want - parts(t, tz).asUtc;
  return t;
}
/** "2027-01-15T18:00" typed in a date field, on the clock of a zone → the exact moment. */
export function fromClock(local: string, tz: string): string {
  const [d, t] = local.split("T");
  const [y, m, day] = d.split("-").map(Number);
  return new Date(zoned(y, m, day, mins(t.slice(0, 5)), tz)).toISOString();
}
/** The exact moment → "2027-01-15T18:00" on the clock of a zone, for a date field. */
export function toClock(iso: string, tz: string): string {
  return new Date(parts(new Date(iso).getTime(), tz).asUtc).toISOString().slice(0, 16);
}
/** Times that can be booked in the next two weeks: a free demo every half hour, a paid session of an hour or more every hour. Away from sessions already booked. None without a real time zone: a guess books the wrong hour. */
export function openSlots(hours: DayHours[], timezone: string | null, busy: { starts_at: string; minutes: number }[], now = Date.now(), minutes = DEMO_MINUTES): string[] {
  const tz = knownZone(timezone);
  if (!tz) return [];
  const today = parts(now, tz);
  const notice = minutes > DEMO_MINUTES ? SESSION_NOTICE_HOURS : DEMO_NOTICE_HOURS;
  const out = new Set<number>();
  for (let i = 0; i <= DEMO_DAYS_AHEAD; i++) {
    const day = new Date(Date.UTC(today.y, today.m - 1, today.d + i));
    for (const h of cleanHours(hours)) {
      if (h.day !== day.getUTCDay()) continue;
      for (let m = mins(h.from); m + minutes <= mins(h.to); m += minutes >= 60 ? 60 : 30) {
        const t = zoned(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), m, tz);
        if (t < now + notice * 60 * MIN) continue;
        if (busy.some((b) => t < new Date(b.starts_at).getTime() + b.minutes * MIN && t + minutes * MIN > new Date(b.starts_at).getTime())) continue;
        out.add(t);
      }
    }
  }
  return [...out].sort((a, b) => a - b).map((t) => new Date(t).toISOString());
}

/**
 * The teacher's weekly hours on somebody else's clock, for the week that starts now (so daylight saving is right). A range keeps the
 * day it starts on and may end after midnight: 6:30 am to 12:30 pm on Wednesday in India is Tuesday 8 pm to 2 am in Toronto.
 */
export function hoursIn(hours: DayHours[], from: string | null, to: string, now = Date.now()): DayHours[] {
  const a = knownZone(from), b = knownZone(to);
  const h = cleanHours(hours);
  if (!a || !b || a === b) return h;
  const today = parts(now, a);
  const weekday = new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay();
  const there = (day: number, hhmm: string) => {
    const d = new Date(Date.UTC(today.y, today.m - 1, today.d + ((day - weekday + 7) % 7)));
    return new Date(parts(zoned(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), mins(hhmm), a), b).asUtc);
  };
  return h.map((x) => {
    const s = there(x.day, x.from), e = there(x.day, x.to);
    return { day: s.getUTCDay(), from: s.toISOString().slice(11, 16), to: e.toISOString().slice(11, 16) };
  });
}

/** What an instructor offers; one who only gave an hourly price still shows a clear list. */
export function servicesOf(p: { services?: Service[] | null; hourly_cents?: number | null }, fr: boolean): Service[] {
  const own = (p.services ?? []).filter((s) => !s.hidden && s.title.trim() && s.minutes > 0 && (s.price_cents > 0 || comingSoon(s)));
  if (own.length || p.hourly_cents == null || p.services?.some((s) => s.hidden)) return own;
  return [60, 30].map((minutes) => ({ title: fr ? "Séance individuelle" : "One-to-one session", minutes, price_cents: priceFor(p.hourly_cents!, minutes) }));
}

/** The lowest price on the profile, for "from $X". */
export const fromCents = (p: { services?: Service[] | null; hourly_cents?: number | null }): number | null => {
  const all = servicesOf(p, false).filter((s) => !comingSoon(s)).map((s) => s.price_cents);
  return all.length ? Math.min(...all) : null;
};

const DAY = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], fr: ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."] };
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first
export function clock(hhmm: string, fr: boolean): string {
  const m = mins(hhmm);
  const h = Math.floor(m / 60) % 24;
  const mm = m % 60;
  if (fr) return `${h} h${mm ? ` ${String(mm).padStart(2, "0")}` : ""}`;
  return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
}
/** "Mon to Fri" + "6 pm to 9 pm": days with the same hours on one line. A range may end after midnight (see hoursIn). */
export function hoursLines(hours: DayHours[], fr: boolean): { days: string; time: string }[] {
  const by = new Map<string, number[]>();
  for (const h of hours) {
    if (Number.isNaN(mins(h.from) + mins(h.to))) continue;
    const k = `${h.from}|${h.to}`;
    by.set(k, [...(by.get(k) ?? []), WEEK.indexOf(h.day)]);
  }
  const name = (i: number) => DAY[fr ? "fr" : "en"][WEEK[i]];
  return [...by].sort((a, b) => Math.min(...a[1]) - Math.min(...b[1])).map(([k, d]) => {
    const [from, to] = k.split("|");
    const s = [...new Set(d)].sort((a, b) => a - b);
    const run = s.length > 2 && s[s.length - 1] - s[0] === s.length - 1;
    const days = run ? `${name(s[0])} ${fr ? "au" : "to"} ${name(s[s.length - 1])}` : s.map(name).join(", ");
    return { days: fr ? days.charAt(0).toUpperCase() + days.slice(1) : days, time: fr ? `${clock(from, fr)} à ${clock(to, fr)}` : `${clock(from, fr)} to ${clock(to, fr)}` };
  });
}
