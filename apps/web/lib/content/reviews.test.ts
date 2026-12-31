import { describe, expect, it } from "vitest";
import { RATING, REVIEWS } from "./reviews";

describe("public reviews", () => {
  it("shows 3 or 4, first names only, never the team", () => {
    expect(REVIEWS.length).toBeGreaterThanOrEqual(3);
    expect(REVIEWS.length).toBeLessThanOrEqual(4);
    for (const r of REVIEWS) {
      expect(r.name).toMatch(/^\p{Lu}\p{L}+$/u);
      expect(["Jatin", "Ankush", "Parle"]).not.toContain(r.name);
    }
  });
  it("has at least as many ratings as reviews shown", () => {
    expect(RATING.count).toBeGreaterThanOrEqual(REVIEWS.length);
    expect(RATING.average).toBeLessThanOrEqual(5);
  });
});
