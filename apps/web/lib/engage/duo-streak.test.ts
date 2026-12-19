import { describe, expect, it } from "vitest";
import { addDays, EMPTY_STATE, localDay, milestoneToday, reminderCopy, replay, touch, view } from "./duo-streak";

const T = "2026-12-10";
const seq = (start: string, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i));

describe("duo streak", () => {
  it("counts consecutive practice days", () => {
    const s = replay(seq("2026-12-01", 5));
    expect(s.current).toBe(5);
    expect(s.longest).toBe(5);
  });
  it("practising twice in a day changes nothing", () => {
    const s = touch(touch(EMPTY_STATE, T), T);
    expect(s.current).toBe(1);
  });
  it("starts with one freeze and uses it on a missed day", () => {
    const s = replay(["2026-12-01", "2026-12-02", "2026-12-04"]);
    expect(s.current).toBe(3);
    expect(s.freezes).toBe(0);
    expect(s.frozen_days).toEqual(["2026-12-03"]);
  });
  it("resets when more days are missed than freezes", () => {
    const s = replay(["2026-12-01", "2026-12-02", "2026-12-05"]);
    expect(s.current).toBe(1);
    expect(s.longest).toBe(2);
  });
  it("earns a freeze every 7 days, up to 2", () => {
    expect(replay(seq("2026-11-01", 7)).freezes).toBe(2);
    expect(replay(seq("2026-11-01", 14)).freezes).toBe(2);
    expect(replay([...seq("2026-11-01", 7), ...seq("2026-11-10", 1)]).freezes).toBe(0); // 2 missed days used both
  });
  it("today never breaks the streak; yesterday missed uses a freeze in the view", () => {
    const s = replay(seq("2026-12-05", 4)); // 5..8
    const v = view(s, "2026-12-09", new Set(seq("2026-12-05", 4)));
    expect(v.current).toBe(4);
    expect(v.at_risk).toBe(true);
    const v2 = view(s, "2026-12-10", new Set());
    expect(v2.current).toBe(4);
    expect(v2.freezes).toBe(s.freezes - 1);
    expect(v2.frozen_days).toContain("2026-12-09");
  });
  it("shows a lost streak once it can't be saved", () => {
    const s = replay(seq("2026-12-01", 3));
    const v = view(s, "2026-12-08", new Set());
    expect(v.current).toBe(0);
    expect(v.lost).toBe(3);
    expect(v.at_risk).toBe(false);
  });
  it("builds a Monday-first calendar and the next milestone", () => {
    const v = view(replay([T]), T, new Set([T]));
    expect(v.calendar).toHaveLength(42);
    expect(new Date(`${v.calendar[0].day}T12:00:00Z`).getUTCDay()).toBe(1);
    expect(v.next_milestone).toBe(3);
    expect(v.practiced_today).toBe(true);
  });
  it("celebrates milestones on the day they are reached", () => {
    const days = seq("2026-12-04", 7);
    const v = view(replay(days), days[6], new Set(days));
    expect(milestoneToday(v)).toBe(7);
  });
  it("uses the learner's own calendar day", () => {
    const at = new Date("2026-12-10T03:30:00Z");
    expect(localDay(at, "America/Toronto")).toBe("2026-12-09");
    expect(localDay(at, "Asia/Kolkata")).toBe("2026-12-10");
  });
  it("writes kind, never shaming, reminders", () => {
    const d1 = new Date(Date.UTC(2026, 11, 19));
    const d2 = new Date(Date.UTC(2026, 11, 20));
    expect(reminderCopy("at_risk", 12, "en", "Asha Rao", d1).title).toMatch(/12 days|left/);
    expect(reminderCopy("at_risk", 12, "en", "Asha Rao", d1).title).not.toBe(reminderCopy("at_risk", 12, "en", "Asha Rao", d2).title);
    expect(reminderCopy("practice", 3, "en", "Asha Rao", d1).title).toContain("Asha");
    expect(reminderCopy("practice", 0, "fr", null, d1).title).not.toContain("{n}");
    for (const d of [d1, d2])
      for (const k of ["practice", "at_risk"] as const)
        for (const l of ["en", "fr"] as const) {
          const c = reminderCopy(k, 5, l, "Asha", d);
          expect(`${c.title} ${c.body}`).not.toMatch(/lazy|fail|shame|disappoint|paresseu|honte|décev/i);
        }
  });
});
