import { describe, expect, it } from "vitest";
import { ALL_LESSONS } from "@/lib/course/content";
import { SEED_MCQ } from "@/lib/mcq/bank";
import { SEED_ITEMS, WRITING_BLUEPRINTS, withItemLimits } from "@/lib/writing/content";
import { SPEAKING_BLUEPRINTS, SPEAKING_SCENARIOS } from "@/lib/speaking/content";
import { BEGINNER_MAX_LEVEL, BEGINNER_SET_SIZE, capForBeginner, practiceProfile } from "./beginner";

const none = { done: {}, checkpoint: null };
const all = { done: Object.fromEntries(ALL_LESSONS.map((l) => [l.id, { xp: 10, accuracy: 1, at: "2026-12-01T00:00:00Z" }])), checkpoint: { passed: true, score: 0.9, at: "2026-12-02T00:00:00Z" } };

describe("beginner practice", () => {
  it("is on for an A1 learner who has not finished the course", () => {
    const p = practiceProfile(1.5, none, true);
    expect(p).toMatchObject({ beginner: true, maxLevel: BEGINNER_MAX_LEVEL, setSize: BEGINNER_SET_SIZE });
    expect(practiceProfile(3, none, false).beginner).toBe(true);
  });
  it("is off once the course is finished, or for A2+ learners (normal level matching)", () => {
    expect(practiceProfile(1.5, all, true)).toMatchObject({ beginner: false, maxLevel: null, setSize: 10 });
    expect(practiceProfile(5, none, false).beginner).toBe(false);
    expect(practiceProfile(3.5, none, true).beginner).toBe(false);
  });
  it("with no level yet, follows the 'starting from zero' choice", () => {
    expect(practiceProfile(null, none, true).beginner).toBe(true);
    expect(practiceProfile(null, none, false).beginner).toBe(false);
  });
  it("caps content at A1 and falls back to the easiest items", () => {
    const items = [{ l: 2 }, { l: 3.5 }, { l: 6 }, { l: 8 }];
    expect(capForBeginner(items, (x) => x.l, 3).map((x) => x.l)).toEqual([2]);
    expect(capForBeginner([{ l: 6 }, { l: 4 }, { l: 9 }], (x) => x.l, 3).map((x) => x.l)).toEqual([4]);
    expect(capForBeginner(items, (x) => x.l, null)).toBe(items);
  });
  it("has enough A1 questions for a beginner set in listening and reading", () => {
    for (const skill of ["listening", "reading"] as const) {
      const a1 = capForBeginner(SEED_MCQ.filter((i) => i.skill === skill && i.status === "live"), (i) => i.level_target, BEGINNER_MAX_LEVEL);
      expect(a1.length).toBeGreaterThanOrEqual(BEGINNER_SET_SIZE * 2);
      expect(Math.max(...a1.map((i) => i.level_target))).toBeLessThanOrEqual(BEGINNER_MAX_LEVEL);
    }
  });
  it("gives every writing format a short A1 prompt with its own word limits", () => {
    for (const bp of WRITING_BLUEPRINTS) {
      const easy = capForBeginner(SEED_ITEMS.filter((i) => i.blueprint_id === bp.id), (i) => i.level_target, BEGINNER_MAX_LEVEL);
      expect(easy.length, bp.id).toBeGreaterThan(0);
      for (const it of easy) {
        const lim = withItemLimits(bp, it);
        expect(lim.min_words, it.id).toBeLessThanOrEqual(30);
        expect(lim.max_words, it.id).toBeLessThanOrEqual(50);
      }
    }
    // exam prompts keep the exam limits
    const exam = SEED_ITEMS.find((i) => i.level_target >= 6)!;
    const bp = WRITING_BLUEPRINTS.find((b) => b.id === exam.blueprint_id)!;
    expect(withItemLimits(bp, exam)).toBe(bp);
  });
  it("every speaking format has a scenario a beginner can get (the easiest one)", () => {
    for (const bp of SPEAKING_BLUEPRINTS) {
      const list = SPEAKING_SCENARIOS.filter((s) => s.blueprint_id === bp.id);
      if (!list.length) continue;
      const easy = capForBeginner(list, (s) => s.level_target, BEGINNER_MAX_LEVEL);
      expect(easy.length).toBeGreaterThan(0);
      expect(Math.min(...easy.map((s) => s.level_target))).toBe(Math.min(...list.map((s) => s.level_target)));
    }
  });
});
