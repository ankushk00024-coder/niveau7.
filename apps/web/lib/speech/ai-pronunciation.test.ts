import { describe, expect, it } from "vitest";
import { normaliseAiPron } from "./ai-pronunciation";

const S = "Je voudrais un café, s'il vous plaît.";
describe("AI pronunciation scores", () => {
  it("keeps every target word in order, strict on missing words", () => {
    const a = normaliseAiPron(
      { heard: "je voudrais un café sil vous plait", completeness: 100, words: [{ word: "Je", score: 95 }, { word: "voudrais", score: 62, heard: "voudré" }, { word: "un", score: 90 }, { word: "café,", score: 88 }, { word: "s'il", score: 80 }, { word: "vous", score: 92 }, { word: "plaît.", score: 85 }] },
      S,
    );
    expect(a.provider).toBe("ai");
    expect(a.words.map((w) => w.word)).toEqual(["Je", "voudrais", "un", "café,", "s'il", "vous", "plaît."]);
    expect(a.words[1].accuracy).toBe(0.62);
    expect(a.words[1].syllables[0].heard).toBe("voudré");
    expect(a.accuracy).toBeGreaterThan(0.8);
  });
  it("gives zero when nothing was said, whatever the model claims", () => {
    const a = normaliseAiPron({ heard: "", completeness: 90, words: [{ word: "Je", score: 90 }] }, S);
    expect(a.accuracy).toBe(0);
    expect(a.words.every((w) => w.accuracy === 0 && w.syllables[0].missing)).toBe(true);
  });
  it("scores words the model skipped as 0 and pulls the sentence down with completeness", () => {
    const a = normaliseAiPron({ heard: "je voudrais", completeness: 30, words: [{ word: "Je", score: 90 }, { word: "voudrais", score: 90 }] }, S);
    expect(a.words.slice(2).every((w) => w.accuracy === 0)).toBe(true);
    expect(a.accuracy).toBeLessThan(0.15);
  });
  it("survives junk", () => {
    expect(normaliseAiPron(null, S).accuracy).toBe(0);
    expect(normaliseAiPron({ words: "x" }, S).words).toHaveLength(7);
  });
});

import { checkAgainstBlind } from "./ai-pronunciation";
describe("blind-transcript check", () => {
  const good = normaliseAiPron({ heard: "x", completeness: 100, words: S.split(/\s+/).map((w) => ({ word: w, score: 92 })) }, S);
  it("keeps the scores when the blind transcript says the same sentence (accents and small spelling differences allowed)", () => {
    const a = checkAgainstBlind(good, "je voudrai un cafe sil vous plait");
    expect(a.accuracy).toBeGreaterThan(0.85);
  });
  it("caps the scores when a different sentence was said", () => {
    const a = checkAgainstBlind(good, "Il pleut souvent à Vancouver en novembre");
    expect(a.accuracy).toBeLessThan(0.2);
    expect(a.words.every((w) => w.accuracy <= 0.25)).toBe(true);
  });
  it("half the sentence said → half the words keep their score", () => {
    const a = checkAgainstBlind(good, "je voudrais un café");
    expect(a.words.slice(0, 4).every((w) => w.accuracy > 0.9)).toBe(true);
    expect(a.words.slice(4).every((w) => w.accuracy <= 0.25)).toBe(true);
  });
  it("silence → zero; no blind transcript → unchanged", () => {
    expect(checkAgainstBlind(good, "").accuracy).toBe(0);
    expect(checkAgainstBlind(good, null)).toBe(good);
  });
});
