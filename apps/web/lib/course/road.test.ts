import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "./content";
import { fillPlan, filledSegments, roadSegments } from "./road";

const done = (n: number) => ({ done: Object.fromEntries(ALL_LESSONS.slice(0, n).map((l) => [l.id, { xp: 10, accuracy: 1, at: "2026-12-01T00:00:00Z" }])), checkpoint: null });

describe("course road", () => {
  it("draws one curved segment between each pair of stops", () => {
    const segs = roadSegments([{ x: 0, y: 0 }, { x: 50, y: 100 }, { x: 0, y: 200 }]);
    expect(segs).toHaveLength(2);
    expect(segs[0]).toBe("M 0 0 C 0 50, 50 50, 50 100");
    expect(roadSegments([{ x: 1, y: 1 }])).toEqual([]);
  });
  it("fills up to the lesson the learner is on", () => {
    expect(filledSegments(done(0))).toBe(0);
    expect(filledSegments(done(1))).toBe(1);
    expect(filledSegments(done(5))).toBe(5);
    // every lesson done: the road reaches the trophy (last stop)
    expect(filledSegments(done(ALL_LESSONS.length))).toBe(ALL_LESSONS.length);
  });
  it("only animates the part that is new since the last visit", () => {
    expect(fillPlan(3, 2)).toEqual({ instant: 2, animate: 1 });
    expect(fillPlan(3, null)).toEqual({ instant: 3, animate: 0 }); // first visit: no replay of old progress
    expect(fillPlan(2, 9)).toEqual({ instant: 2, animate: 0 }); // other account on this device
    expect(fillPlan(4, 0)).toEqual({ instant: 0, animate: 4 });
  });
});
