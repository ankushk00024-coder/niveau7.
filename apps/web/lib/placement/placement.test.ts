import { describe, expect, it } from "vitest";
import { MAX_QUESTIONS, PLACEMENT, STAGES, nextQuestion, questionsToAsk, scorePlacement, type Answers } from "./check";
import { weeksToTarget } from "@/lib/ml/forecast";
import { examMonthIso, monthOptions } from "@/lib/goals";

const ans = (pattern: boolean[]): Answers => Object.fromEntries(pattern.map((ok, i) => [PLACEMENT[i].id, ok ? PLACEMENT[i].answer : -1]));

describe("quick level check (6–7 questions)", () => {
  it("has 7 questions rising A1, A1, A2, A2, B1, B1, B2 with valid answers", () => {
    expect(PLACEMENT.map((q) => q.stage)).toEqual(["A1", "A1", "A2", "A2", "B1", "B1", "B2"]);
    for (const q of PLACEMENT) expect(q.answer).toBeLessThan(q.options.length);
    expect(STAGES).toEqual(["A1", "A2", "B1", "B2"]);
  });
  it("starts with the easiest question", () => expect(nextQuestion({})!.stage).toBe("A1"));
  it("stops at 6 when 4 or fewer are right", () => {
    const a = ans([true, true, true, true, false, false]);
    expect(nextQuestion(a)).toBeNull();
    expect(questionsToAsk(a)).toHaveLength(6);
    expect(scorePlacement(a)).toMatchObject({ answered: 6, correct: 4, cefr: "B1" });
  });
  it("a beginner who misses most stops at 6 questions → A1", () => {
    const r = scorePlacement(ans([true, false, false, false, false, false]));
    expect(r).toMatchObject({ cefr: "A1", answered: 6, passed: 0 });
  });
  it("more than 4 right unlocks the 7th question, never more than 7", () => {
    const five = ans([true, true, true, true, true, false]);
    expect(nextQuestion(five)!.id).toBe("b2-1");
    const all = ans([true, true, true, true, true, true, true]);
    expect(nextQuestion(all)).toBeNull();
    expect(questionsToAsk(all)).toHaveLength(MAX_QUESTIONS);
    expect(scorePlacement(all)).toMatchObject({ cefr: "B2", nclc: 7.5, answered: 7, correct: 7 });
    expect(scorePlacement(ans([true, true, true, true, true, false, false]))).toMatchObject({ cefr: "B1", answered: 7 });
  });
  it("2–3 right → A2", () => {
    expect(scorePlacement(ans([true, true, false, false, false, false])).cefr).toBe("A2");
    expect(scorePlacement(ans([true, true, true, false, false, false])).cefr).toBe("A2");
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

import { orderByLevel, overallLevel, pickIndexForLevel, pressureForLevel, MAX_STRETCH } from "@/lib/core/level";
import { SEED_ITEMS } from "@/lib/writing/content";
import { SPEAKING_SCENARIOS } from "@/lib/speaking/content";
import { SEED_MCQ } from "@/lib/mcq/bank";
import { STUDIO_SENTENCES } from "@/lib/shadow/phonemes";

describe("level-matched content (no level hike)", () => {
  const items = [{ l: 8 }, { l: 2 }, { l: 4 }, { l: 6 }, { l: 3 }];
  it("orders by closeness within reach, harder content last", () => {
    expect(orderByLevel(items, (x) => x.l, 2.5).map((x) => x.l)).toEqual([2, 3, 4, 6, 8].filter((l) => l <= 2.5 + MAX_STRETCH).concat([4, 6, 8]));
  });
  it("a beginner is never served content more than one level above", () => {
    for (let i = 0; i < 50; i++) expect(items[pickIndexForLevel(items, (x) => x.l, 2)].l).toBeLessThanOrEqual(2 + MAX_STRETCH);
  });
  it("a strong learner gets the hard content", () => {
    for (let i = 0; i < 50; i++) expect(items[pickIndexForLevel(items, (x) => x.l, 8)].l).toBeGreaterThanOrEqual(6);
  });
  it("gentler examiner for beginners", () => {
    expect(pressureForLevel(1.5)).toBe(1);
    expect(pressureForLevel(7.5)).toBe(4);
  });
  it("overall level = mean of skills, else the level check", () => {
    expect(overallLevel([{ nclc_mean: 4 }, { nclc_mean: 6 }], 2)).toBe(5);
    expect(overallLevel([], 3.5)).toBe(3.5);
    expect(overallLevel(null, null)).toBeNull();
  });
  it("there is beginner content everywhere (A1/A2)", () => {
    expect(SEED_MCQ.filter((q) => q.skill === "listening" && q.level_target <= 3.5).length).toBeGreaterThanOrEqual(6);
    expect(SEED_MCQ.filter((q) => q.skill === "reading" && q.level_target <= 3.5).length).toBeGreaterThanOrEqual(6);
    expect(STUDIO_SENTENCES.filter((s) => s.level <= 3).length).toBeGreaterThanOrEqual(5);
    expect(SEED_ITEMS.filter((i) => i.level_target <= 4).length).toBeGreaterThanOrEqual(3);
    expect(SPEAKING_SCENARIOS.filter((s) => s.level_target <= 4).length).toBeGreaterThanOrEqual(2);
  });
});
