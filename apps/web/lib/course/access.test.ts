import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_LESSONS, CHECKPOINT_ID, UNITS } from "./content";
import { FREE_LESSONS, guideNeedsPlan, isFreeLesson, LAST_FREE_LESSON, needsPlan, PAID_LESSONS } from "./access";
import type { CourseProgress } from "./engine";

const done = (n: number, passed = false): CourseProgress => ({
  done: Object.fromEntries(ALL_LESSONS.slice(0, n).map((l) => [l.id, { xp: 10, accuracy: 1, at: "2026-12-25" }])),
  checkpoint: passed ? { passed: true, score: 0.9, at: "2026-12-25" } : null,
});

describe("French from zero: 4 free lessons, then a plan", () => {
  it("the free part is exactly the first unit", () => {
    expect(FREE_LESSONS).toBe(4);
    expect(UNITS[0].lessons.map((l) => l.id)).toEqual(ALL_LESSONS.filter((l) => isFreeLesson(l.id)).map((l) => l.id));
    expect(LAST_FREE_LESSON).toBe("u1l4");
    expect(PAID_LESSONS).toBe(ALL_LESSONS.length - 4);
  });
  it("a free learner is stopped at lesson 5 and at the final test", () => {
    for (const l of ALL_LESSONS.slice(0, 4)) expect(needsPlan(done(0), l.id, false)).toBe(false);
    for (const l of ALL_LESSONS.slice(4)) expect(needsPlan(done(4), l.id, false)).toBe(true);
    expect(needsPlan(done(27), CHECKPOINT_ID, false)).toBe(true);
    expect(needsPlan(done(28), CHECKPOINT_ID, false)).toBe(false); // every lesson finished before the limit
  });
  it("a plan opens everything", () => {
    for (const id of [...ALL_LESSONS.map((l) => l.id), CHECKPOINT_ID]) expect(needsPlan(done(0), id, true)).toBe(false);
  });
  it("lessons already finished stay open; only new ones need a plan", () => {
    expect(needsPlan(done(10), ALL_LESSONS[9].id, false)).toBe(false);
    expect(needsPlan(done(10), ALL_LESSONS[10].id, false)).toBe(true);
    expect(needsPlan(done(28, true), CHECKPOINT_ID, false)).toBe(false);
  });
  it("guidebooks follow their unit", () => {
    expect(guideNeedsPlan(done(0), UNITS[0], false)).toBe(false);
    expect(guideNeedsPlan(done(4), UNITS[1], false)).toBe(true);
    expect(guideNeedsPlan(done(5), UNITS[1], false)).toBe(false);
    expect(guideNeedsPlan(done(4), UNITS[1], true)).toBe(false);
  });
  it("the database has the same free lessons", () => {
    const sql = readFileSync(new URL("../../../../supabase/migrations/20261225000100_course_free_lessons.sql", import.meta.url), "utf8");
    const list = /p_lesson = any \(array\[([^\]]+)\]\)/.exec(sql)![1].match(/u\dl\d/g);
    expect(list).toEqual(ALL_LESSONS.slice(0, FREE_LESSONS).map((l) => l.id));
  });
});
