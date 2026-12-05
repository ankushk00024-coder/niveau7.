import { describe, expect, it } from "vitest";
import { hoursPerNclc, MAX_FALL, MAX_RISE, paceLimit, PACE_SLACK } from "./level";

describe("honest pace of the level bar", () => {
  it("one lucky 6-minute listening set can't move A1 to A2", () => {
    const next = paceLimit(1.5, 4.2, 6, "practice");
    expect(next).toBeLessThan(1.55);
    expect(next).toBeGreaterThan(1.5);
  });
  it("progress follows practice time: ~180 h from A1 to A2 at the normal pace, faster learners up to the slack", () => {
    let lvl = 1;
    let hours = 0;
    // a learner who always scores far above their level, 30-minute sessions
    while (lvl < 3 && hours < 1000) {
      lvl = paceLimit(lvl, lvl + 3, 30, "practice");
      hours += 0.5;
    }
    expect(hours).toBeGreaterThanOrEqual((2 * hoursPerNclc(1)) / PACE_SLACK - 1);
    expect(hours).toBeLessThan(2 * hoursPerNclc(1));
  });
  it("never more than one step per set, and a practice exam may move further", () => {
    expect(paceLimit(5, 9, 600, "practice")).toBeCloseTo(5 + MAX_RISE.practice);
    expect(paceLimit(5, 9, 6000, "mock")).toBeCloseTo(5 + MAX_RISE.mock);
    expect(paceLimit(5, 9, 20, "mock")).toBeCloseTo(5 + MAX_RISE.practice); // a short practice exam still counts like a set
  });
  it("the Level test measures freely", () => {
    expect(paceLimit(1.5, 5.5, 10, "diagnostic")).toBe(5.5);
  });
  it("a bad day lowers the level a little, not a lot", () => {
    expect(paceLimit(5, 2, 10, "practice")).toBeCloseTo(5 - MAX_FALL);
    expect(paceLimit(5, 4.9, 10, "practice")).toBeCloseTo(4.9);
  });
});
