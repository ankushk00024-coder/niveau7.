import { describe, expect, it } from "vitest";
import { dailyAllowance, daysToRenewal, reminderFits, reminderRoom, STREAK_SHARE } from "./budget";

const now = Date.parse("2026-12-24T12:00:00Z");
const base = { reserve: 1000, renewsAt: "2027-01-24", now };

describe("monthly e-mail pacing", () => {
  it("shares what is above the reserve over the days left", () => {
    expect(daysToRenewal("2027-01-24", now)).toBe(31);
    expect(dailyAllowance({ ...base, left: 5000, sentToday: 0 })).toBe(129);
  });
  it("does not shrink today's allowance as today's mail goes out", () => {
    expect(dailyAllowance({ ...base, left: 4900, sentToday: 100 })).toBe(129);
    expect(reminderFits({ ...base, left: 4900, sentToday: 100 })).toBe(true);
    expect(reminderFits({ ...base, left: 4871, sentToday: 129 })).toBe(false);
  });
  it("never touches the reserve, even on the last day", () => {
    expect(reminderFits({ ...base, renewsAt: "2026-12-25", left: 1000, sentToday: 0 })).toBe(false);
    expect(reminderFits({ ...base, renewsAt: "2026-12-25", left: 1400, sentToday: 0 })).toBe(true);
  });
  it("assumes a month when the renewal date is missing, unreadable or past", () => {
    for (const d of [null, undefined, "soon", "2026-12-01"]) expect(daysToRenewal(d, now)).toBe(30);
  });
  it("a whole month of heavy demand stays inside the package", () => {
    let left = 5000;
    for (let d = 0; d < 31; d++) {
      const day = now + d * 86_400_000;
      let sent = 0;
      while (sent < 400 && reminderFits({ ...base, left, sentToday: sent, now: day })) { sent++; left--; }
    }
    expect(left).toBeGreaterThanOrEqual(1000);
    expect(left).toBeLessThan(1100);
  });
  it("streak e-mails still go when the other reminders have used the day, never into the reserve", () => {
    expect(reminderRoom({ ...base, left: 4871, sentToday: 129 })).toBe(0);
    expect(reminderRoom({ ...base, left: 4871, sentToday: 129 }, STREAK_SHARE)).toBe(64);
    expect(reminderRoom({ ...base, left: 1010, sentToday: 129 }, STREAK_SHARE)).toBeLessThanOrEqual(10);
    expect(reminderRoom({ ...base, left: 1000, sentToday: 0 }, STREAK_SHARE)).toBe(0);
  });
});
