import { describe, expect, it } from "vitest";
import { autoReleaseDue, priceFor, refundOnCancel, split, totals, type SessionPay } from "./money";

const now = Date.UTC(2026, 11, 26, 12);
const at = (h: number) => new Date(now + h * 3600_000).toISOString();
const pay = (status: SessionPay["status"], price_cents = 4500, h = -24 * 9) => ({ starts_at: at(h), minutes: 60, pay: { price_cents, commission_pct: 20, status } as SessionPay });

describe("session money", () => {
  it("commission + instructor share always equals the price", () => {
    expect(split(4500, 20)).toEqual({ commission: 900, instructor: 3600 });
    for (let p = 500; p < 9000; p += 37) for (const c of [0, 12.5, 20, 33, 100]) {
      const s = split(p, c);
      expect(s.commission + s.instructor).toBe(p);
    }
  });
  it("prices follow the hourly rate", () => {
    expect(priceFor(4500, 60)).toBe(4500);
    expect(priceFor(4500, 30)).toBe(2300);
    expect(priceFor(4000, 90)).toBe(6000);
  });
  it("refunds: learner until 24 h before, instructor always", () => {
    expect(refundOnCancel({ price_cents: 4500, starts_at: at(24) }, "learner", now)).toBe(4500);
    expect(refundOnCancel({ price_cents: 4500, starts_at: at(23) }, "learner", now)).toBe(0);
    expect(refundOnCancel({ price_cents: 4500, starts_at: at(1) }, "instructor", now)).toBe(4500);
  });
  it("releases 48 h after the end, never with a reported problem", () => {
    expect(autoReleaseDue({ starts_at: at(-49), minutes: 60 }, "held", now)).toBe(true);
    expect(autoReleaseDue({ starts_at: at(-48), minutes: 60 }, "held", now)).toBe(false);
    expect(autoReleaseDue({ starts_at: at(-400), minutes: 60 }, "disputed", now)).toBe(false);
  });
  it("totals", () => {
    const t = totals([pay("awaiting"), pay("held"), pay("released"), pay("released", 1000, -30), pay("paid_out"), pay("refunded"), pay("disputed")], now);
    expect(t).toEqual({ paid: 19000, held: 7200, waiting: 800, ready: 3600, paid_out: 3600, commission: 2000, refunded: 4500 });
  });
});
