import { describe, expect, it } from "vitest";
import { ALL_WORDS, DECKS, WORDS_BY_ID } from "./content";
import { bare, buildSession, deckStats, decksForLevel, dueWords, gradeSession, indefinite, nextNew, wordOfDay, wordsOf, wordStatus, type VocabCards } from "./engine";

describe("vocabulary content", () => {
  it("has unique ids, a picture, an example and an article for every noun", () => {
    expect(new Set(ALL_WORDS.map((w) => w.id)).size).toBe(ALL_WORDS.length);
    expect(ALL_WORDS.length).toBeGreaterThanOrEqual(180);
    for (const w of ALL_WORDS) {
      expect(w.emoji.length, w.id).toBeGreaterThan(0);
      expect(w.ex.fr.length, w.id).toBeGreaterThan(3);
      if (w.gender === "m" || w.gender === "f") expect(/^(le |la |l’)/.test(w.fr), w.id).toBe(true);
      if (w.gender === "pl") expect(w.fr.startsWith("les "), w.id).toBe(true);
    }
  });
  it("decks have at least 10 words and pictures are distinct inside a deck", () => {
    for (const d of DECKS) {
      expect(d.words.length, d.id).toBeGreaterThanOrEqual(10);
      expect(new Set(d.words.map((w) => w.emoji)).size, d.id).toBe(d.words.length);
    }
  });
  it("articles: bare word, un / une", () => {
    expect(bare("l’eau")).toBe("eau");
    expect(bare("la pomme")).toBe("pomme");
    expect(indefinite(WORDS_BY_ID.get("food.apple")!)).toBe("une");
    expect(indefinite(WORDS_BY_ID.get("food.bread")!)).toBe("un");
  });
});

describe("vocabulary sessions", () => {
  const deck = DECKS[0];
  it("learn: an intro card per new word, then games; every word is tested", () => {
    const words = nextNew(deck, {});
    expect(words).toHaveLength(6);
    const ex = buildSession({ mode: "learn", words, seed: 7 });
    expect(ex.filter((e) => e.kind === "intro")).toHaveLength(6);
    const tested = new Set(ex.flatMap((e) => wordsOf(e.key)));
    for (const w of words) expect(tested.has(w.id), w.id).toBe(true);
    // a picture game always offers the right picture among four
    for (const e of ex) if (e.kind === "picture") {
      expect(e.options).toHaveLength(4);
      expect(e.options.some((o) => o.id === e.answer)).toBe(true);
      expect(new Set(e.options.map((o) => o.emoji)).size).toBe(4);
    }
  });
  it("never shows the same picture twice in one question (any seed, any deck)", () => {
    for (const d of DECKS)
      for (let seed = 1; seed <= 20; seed++)
        for (const e of buildSession({ mode: "practice", words: d.words.slice(0, 8), seed })) {
          if (e.kind === "picture") expect(new Set(e.options.map((o) => o.emoji)).size, `${d.id}/${seed}`).toBe(e.options.length);
          if (e.kind === "choose") expect(new Set(e.options).size, `${d.id}/${seed}`).toBe(e.options.length);
        }
  });
  it("is deterministic for a seed", () => {
    const words = deck.words.slice(0, 5);
    expect(buildSession({ mode: "practice", words, seed: 3 })).toEqual(buildSession({ mode: "practice", words, seed: 3 }));
  });
  it("grades each word once: all right → scheduled later, any miss → due again soon", () => {
    const now = new Date("2026-12-04T12:00:00Z");
    const cards = gradeSession({ "food.bread|hear|1": "correct", "food.bread|mean|2": "correct", "food.apple|hear|3": "wrong", "match|food.bread,food.cheese": "correct" }, {}, now);
    expect(Object.keys(cards).sort()).toEqual(["food.apple", "food.bread", "food.cheese"]);
    expect(new Date(cards["food.bread"].due).getTime()).toBeGreaterThan(new Date(cards["food.apple"].due).getTime());
    expect(wordStatus(undefined)).toBe("new");
  });
  it("review picks due words, most overdue first; deck stats count them", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const c = (due: string) => ({ due, stability: 1, difficulty: 5, elapsed_days: 0, scheduled_days: 1, reps: 1, lapses: 0, state: 2, last_review: "2026-12-01T00:00:00Z" }) as unknown as VocabCards[string];
    const cards: VocabCards = { "food.bread": c("2026-12-09T00:00:00Z"), "food.cheese": c("2026-12-05T00:00:00Z"), "food.apple": c("2026-12-20T00:00:00Z") };
    expect(dueWords(cards, now).map((w) => w.id)).toEqual(["food.cheese", "food.bread"]);
    expect(deckStats(deck, cards, now)).toMatchObject({ learned: 3, due: 2 });
  });
  it("beginners see A1 themes first, strong learners B1 first; word of the day is stable for a date", () => {
    expect(decksForLevel(1.5)[0].level).toBe("A1");
    expect(decksForLevel(6)[0].level).toBe("B1");
    expect(wordOfDay("2026-12-04", 1.5).id).toBe(wordOfDay("2026-12-04", 1.5).id);
  });
});
