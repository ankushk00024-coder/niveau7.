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
 * How many more reminders may go out now. `share` < 1 stops one kind early in the day so the others still get their part: the day (UTC)
 * starts with the evening streak reminders in Canada, which would otherwise use all of it before the daytime e-mails.
 */
export function reminderRoom(i: BudgetInput, share = 1): number {
  return Math.max(0, Math.min(i.left - i.reserve, Math.floor(dailyAllowance(i) * share) - i.sentToday));
}

export function reminderFits(i: BudgetInput): boolean {
  return reminderRoom(i) > 0;
}

/** Daily streak e-mails go every third day per learner (a third of them each day); the phone notification stays daily. */
export function emailDay(email: string, day: string): boolean {
  let h = 0;
  for (const c of email.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h + Math.floor(Date.parse(`${day}T00:00:00Z`) / DAY)) % 3 === 0;
}
