import { describe, expect, it } from "vitest";
import { ADVENT, daysToChristmas, doorOpen, inSeason, readList, SNOW_WORDS, todaysDoor, decorFor } from "./christmas";

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe("Christmas season", () => {
  it("runs 1 Dec – 6 Jan", () => {
    expect(inSeason(d(2026, 11, 30))).toBe(false);
    expect(inSeason(d(2026, 12, 1))).toBe(true);
    expect(inSeason(d(2026, 12, 31))).toBe(true);
    expect(inSeason(d(2027, 1, 6))).toBe(true);
    expect(inSeason(d(2027, 1, 7))).toBe(false);
  });
  it("counts down to the 25th", () => {
    expect(daysToChristmas(d(2026, 12, 18))).toBe(7);
    expect(daysToChristmas(d(2026, 12, 25))).toBe(0);
    expect(daysToChristmas(d(2027, 1, 2))).toBeNull();
  });
  it("opens doors on their day, all of them in January", () => {
    expect(doorOpen(18, d(2026, 12, 18))).toBe(true);
    expect(doorOpen(19, d(2026, 12, 18))).toBe(false);
    expect(doorOpen(24, d(2027, 1, 3))).toBe(true);
    expect(doorOpen(1, d(2027, 1, 8))).toBe(false);
    expect(doorOpen(25, d(2026, 12, 25))).toBe(false);
    expect(todaysDoor(d(2026, 12, 18))).toBe(18);
    expect(todaysDoor(d(2026, 12, 26))).toBeNull();
  });
  it("has 24 complete bilingual doors, in order", () => {
    expect(ADVENT.map((a) => a.day)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    for (const a of ADVENT) {
      expect(a.word && a.en && a.emoji && a.example && a.exampleEn && a.note.en && a.note.fr, `door ${a.day}`).toBeTruthy();
    }
  });
  it("snow words have unique ids", () => {
    expect(new Set(SNOW_WORDS.map((w) => w.id)).size).toBe(SNOW_WORDS.length);
  });
  it("reads stored lists safely", () => {
    expect(readList(null)).toEqual([]);
    expect(readList("not json")).toEqual([]);
    expect(readList('["a",3,{"x":1}]')).toEqual(["a", "3"]);
  });
});

describe("decorations never get in the way", () => {
  it("sign-up steps: light snow only, no lights over the progress bar, no button over Back", () => {
    expect(decorFor("/onboarding", false)).toEqual({ none: false, calm: true, lights: false, button: false });
  });
  it("task screens are calm without the button; ordinary pages have everything", () => {
    expect(decorFor("/app/sets/1", true)).toEqual({ none: false, calm: true, lights: true, button: false });
    expect(decorFor("/admin/users", false)).toEqual({ none: false, calm: true, lights: true, button: true });
    expect(decorFor("/app", false)).toEqual({ none: false, calm: false, lights: true, button: true });
  });
  it("a teacher’s own pages have no moving decoration; the public Teach page keeps it", () => {
    for (const p of ["/teach/dashboard", "/teach/sign-in", "/teach/account"]) expect(decorFor(p, false).none).toBe(true);
    expect(decorFor("/teach", false).none).toBe(false);
  });
});
