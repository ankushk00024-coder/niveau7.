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

import { STAGE_START, trackNote, trackPosition } from "./progress";

describe("the line under the goal bar", () => {
  it("says reached only at the target", () => {
    expect(trackNote(3.8, 4)).toEqual({ pct: 93 }); // no stage begins before NCLC 4, but it isn't reached
    expect(trackNote(3.999, 4)).toEqual({ pct: 99 });
    expect(trackNote(7.5, 8)).toEqual({ pct: 93 });
    expect(trackNote(4, 4)).toEqual({ reached: true, pct: 100 });
    expect(trackNote(9, 7)).toEqual({ reached: true, pct: 100 });
  });
  it("names the next stage when one is on the way", () => {
    expect(trackNote(4, 7).next).toEqual({ cefr: "B1", at: 5 });
    expect(trackNote(5.5, 7).next).toEqual({ cefr: "B2", at: 7 });
  });
});
import { isFocusRoute, itemActive, NAV_GROUPS, PHONE_TABS, parentOf, tabFor } from "@/lib/nav";

describe("stage track (A1 → NCLC target)", () => {
  it("places levels and stage lines on a 1 → target scale", () => {
    expect(trackPosition(1, 7)).toBe(0);
    expect(trackPosition(7, 7)).toBe(1);
    expect(trackPosition(9, 7)).toBe(1);
    expect(trackPosition(3, 7)).toBeCloseTo(1 / 3);
    expect(trackPosition(5, 7)).toBeCloseTo(2 / 3);
  });
  it("uses the same boundaries as the CEFR stage names", () => {
    expect(STAGE_START.map((s) => `${s.cefr}@${s.at}`)).toEqual(["A1@1", "A2@3", "B1@5", "B2@7"]);
  });
});

describe("navigation map", () => {
  it("highlights the right tab", () => {
    expect(tabFor("/app")).toBe("/app");
    expect(tabFor("/app/sets/abc")).toBe("/app/train");
    expect(tabFor("/app/tools/crs")).toBe("/app/plan");
    expect(tabFor("/app/me")).toBeNull();
    // teachers have their own tab on phones, lit on their list and on each profile
    expect(PHONE_TABS.map((x) => x.href)).toEqual(["/app", "/app/train", "/app/instructors", "/app/plan", "/app/squad"]);
    expect(tabFor("/app/instructors")).toBe("/app/instructors");
    expect(tabFor("/app/instructors/someone")).toBe("/app/instructors");
  });
  it("treats task screens as focus screens with a sensible Back", () => {
    expect(isFocusRoute("/app/sets/123")).toBe(true);
    expect(isFocusRoute("/app/write/TEF_EE_A")).toBe(true);
    expect(isFocusRoute("/app/speak/session/9")).toBe(true);
    expect(isFocusRoute("/app/listen")).toBe(false);
    expect(isFocusRoute("/app")).toBe(false);
    expect(parentOf("/app/sets/1")).toBe("/app/train");
    expect(parentOf("/app/mock/2")).toBe("/app/mock");
  });
  it("lists every feature once, with EN + FR labels", () => {
    const hrefs = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const h of ["/app/speak", "/app/write", "/app/listen", "/app/read", "/app/mock", "/app/diagnostic", "/app/shadow", "/app/genome", "/app/armour", "/app/story", "/app/duels", "/app/ghost"]) expect(hrefs).toContain(h);
    for (const g of NAV_GROUPS) for (const i of g.items) expect(i.label.en && i.label.fr).toBeTruthy();
    expect(itemActive("/app/write", "/app/attempts/x")).toBe(true);
  });
});
