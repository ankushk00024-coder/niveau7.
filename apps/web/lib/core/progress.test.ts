import { describe, expect, it } from "vitest";
import { isMeasured, progressToTarget, startingLevel, weakestOf } from "./progress";

const T = { listening: 7, reading: 7, writing: 7, speaking: 7 };

describe("weakest skill", () => {
  it("is nobody when every skill is level (new account after the level check)", () => {
    expect(weakestOf({ listening: { mean: 3.5 }, reading: { mean: 3.5 }, writing: { mean: 3.5 }, speaking: { mean: 3.5 } }, T)).toBeNull();
  });
  it("is the skill clearly behind the rest", () => {
    expect(weakestOf({ listening: { mean: 4 }, reading: { mean: 5 }, writing: { mean: 5.2 }, speaking: { mean: 4.9 } }, T)).toBe("listening");
  });
  it("moves when the learner improves the old weakest skill", () => {
    expect(weakestOf({ listening: { mean: 6 }, reading: { mean: 5 }, writing: { mean: 5.6 }, speaking: { mean: 5.8 } }, T)).toBe("reading");
  });
  it("is nobody on a near-tie", () => {
    expect(weakestOf({ listening: { mean: 5 }, reading: { mean: 5.1 } }, T)).toBeNull();
  });
  it("is nobody once every skill reaches the target", () => {
    expect(weakestOf({ listening: { mean: 7.2 }, reading: { mean: 8 }, writing: { mean: 7 }, speaking: { mean: 7.5 } }, T)).toBeNull();
  });
});

describe("progress to NCLC 7", () => {
  it("starts empty", () => expect(progressToTarget(3.5, 3.5, 7)).toBe(0));
  it("fills with real progress", () => expect(progressToTarget(3.5, 5.25, 7)).toBeCloseTo(0.5));
  it("is full at the target", () => expect(progressToTarget(3.5, 7.1, 7)).toBe(1));
  it("never goes below zero", () => expect(progressToTarget(4, 3.8, 7)).toBe(0));
  it("starting point = first recorded level of each skill", () => {
    expect(
      startingLevel([
        { skill: "listening", at: "2026-11-01", mean: 3 },
        { skill: "listening", at: "2026-11-10", mean: 5 },
        { skill: "reading", at: "2026-11-02", mean: 4 },
      ]),
    ).toBe(3.5);
  });
});

describe("measured", () => {
  it("the level-check guess is not a measurement", () => {
    expect(isMeasured({ source: "placement" })).toBe(false);
    expect(isMeasured({ source: "rolling" })).toBe(true);
    expect(isMeasured(null)).toBe(false);
  });
});
