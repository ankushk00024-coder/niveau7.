import { describe, expect, it } from "vitest";
import { ALL_LESSONS, LESSON_COUNT, UNITS } from "./content";
import { buildCheckpoint, buildLesson, checkBuilt, checkTyped, courseComplete, lessonState, nextLessonId, norm, spokenScore, tilesOf, xpFor, type CourseProgress } from "./engine";

describe("course content", () => {
  it("has 7 units of 4 lessons with unique ids", () => {
    expect(UNITS).toHaveLength(7);
    expect(LESSON_COUNT).toBe(28);
    expect(new Set(ALL_LESSONS.map((l) => l.id)).size).toBe(28);
    for (const u of UNITS) expect(u.lessons).toHaveLength(4);
  });
  it("every unit has a guidebook and every lesson has items", () => {
    for (const u of UNITS) expect(u.guide.length).toBeGreaterThan(0);
    for (const l of ALL_LESSONS) {
      expect(l.items.length).toBeGreaterThanOrEqual(4);
      expect(new Set(l.items.map((i) => i.fr)).size).toBe(l.items.length);
    }
  });
});

describe("lesson builder", () => {
  it("builds every lesson with valid exercises", () => {
    for (const l of ALL_LESSONS) {
      const ex = buildLesson(l);
      expect(ex.length).toBeGreaterThanOrEqual(8);
      expect(new Set(ex.map((e) => e.key)).size).toBe(ex.length);
      for (const e of ex) {
        if (e.kind === "choose" || e.kind === "listen") {
          expect(e.options.filter((o) => o === e.answer)).toHaveLength(1);
          expect(new Set(e.options).size).toBe(e.options.length);
          expect(e.options.length).toBeGreaterThanOrEqual(2);
        }
        if (e.kind === "build") {
          // the answer can always be made from the tiles
          const pool = [...e.tiles];
          for (const t of tilesOf(e.answer)) {
            const i = pool.findIndex((p) => p === t);
            expect(i, `${l.id}: tile ${t}`).toBeGreaterThanOrEqual(0);
            pool.splice(i, 1);
          }
        }
        if (e.kind === "match") expect(e.pairs.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("is reproducible for the same seed", () => {
    expect(buildLesson(ALL_LESSONS[3], 42)).toEqual(buildLesson(ALL_LESSONS[3], 42));
  });
  it("words lessons introduce every word before testing it", () => {
    const ex = buildLesson(ALL_LESSONS[0]);
    for (const it of ALL_LESSONS[0].items) {
      const intro = ex.findIndex((e) => e.kind === "intro" && e.item.fr === it.fr);
      const test = ex.findIndex((e) => e.kind === "choose" && e.prompt === it.fr);
      expect(intro).toBeGreaterThanOrEqual(0);
      expect(intro).toBeLessThan(test);
    }
  });
  it("checkpoint has 20 questions from the whole course", () => {
    const ex = buildCheckpoint();
    expect(ex).toHaveLength(20);
    expect(ex.some((e) => e.kind === "build")).toBe(true);
  });
});

describe("answer checking", () => {
  it("normalises apostrophes, case, punctuation and hyphens", () => {
    expect(norm("J’ai vingt ans.")).toBe("j'ai vingt ans");
    expect(norm("dix-sept")).toBe(norm("dix sept"));
  });
  it("grades typed answers", () => {
    expect(checkTyped("j'ai vingt ans", "J’ai vingt ans.")).toBe("correct");
    expect(checkTyped("cafe", "café")).toBe("accent");
    expect(checkTyped("bonjuor", "bonjour")).toBe("wrong");
    expect(checkTyped("Je vais au travial", "Je vais au travail.")).toBe("wrong");
    expect(checkTyped("je vais au travai", "Je vais au travail.")).toBe("typo");
    expect(checkTyped("", "oui")).toBe("wrong");
    expect(checkTyped("non", "oui")).toBe("wrong");
  });
  it("checks built sentences in order", () => {
    expect(checkBuilt(["Je", "suis", "fatigué"], "Je suis fatigué.")).toBe(true);
    expect(checkBuilt(["suis", "Je", "fatigué"], "Je suis fatigué.")).toBe(false);
  });
  it("scores spoken answers by words heard", () => {
    expect(spokenScore("bonjour merci", "Bonjour, merci.")).toBe(1);
    expect(spokenScore("je m appelle asha", "Je m’appelle Asha.")).toBe(1);
    expect(spokenScore("bonjour", "Bonjour, comment ça va ?")).toBe(0.25);
  });
});

describe("progress", () => {
  const empty: CourseProgress = { done: {}, checkpoint: null };
  it("unlocks lessons in order", () => {
    expect(nextLessonId(empty)).toBe("u1l1");
    expect(lessonState(empty, "u1l1")).toBe("current");
    expect(lessonState(empty, "u1l2")).toBe("locked");
    const p: CourseProgress = { done: { u1l1: { xp: 10, accuracy: 1, at: "x" } }, checkpoint: null };
    expect(lessonState(p, "u1l1")).toBe("done");
    expect(nextLessonId(p)).toBe("u1l2");
  });
  it("completes only after every lesson and the checkpoint", () => {
    const done = Object.fromEntries(ALL_LESSONS.map((l) => [l.id, { xp: 10, accuracy: 1, at: "x" }]));
    expect(courseComplete({ done, checkpoint: null })).toBe(false);
    expect(courseComplete({ done, checkpoint: { passed: true, score: 0.9, at: "x" } })).toBe(true);
  });
  it("gives a bonus for perfect lessons", () => {
    expect(xpFor(1)).toBe(15);
    expect(xpFor(0.8)).toBe(10);
  });
});

import { withLesson, EMPTY_COURSE } from "@/lib/data/mock-basics";
describe("course progress merge", () => {
  it("keeps the best result and the first completion time; checkpoint needs 80%", () => {
    let p = withLesson(EMPTY_COURSE, "u1l1", { correct: 8, total: 10 }, "2026-12-01T10:00:00Z");
    p = withLesson(p, "u1l1", { correct: 10, total: 10 }, "2026-12-02T10:00:00Z");
    expect(p.done.u1l1).toEqual({ xp: 15, accuracy: 1, at: "2026-12-01T10:00:00Z" });
    expect(withLesson(p, "final", { correct: 15, total: 20 }).checkpoint?.passed).toBe(false);
    expect(withLesson(p, "final", { correct: 16, total: 20 }).checkpoint?.passed).toBe(true);
  });
});

import { buildLesson as _build } from "./engine";
import { ALL_LESSONS as _ALL } from "./content";
describe("distractors", () => {
  it("word lessons never offer single letters as answers", () => {
    for (const l of _ALL.filter((x) => !x.kind || x.kind === "words")) {
      for (const ex of _build(l, 7)) {
        if (ex.kind === "choose" || ex.kind === "listen") {
          for (const o of ex.options) expect(/^[A-Z]$/.test(o), `${l.id}: ${o}`).toBe(false);
          expect(new Set(ex.options).size).toBe(ex.options.length);
        }
      }
    }
  });
});

import { digitsToWords, numberWords, sameMeaning } from "./engine";
import { usablePlace, type LessonPlace } from "./resume";
describe("numbers written as digits by a recogniser or a learner", () => {
  it("matches every number taught in the course", () => {
    const nums = ALL_LESSONS.filter((l) => l.kind === "numbers").flatMap((l) => l.items);
    for (const n of nums) expect(norm(numberWords(Number(n.en)))).toBe(norm(n.fr));
    expect([71, 75, 81, 91, 99].map(numberWords)).toEqual(["soixante et onze", "soixante-quinze", "quatre-vingt-un", "quatre-vingt-onze", "quatre-vingt-dix-neuf"]);
  });
  it("speaking: prices, ages and times count when transcribed as digits", () => {
    expect(digitsToWords("Ça coûte 10 $")).toBe("Ça coûte dix dollars");
    expect(spokenScore("Ça coûte 10 $.", "Ça coûte dix dollars.")).toBe(1);
    expect(spokenScore("Ça coûte 15$", "Ça coûte quinze dollars.")).toBe(1);
    expect(spokenScore("Il est 8 h.", "Il est huit heures.")).toBe(1);
    expect(spokenScore("il est 8h00", "Il est huit heures.")).toBe(1);
    expect(spokenScore("J'ai 20 ans", "J’ai vingt ans.")).toBe(1);
    expect(spokenScore("Ça coûte 12 $", "Ça coûte dix dollars.")).toBeLessThan(1);
  });
  it("typing: digits are understood, a different number is not", () => {
    expect(checkTyped("17", "dix-sept")).toBe("digits");
    expect(checkTyped("16", "dix-sept")).toBe("wrong");
    expect(checkTyped("J’ai 30 ans", "J’ai trente ans.")).toBe("digits");
  });
});
describe("course content: one right answer per question", () => {
  it("no option is a second right answer, no duplicates, over many shuffles", () => {
    const bad = new Set<string>();
    for (let s = 0; s < 25; s++)
      for (const e of [...ALL_LESSONS.flatMap((l) => buildLesson(l, s)), ...buildCheckpoint(s)]) {
        if (e.kind !== "choose" && e.kind !== "listen") continue;
        if (new Set(e.options.map(norm)).size !== e.options.length || !e.options.includes(e.answer) || e.options.length !== 4) bad.add(`${e.key} ${e.options}`);
        if (e.kind === "choose")
          for (const o of e.options) if (o !== e.answer && Number.isNaN(Number(o)) && sameMeaning(o, e.answer)) bad.add(`${e.prompt}: ${e.answer} / ${o}`);
      }
    expect([...bad]).toEqual([]);
  });
});
it("knows which meanings are the same answer", () => {
  expect(sameMeaning("hi", "hello")).toBe(true);
  expect(sameMeaning("salut", "bonjour")).toBe(true);
  expect(sameMeaning("mother", "the mother")).toBe(true);
  expect(sameMeaning("you are (friend)", "you are (polite)")).toBe(false);
  expect(sameMeaning("merci", "bonjour")).toBe(false);
});
describe("lesson place", () => {
  const queue = buildLesson(ALL_LESSONS[0], 1);
  const p: LessonPlace = { id: "u1l1", queue, i: 5, results: [], retried: [], seconds: 30, at: 1000 };
  it("is used only for the same lesson, within 7 days, with a valid position", () => {
    expect(usablePlace(p, "u1l1", 2000)).toBe(p);
    expect(usablePlace(p, "u1l2", 2000)).toBeNull();
    expect(usablePlace(p, "u1l1", 1000 + 8 * 86_400_000)).toBeNull();
    expect(usablePlace({ ...p, i: queue.length }, "u1l1", 2000)).toBeNull();
    expect(usablePlace({ ...p, queue: [{} as never, {} as never], i: 1 }, "u1l1", 2000)).toBeNull();
    expect(usablePlace(null, "u1l1")).toBeNull();
  });
});
