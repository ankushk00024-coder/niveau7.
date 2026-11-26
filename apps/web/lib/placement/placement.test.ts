import { describe, expect, it } from "vitest";
import { PLACEMENT, STAGES, nextQuestion, questionsToAsk, scorePlacement, type Answers } from "./check";
import { weeksToTarget } from "@/lib/ml/forecast";
import { examMonthIso, monthOptions } from "@/lib/goals";

const right = (stage: string, n = 3): Answers => Object.fromEntries(PLACEMENT.filter((q) => q.stage === stage).map((q, i) => [q.id, i < n ? q.answer : -1]));

describe("quick level check", () => {
  it("has 3 questions per stage, rising A1 → B2, with valid answers", () => {
    for (const st of STAGES) expect(PLACEMENT.filter((q) => q.stage === st)).toHaveLength(3);
    for (const q of PLACEMENT) expect(q.answer).toBeLessThan(q.options.length);
    expect(PLACEMENT.map((q) => q.stage)).toEqual(["A1", "A1", "A1", "A2", "A2", "A2", "B1", "B1", "B1", "B2", "B2", "B2"]);
  });
  it("starts with the easiest question", () => expect(nextQuestion({})!.stage).toBe("A1"));
  it("a beginner who misses A1 stops after 3 questions and never sees harder ones", () => {
    const a = right("A1", 0);
    expect(nextQuestion(a)).toBeNull();
    expect(questionsToAsk(a).every((q) => q.stage === "A1")).toBe(true);
    const r = scorePlacement(a);
    expect(r).toMatchObject({ cefr: "A1", answered: 3, passed: 0 });
    expect(r.nclc).toBeLessThan(3);
  });
  it("moves up a stage only after 2 of 3 right", () => {
    expect(nextQuestion(right("A1", 2))!.stage).toBe("A2");
    expect(nextQuestion({ ...right("A1"), ...right("A2", 1) })).toBeNull();
    expect(scorePlacement({ ...right("A1"), ...right("A2", 1) })).toMatchObject({ cefr: "A2", passed: 1, nclc: 3.5 });
  });
  it("all right → B2, 12 questions", () => {
    const all = { ...right("A1"), ...right("A2"), ...right("B1"), ...right("B2") };
    expect(nextQuestion(all)).toBeNull();
    expect(scorePlacement(all)).toMatchObject({ cefr: "B2", answered: 12, correct: 12, nclc: 7.5 });
  });
  it("B1 learner lands around NCLC 6", () => {
    const r = scorePlacement({ ...right("A1"), ...right("A2"), ...right("B1", 2), ...right("B2", 0) });
    expect(r.cefr).toBe("B1");
    expect(r.nclc).toBe(6);
  });
});

describe("forecast realism", () => {
  it("a skill half a level from target is weeks of work, not days", () => {
    expect(weeksToTarget(6.5, 7, 5, 0.25)).toBeGreaterThanOrEqual(8);
  });
  it("lower start → longer; more hours → shorter", () => {
    expect(weeksToTarget(5, 7, 5, 0.25)).toBeGreaterThan(weeksToTarget(6.5, 7, 5, 0.25));
    expect(weeksToTarget(5, 7, 10, 0.25)).toBeLessThan(weeksToTarget(5, 7, 5, 0.25));
  });
});

describe("exam month", () => {
  it("stores the first of the month and offers 24 months from this one", () => {
    expect(examMonthIso(2027, 5)).toBe("2027-05-01");
    const opts = monthOptions(new Date(Date.UTC(2026, 10, 26)));
    expect(opts).toHaveLength(24);
    expect(opts[0]).toBe("2026-11-01");
    expect(opts[23]).toBe("2028-10-01");
  });
});
