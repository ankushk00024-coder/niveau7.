/**
 * Daily streak, Duolingo-style (2026-12-02, replaces the 15-minute quality-gated streak).
 * - Completing any lesson or practice on a day (in the learner's own time zone) keeps the streak alive.
 * - Streak freezes: you start with 1, earn 1 more every 7 streak days, hold at most 2. A missed day automatically uses
 *   one; if there aren't enough, the streak starts again from the next practice.
 * - Today never breaks the streak while it is still in progress.
 * The server applies exactly the same rules in SQL (`private.streak_touch` / `public.streak_me`); keep them in sync.
 */

export const MAX_FREEZES = 2;
export const START_FREEZES = 1;
export const FREEZE_EVERY = 7;
export const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 250, 365, 500, 730, 1000];

export type StreakDay = { day: string; practiced: boolean; frozen: boolean; future: boolean };

export type DuoStreak = {
  today: string;
  current: number;
  longest: number;
  practiced_today: boolean;
  /** freezes left after covering any days missed since the last practice */
  freezes: number;
  /** the streak is alive but today isn't done yet */
  at_risk: boolean;
  /** the streak that was just lost (shown once, gently), else 0 */
  lost: number;
  frozen_days: string[];
  next_milestone: number | null;
  /** last 5 weeks + this week, Monday first */
  calendar: StreakDay[];
};

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function diffDays(a: string, b: string) {
  return Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000);
}
/** The calendar date in a time zone (en-CA formats as YYYY-MM-DD). */
export function localDay(at: Date, tz: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

export type StreakState = { current: number; longest: number; last_day: string | null; freezes: number; frozen_days: string[] };
export const EMPTY_STATE: StreakState = { current: 0, longest: 0, last_day: null, freezes: START_FREEZES, frozen_days: [] };

/** One practice on `day` (same rule as the SQL trigger). Practising twice on a day changes nothing. */
export function touch(s: StreakState, day: string): StreakState {
  if (s.last_day && day <= s.last_day) return s;
  let { current, freezes } = s;
  const frozen = [...s.frozen_days];
  if (!s.last_day) current = 1;
  else {
    const missed = diffDays(day, s.last_day) - 1;
    if (missed <= 0) current += 1;
    else if (missed <= freezes) {
      freezes -= missed;
      for (let i = 1; i <= missed; i++) frozen.push(addDays(s.last_day, i));
      current += 1;
    } else current = 1;
  }
  if (current > 0 && current % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) freezes += 1;
  return { current, longest: Math.max(s.longest, current), last_day: day, freezes, frozen_days: frozen.slice(-60) };
}

/** Replay practice days from scratch (device preview / tests). */
export function replay(days: Iterable<string>): StreakState {
  return [...new Set(days)].sort().reduce(touch, EMPTY_STATE);
}

/** What the learner sees today (same rule as `public.streak_me`). */
export function view(s: StreakState, today: string, practicedDays: Set<string>): DuoStreak {
  let current = s.current;
  let freezes = s.freezes;
  let lost = 0;
  const frozen = new Set(s.frozen_days);
  const practicedToday = s.last_day === today;
  if (s.last_day && s.last_day < today) {
    const missed = diffDays(today, s.last_day) - 1; // days between the last practice and today
    if (missed > 0) {
      if (missed <= freezes) {
        freezes -= missed; // these freezes are spent (shown as frozen days)
        for (let i = 1; i <= missed; i++) frozen.add(addDays(s.last_day, i));
      } else {
        lost = current;
        current = 0;
      }
    }
  }
  if (!s.last_day) current = 0;
  const monday = addDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
  const calendar: StreakDay[] = [];
  for (let d = addDays(monday, -35); d <= addDays(monday, 6); d = addDays(d, 1)) calendar.push({ day: d, practiced: practicedDays.has(d), frozen: frozen.has(d), future: d > today });
  return {
    today,
    current,
    longest: Math.max(s.longest, current),
    practiced_today: practicedToday,
    freezes,
    at_risk: current > 0 && !practicedToday,
    lost,
    frozen_days: [...frozen].sort(),
    next_milestone: MILESTONES.find((m) => m > current) ?? null,
    calendar,
  };
}

/** A milestone was reached exactly today (celebrate it). */
export function milestoneToday(v: DuoStreak) {
  return v.practiced_today && MILESTONES.includes(v.current) ? v.current : null;
}

/** Reminder copy: urgent but kind — never shaming, never after the learner has practised. */
export function reminderCopy(kind: "practice" | "at_risk", current: number, locale: "en" | "fr", name?: string | null, today = new Date()) {
  const fr = locale === "fr";
  const first = (() => {
    const n = String(name ?? "").trim().split(/\s+/)[0] ?? "";
    return !n || n.includes("@") || /\d{3,}/.test(n) ? "" : n.slice(0, 20);
  })();
  const hi = (s: string) => s.replace("{n}", first ? `, ${first}` : "");
  const seed = Math.floor((today.getTime() - Date.UTC(today.getUTCFullYear(), 0, 0)) / 86_400_000);
  const pick = (l: [string, string][]) => {
    const [title, body] = l[((seed % l.length) + l.length) % l.length];
    return { title: hi(title), body };
  };
  if (kind === "at_risk" && current > 0) {
    const d = `${current} ${fr ? (current > 1 ? "jours" : "jour") : current > 1 ? "days" : "day"}`;
    return pick(
      fr
        ? [
            [`🔥 Votre série de ${d} s’éteint à minuit{n}`, "Une leçon de 3 minutes suffit pour la sauver. Vous y êtes presque ! 💪"],
            [`⏳ Plus que quelques heures{n}`, `${d} d’efforts : ne les laissez pas filer. 3 minutes et c’est sauvé 🔥`],
          ]
        : [
            [`🔥 Your ${d} streak ends at midnight{n}`, "One 3-minute lesson saves it. You’ve got this! 💪"],
            [`⏳ Just a few hours left{n}`, `${d} of effort: don’t let them slip away. 3 minutes and it’s safe 🔥`],
          ],
    );
  }
  if (current > 0) {
    return pick(
      fr
        ? [
            [`🔥 Jour ${current + 1}, c’est maintenant{n} !`, "C’est votre moment français. 5 minutes et votre série continue 🍁"],
            [`🇨🇦 Votre moment français{n}`, `${current} jour${current > 1 ? "s" : ""} de suite ! Chaque soir vous rapproche du NCLC 7 et de votre RP.`],
            [`✨ On garde le rythme{n} ?`, "Une petite séance maintenant, et demain vous serez fier de vous 💙"],
          ]
        : [
            [`🔥 Day ${current + 1} starts now{n}!`, "It’s your French time. 5 minutes and your streak keeps going 🍁"],
            [`🇨🇦 Your French moment{n}`, `${current} day${current > 1 ? "s" : ""} in a row! Every evening brings NCLC 7 and your PR closer.`],
            [`✨ Keep the rhythm{n}?`, "One short session now and tomorrow-you will be proud 💙"],
          ],
    );
  }
  return pick(
    fr
      ? [
          ["⏰ C’est l’heure du français{n}", "Vous avez choisi ce moment pour apprendre. 5 minutes, et votre série commence 🔥"],
          ["🍁 Votre RP commence par 5 minutes{n}", "C’est votre heure. Une petite séance maintenant ?"],
        ]
      : [
          ["⏰ It’s French time{n}", "You picked this moment to learn. 5 minutes and your streak begins 🔥"],
          ["🍁 Your PR starts with 5 minutes{n}", "It’s your time. A short session now?"],
        ],
  );
}
