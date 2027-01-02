import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hoursThisYear, lineStops } from "./plan";
import { FRENCH, SAY, WORDS } from "./script";
import LEVELS from "./voice-levels.json";

describe("onboarding", () => {
  it("stops rise in level and time, and end at the goal", () => {
    for (const cur of [1.5, 3, 5, 6.5]) for (const target of [5, 7, 9]) {
      const s = lineStops(cur, target, 5);
      expect(s.at(-1)).toMatchObject({ nclc: target, goal: true });
      for (let i = 1; i < s.length; i++) {
        expect(s[i].nclc).toBeGreaterThan(s[i - 1].nclc);
        expect(s[i].weeks).toBeGreaterThanOrEqual(s[i - 1].weeks);
      }
    }
    expect(lineStops(7.5, 7, 5)).toEqual([expect.objectContaining({ weeks: 0 })]);
  });
  it("more hours arrive sooner, and the year adds up", () => {
    expect(lineStops(1.5, 7, 10).at(-1)!.weeks).toBeLessThan(lineStops(1.5, 7, 3).at(-1)!.weeks);
    expect(hoursThisYear(5)).toBe(260);
  });
  it("a beginner really has met five French words by the level question", () => {
    const before = ["hello", "name_r", "goal_pr", "exam_r", "win"].map((k) => SAY[k as keyof typeof SAY]).join(" ");
    expect(WORDS.filter(([w]) => before.includes(w))).toHaveLength(5);
  });
  it("every taught word is said, and every line has its recording", () => {
    const all = Object.values(SAY).join(" ");
    for (const [w] of WORDS) expect(all.match(FRENCH)).toContain(w);
    for (const id of Object.keys(SAY)) {
      expect(existsSync(`public/audio/onboarding/${id}.mp3`), id).toBe(true);
      expect((LEVELS as Record<string, { d: number }>)[id]?.d, id).toBeGreaterThan(0.4);
    }
  });
});
