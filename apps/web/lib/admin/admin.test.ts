import { describe, expect, it } from "vitest";
import { byModule, currentStreak, dayReport, engagement, engagementFromDays, splitTime } from "./activity";
import { toCsv } from "./csv";
import { durationLabel, fmtDuration, fmtMoney, pct, rangeFor } from "./format";
import type { ResultRow, SessionRow } from "./types";

const S = (day: string, module: SessionRow["module"], seconds: number, at = "09:00"): SessionRow => ({ id: `${day}${module}${at}`, module, day, started_at: `${day}T${at}:00Z`, ended_at: `${day}T${at}:00Z`, seconds });
const R = (day: string, kind: ResultRow["kind"], score: number | null, completed = true): ResultRow => ({ id: `${day}${kind}${score}`, kind, module: "mock", skill: "listening", exam: null, score, correct: null, total: null, duration_s: null, completed, at: `${day}T10:00:00Z`, day });

describe("admin date ranges", () => {
  const now = new Date(2026, 11, 1, 12);
  it("builds inclusive windows", () => {
    expect(rangeFor("today", now)).toEqual({ from: "2026-12-01", to: "2026-12-01" });
    expect(rangeFor("7d", now)).toEqual({ from: "2026-11-25", to: "2026-12-01" });
    expect(rangeFor("30d", now).from).toBe("2026-11-02");
    expect(rangeFor("year", now).from).toBe("2026-01-01");
    expect(rangeFor("custom", now, { from: "2026-10-01", to: "2026-10-31" })).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(rangeFor("custom", now, { from: "2026-11-01", to: "2026-10-01" }).to).toBe("2026-12-01");
  });
  it("formats durations, money and percentages", () => {
    expect(fmtDuration(0)).toBe("0 min");
    expect(fmtDuration(45)).toBe("< 1 min");
    expect(fmtDuration(25 * 60)).toBe("25 min");
    expect(fmtDuration(2 * 3600 + 5 * 60)).toBe("2 h 05");
    expect(fmtMoney(2900, "cad")).toBe("$29");
    expect(fmtMoney(2950, "cad")).toBe("$29.50");
    expect(pct(1, 4)).toBe("25%");
    expect(pct(1, 0)).toBe("—");
    expect(durationLabel(90)).toBe("3 months");
    expect(durationLabel(null)).toBe("Lifetime");
  });
});

describe("learner activity", () => {
  const sessions = [S("2026-12-01", "listening", 1500, "09:00"), S("2026-12-01", "writing", 2400, "10:30"), S("2026-12-01", "listening", 1200, "18:00"), S("2026-11-30", "mock", 3600)];
  const results = [R("2026-12-01", "practice", 6), R("2026-12-01", "exam", 6.5), R("2026-12-01", "practice", null, false), R("2026-11-30", "exam", 6)];
  it("builds the daily report", () => {
    const d = dayReport("2026-12-01", sessions, results);
    expect(d.seconds).toBe(5100);
    expect(d.sessions.map((s) => s.module)).toEqual(["listening", "writing", "listening"]);
    expect(d.modules[0]).toEqual({ module: "listening", seconds: 2700, sessions: 2 });
    expect(d.completed).toBe(2);
    expect(d.exams).toBe(1);
  });
  it("groups by module and splits study / exam time", () => {
    expect(byModule(sessions).map((m) => m.module)).toEqual(["mock", "listening", "writing"]);
    expect(splitTime(sessions)).toEqual({ study: 8700, exam: 3600, other: 0 });
  });
  it("counts the current streak (today or ending yesterday)", () => {
    const days = [{ day: "2026-11-28", seconds: 100 }, { day: "2026-11-29", seconds: 100 }, { day: "2026-11-30", seconds: 100 }];
    expect(currentStreak(days, "2026-12-01")).toBe(3);
    expect(currentStreak([...days, { day: "2026-12-01", seconds: 60 }], "2026-12-01")).toBe(4);
    expect(currentStreak(days, "2026-12-03")).toBe(0);
  });
});

describe("engagement level", () => {
  it("is transparent and rule-based", () => {
    expect(engagement({ activeDays14: 10, minutes7: 200, daysSinceLast: 0 }).level).toBe("high");
    expect(engagement({ activeDays14: 4, minutes7: 20, daysSinceLast: 1 }).level).toBe("moderate");
    expect(engagement({ activeDays14: 1, minutes7: 10, daysSinceLast: 5 }).level).toBe("low");
    expect(engagement({ activeDays14: 0, minutes7: 0, daysSinceLast: 20 }).level).toBe("inactive");
    expect(engagement({ activeDays14: 0, minutes7: 0, daysSinceLast: null }).level).toBe("inactive");
    expect(engagement({ activeDays14: 4, minutes7: 20, daysSinceLast: 1 }).reasons.length).toBeGreaterThan(2);
  });
  it("derives the numbers from daily totals", () => {
    const days = Array.from({ length: 10 }, (_, i) => ({ day: `2026-11-${String(22 + i > 30 ? 30 : 22 + i).padStart(2, "0")}`, seconds: 1800 }));
    const e = engagementFromDays(days, "2026-12-01", "2026-12-01T08:00:00Z", Date.parse("2026-12-01T12:00:00Z"));
    expect(["high", "moderate"]).toContain(e.level);
  });
});

describe("csv export", () => {
  it("quotes and neutralises formulas", () => {
    const csv = toCsv([{ a: "x,y", b: 2 }, { a: "=SUM(A1)", b: null }], ["a", "b"]);
    expect(csv).toBe('a,b\r\n"x,y",2\r\n\'=SUM(A1),');
  });
});
