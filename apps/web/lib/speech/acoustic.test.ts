import { describe, expect, it } from "vitest";
import { mergeAcoustic, normaliseLingolix, wordAccuracies, type LingolixResponse } from "./acoustic";
import { scoreShadow, words } from "@/lib/shadow/phonemes";
import type { ShadowSentence } from "@/lib/types";

const S: ShadowSentence = { id: "t1", fr: "Je voudrais un billet pour Montréal, s'il vous plaît.", en: "", source: "studio", level: 5 };
const syl = (text: string, e: string, d: string, accuracy: number) => ({ text, expected_ipa: e, detected_ipa: d, accuracy });
// shape of a real /api/pronunciation/v3/check response (trimmed)
const LX: LingolixResponse = {
  text: S.fr, accuracy: 0.82, completeness: 1, fluency: 1, speaking_rate: 4.8, model_version: "2026-11",
  words: [
    { text: "", is_scored: false, syllables: [syl("d", "", "d", 0)] },
    { text: "Je", accuracy: 1, syllables: [syl("Je", "ʒə", "ʒə", 1)] },
    { text: "voudrais", accuracy: 0.9, syllables: [syl("vou", "vu", "vu", 1), syl("drais", "dʁɛz", "dʁɛ", 0.8)] },
    { text: "un", accuracy: 0.2, syllables: [syl("un", "œ̃", "un", 0.2)] },
    { text: "billet", accuracy: 1, syllables: [syl("bi", "bi", "bi", 1), syl("llet", "jɛ", "jɛ", 1)] },
    { text: "pour", accuracy: 0.4, syllables: [syl("pour", "puʁ", "pur", 0.4)] },
    { text: "Montréal,", accuracy: 0.5, syllables: [syl("Mont", "mɔ̃", "mon", 0.3), syl("réal,", "ʁeal", "real", 0.7)] },
    { text: "s'il", accuracy: 1, syllables: [syl("s'il", "sil", "sil", 1)] },
    { text: "vous", accuracy: 1, syllables: [syl("vous", "vu", "vu", 1)] },
    { text: "plaît.", accuracy: 1, syllables: [syl("plaît.", "plɛ", "plɛ", 1)] },
  ],
};

describe("acoustic pronunciation (Lingolix)", () => {
  const a = normaliseLingolix(LX);
  it("drops unscored/empty words and keeps syllable IPA", () => {
    expect(a.words.map((w) => w.word)[0]).toBe("Je");
    expect(a.words).toHaveLength(9);
    expect(a.words[1].syllables[1]).toMatchObject({ expected: "dʁɛz", heard: "dʁɛ" });
  });
  it("matches target words in order despite punctuation", () => {
    const acc = wordAccuracies(words(S.fr), a);
    expect(acc).toHaveLength(words(S.fr).length);
    expect(acc[2]).toBe(0.2); // "un"
    expect(acc[5]).toBe(0.5); // "montréal"
  });
  it("re-scores the result and the sound profile from the audio", () => {
    const base = scoreShadow({ sentence: S, heard: S.fr, durationMs: 4000, input: "voice", id: "x", at: "2026-11-26T00:00:00Z" });
    expect(base.accuracy).toBe(100); // the transcript alone can't hear nasal vowels
    const r = mergeAcoustic(base, S.fr, a);
    expect(r.accuracy).toBe(82);
    expect(r.acoustic?.provider).toBe("lingolix");
    const nasal = r.phonemes.find((p) => p.key === "nasal")!;
    expect(nasal.score).toBeLessThan(60);
    expect(nasal.words).toEqual(expect.arrayContaining(["un", "montréal"]));
    expect(r.phonemes[0].score).toBeLessThanOrEqual(r.phonemes[r.phonemes.length - 1].score);
  });
  it("works with no transcript at all (browser without speech recognition)", () => {
    const base = scoreShadow({ sentence: S, heard: "", durationMs: 4000, input: "voice", id: "y", at: "2026-11-26T00:00:00Z" });
    const r = mergeAcoustic(base, S.fr, a);
    expect(r.heard).toBe(S.fr);
    expect(r.words.find((w) => w.word === "un")!.status).toBe("missed");
    expect(r.words.find((w) => w.word === "je")!.status).toBe("ok");
  });
  it("is strict when the sentence was read wrong: 0% overall and no word looks right", () => {
    const wrong = normaliseLingolix({
      text: S.fr, accuracy: 0, completeness: 1,
      words: [
        { text: "Je", accuracy: 0.7, syllables: [syl("Je", "ʒə", "ʒə", 0.17)] },
        { text: "voudrais", accuracy: 0, syllables: [syl("vou", "vu", "vu", 0), syl("drais", "dʁɛz", "dʁɛ", 0)] },
        { text: "un", accuracy: 0.7, syllables: [syl("un", "œ̃", "œ̃", 0.45)] },
      ],
    });
    expect(wrong.accuracy).toBe(0);
    expect(Math.max(...wrong.words.map((w) => w.accuracy))).toBe(0);
    const base = scoreShadow({ sentence: S, heard: S.fr, durationMs: 4000, input: "voice", id: "z", at: "2026-11-27T00:00:00Z" });
    const r = mergeAcoustic(base, S.fr, wrong);
    expect(r.accuracy).toBe(0);
  });
  it("a word is never scored above its syllables", () => {
    const a2 = normaliseLingolix({ text: "", accuracy: 0.8, completeness: 1, words: [{ text: "Je", accuracy: 0.9, syllables: [syl("Je", "ʒə", "ʒe", 0.4)] }] });
    expect(a2.words[0].accuracy).toBe(0.4);
  });
  it("silence / noise scores 0", () => {
    const n = normaliseLingolix({ text: "", accuracy: 0, completeness: 0, words: [{ text: "Je", accuracy: 0, syllables: [{ text: "Je", expected_ipa: "ʒə", detected_ipa: "", accuracy: 0, is_missing: true }] }] });
    expect(n.accuracy).toBe(0);
    expect(n.words[0].syllables[0].missing).toBe(true);
  });
});

