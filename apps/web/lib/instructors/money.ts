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
export type SessionAction = "pay" | "cancel" | "confirm" | "report" | "done" | "accept";

export const DEFAULT_COMMISSION_PCT = 20; // proposal, the team sets it in Admin → Instructors → Payments
export const FREE_CANCEL_HOURS = 24;
export const AUTO_RELEASE_HOURS = 48;
export const MIN_PRICE_CENTS = 500;
export const MAX_PRICE_CENTS = 50_000;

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

export interface MoneyRow {
  id: string;
  instructor_id: string;
  instructor: string;
  learner: string;
  title: string;
  starts_at: string;
  pay: SessionPay;
}
export interface MoneyTotals {
  paid: number; // learners paid, after refunds
  held: number; // instructors' share still on hold (including reported problems)
  ready: number; // instructors' share ready to pay out
  paid_out: number;
  commission: number; // Parlé 7's share of released money
  refunded: number;
}
export function totals(rows: { pay: SessionPay }[]): MoneyTotals {
  const t: MoneyTotals = { paid: 0, held: 0, ready: 0, paid_out: 0, commission: 0, refunded: 0 };
  for (const { pay } of rows) {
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
      if (pay.status === "released") t.ready += s.instructor;
      else t.paid_out += s.instructor;
    }
  }
  return t;
}
