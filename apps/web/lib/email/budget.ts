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

export function reminderFits(i: BudgetInput): boolean {
  return i.left > i.reserve && i.sentToday < dailyAllowance(i);
}
