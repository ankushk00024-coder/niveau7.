/**
 * Money rules for instructor sessions (pure, tested). The learner pays Parlé 7; the money is held until the session is done,
 * then Parlé 7 keeps its commission and the rest goes to the instructor. All amounts are whole cents (CAD).
 *
 *   awaiting → held → released → paid_out
 *                └→ disputed → released | refunded
 *                └→ refunded (cancelled)
 */
export type PayStatus = "awaiting" | "held" | "released" | "paid_out" | "refunded" | "disputed";
export interface SessionPay {
  price_cents: number;
  commission_pct: number;
  status: PayStatus;
  paid_at?: string | null;
  released_at?: string | null;
  refund_cents?: number;
  problem?: string | null;
}
/** What a learner (and the instructor) can do with a session card. */
export type SessionAction = "pay" | "cancel" | "confirm" | "report" | "done" | "accept" | "came" | "missed" | "undo";

export const DEFAULT_COMMISSION_PCT = 10; // agreed with the team; can be changed in Admin → Instructors → Payments
export const FREE_CANCEL_HOURS = 24;
export const AUTO_RELEASE_HOURS = 48;
export const MIN_PRICE_CENTS = 500;
export const MAX_PRICE_CENTS = 300_000; // a course of many sessions is paid at once
/** Teachers are paid by hand on these days of the month, for sessions that ended at least PAYOUT_WAIT_DAYS before. */
export const PAYOUT_DAYS = [1, 15] as const;
export const PAYOUT_WAIT_DAYS = 7;
/** Hosting: first month free, then monthly. The first teachers to publish never pay it. */
export const HOSTING_CENTS = 1900;
export const FOUNDING_TEACHERS = 5;
export const HOSTING_REMIND_DAYS = 7; // before the first charge
export const HOSTING_GRACE_DAYS = 7; // after the due date, then the profile is hidden (never deleted)

const H = 3600_000;

/** Price split. Commission is rounded to the cent and the instructor gets the remainder, so the two always add up. */
export function split(priceCents: number, pct: number): { commission: number; instructor: number } {
  const p = Math.max(0, Math.round(priceCents));
  const commission = Math.round((p * Math.min(100, Math.max(0, pct))) / 100);
  return { commission, instructor: p - commission };
}

/** Price of a session from the hourly rate, rounded to a whole dollar. */
export const priceFor = (hourlyCents: number, minutes: number) => Math.round((hourlyCents * minutes) / 60 / 100) * 100;

/** Refund when someone cancels a paid session: the instructor always means a full refund; a learner until 24 h before. */
export function refundOnCancel(s: { price_cents: number; starts_at: string }, by: "learner" | "instructor", now = Date.now()): number {
  if (by === "instructor") return s.price_cents;
  return new Date(s.starts_at).getTime() - now >= FREE_CANCEL_HOURS * H ? s.price_cents : 0;
}

/** Held money goes to the instructor by itself 48 h after the session ended, unless the learner reported a problem. */
export function autoReleaseDue(s: { starts_at: string; minutes: number }, status: PayStatus, now = Date.now()): boolean {
  return status === "held" && now >= new Date(s.starts_at).getTime() + s.minutes * 60_000 + AUTO_RELEASE_HOURS * H;
}

export function money(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** The next payout day, today included (UTC dates). */
export function nextPayout(now = Date.now()): string {
  const d = new Date(now);
  for (let i = 0; ; i++) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + i));
    if ((PAYOUT_DAYS as readonly number[]).includes(x.getUTCDate())) return x.toISOString().slice(0, 10);
  }
}
/** Released money joins a payout once the session has been over for a week (time for a refund or a problem to surface). */
export const payoutDue = (r: { starts_at: string; minutes: number; pay: SessionPay }, now = Date.now()) =>
  r.pay.status === "released" && now >= new Date(r.starts_at).getTime() + r.minutes * 60_000 + PAYOUT_WAIT_DAYS * 24 * H;

export type Hosting = { kind: "none" } | { kind: "founder" } | { kind: "free" | "paid"; until: string } | { kind: "due"; since: string; hidden: boolean };
export function hostingOf(i: { published_at: string | null; founder?: boolean; hosting_paid_until?: string | null }, now = Date.now()): Hosting {
  if (!i.published_at) return { kind: "none" };
  if (i.founder) return { kind: "founder" };
  const free = addMonth(i.published_at);
  const until = i.hosting_paid_until && i.hosting_paid_until > free ? i.hosting_paid_until : free;
  if (now < new Date(until).getTime()) return { kind: until === free ? "free" : "paid", until };
  return { kind: "due", since: until, hidden: now >= new Date(until).getTime() + HOSTING_GRACE_DAYS * 24 * H };
}
/** One month later, same day (31 January → 28 or 29 February). */
export function addMonth(iso: string): string {
  const d = new Date(iso);
  const day = d.getUTCDate();
  const n = new Date(d);
  n.setUTCDate(1);
  n.setUTCMonth(n.getUTCMonth() + 1);
  n.setUTCDate(Math.min(day, new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 0)).getUTCDate()));
  return n.toISOString();
}

/** When month n+1 of a course starts, counted from its first session (31 January → 28 February → 31 March). */
export function monthStart(first: string, n: number): string {
  const d = new Date(first);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)).getUTCDate();
  const m = new Date(d);
  m.setUTCDate(1);
  m.setUTCMonth(d.getUTCMonth() + n);
  m.setUTCDate(Math.min(d.getUTCDate(), last));
  return m.toISOString();
}

/** A service of several sessions (or months) is paid at once and handed over session by session; the parts always add up to the price. */
export const nextShare = (leftCents: number, sessionsLeft: number) => (sessionsLeft <= 1 ? leftCents : Math.round(leftCents / sessionsLeft));

export interface MoneyRow {
  id: string;
  instructor_id: string;
  instructor: string;
  learner: string;
  title: string;
  starts_at: string;
  minutes: number;
  pay: SessionPay;
  /** Paid for, but these sessions of the service aren't scheduled yet. */
  unscheduled?: number;
  /** A course sold by the month: which month this is, and how many there are ("unscheduled" = months that haven't started). */
  month?: number;
  months?: number;
}
export const monthOf = (r: { month?: number; months?: number }, fr: boolean) => (r.month && r.months ? (fr ? `Mois ${r.month} sur ${r.months}` : `Month ${r.month} of ${r.months}`) : null);
export interface MoneyTotals {
  paid: number; // learners paid, after refunds
  held: number; // instructors' share still on hold (including reported problems)
  waiting: number; // session done, less than a week ago
  ready: number; // instructors' share ready for the next payout
  paid_out: number;
  commission: number; // Parlé 7's share of released money
  refunded: number;
}
export function totals(rows: { starts_at: string; minutes: number; pay: SessionPay }[], now = Date.now()): MoneyTotals {
  const t: MoneyTotals = { paid: 0, held: 0, waiting: 0, ready: 0, paid_out: 0, commission: 0, refunded: 0 };
  for (const r of rows) {
    const { pay } = r;
    const s = split(pay.price_cents, pay.commission_pct);
    if (pay.status === "awaiting") continue;
    if (pay.status === "refunded") {
      t.refunded += pay.refund_cents ?? pay.price_cents;
      continue;
    }
    t.paid += pay.price_cents;
    if (pay.status === "held" || pay.status === "disputed") t.held += s.instructor;
    else {
      t.commission += s.commission;
      if (pay.status === "released") t[payoutDue(r, now) ? "ready" : "waiting"] += s.instructor;
      else t.paid_out += s.instructor;
    }
  }
  return t;
}
