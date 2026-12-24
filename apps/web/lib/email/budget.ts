/**
 * Pacing for reminders on a monthly e-mail package (pure, tested). What is left above the reserve is shared equally over the days until
 * the package renews; e-mails already sent today (codes and payments included) count first, so reminders give way to them.
 * Codes and payment e-mails never ask: they always go.
 */
export interface BudgetInput {
  /** e-mails left in the package now */
  left: number;
  /** e-mails sent today, of every kind */
  sentToday: number;
  /** renewal date from the plan; missing or unreadable = 30 days away */
  renewsAt?: string | null;
  /** never touched by reminders */
  reserve: number;
  now?: number;
}

const DAY = 86_400_000;

export function daysToRenewal(renewsAt: string | null | undefined, now = Date.now()): number {
  const end = renewsAt ? Date.parse(renewsAt) : NaN;
  if (!Number.isFinite(end) || end <= now) return 30;
  return Math.min(31, Math.max(1, Math.ceil((end - now) / DAY)));
}

/** The most e-mails that may have gone out today before reminders stop until tomorrow. */
export function dailyAllowance(i: BudgetInput): number {
  const atStartOfDay = i.left + i.sentToday;
  return Math.max(0, Math.floor((atStartOfDay - i.reserve) / daysToRenewal(i.renewsAt, i.now)));
}

/**
 * How many more reminders may go out now. `share` lets one kind stop earlier (< 1) or later (> 1) than the
 * day's allowance; the reserve is never touched.
 */
export function reminderRoom(i: BudgetInput, share = 1): number {
  return Math.max(0, Math.min(i.left - i.reserve, Math.floor(dailyAllowance(i) * share) - i.sentToday));
}

export function reminderFits(i: BudgetInput): boolean {
  return reminderRoom(i) > 0;
}

/**
 * Streaks that can still be saved are first in line: they may go past the day's allowance by half (never into the reserve), so a day
 * full of other reminders can't stop them. The allowance is worked out again every day, so the month still adds up.
 */
export const STREAK_SHARE = 1.5;
