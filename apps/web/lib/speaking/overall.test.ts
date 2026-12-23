import { describe, expect, it } from "vitest";
import { anchoredOverall } from "./overall";

describe("anchored overall speaking NCLC", () => {
  it("is not a plain average", () => {
    const c = { task: 6, coherence: 8, lexicon: 6, grammar: 6, fluency: 9 };
    const avg = (6 + 8 + 6 + 6 + 9) / 5; // 7.0
    expect(anchoredOverall(c).overall).not.toBe(avg);
    expect(anchoredOverall(c).overall).toBeLessThan(avg);
  });

  it("grammar at NCLC 3 can never end above NCLC 4, however fluent", () => {
    for (const g of [3, 3.4, 3.9]) {
      const r = anchoredOverall({ task: 9, coherence: 10, lexicon: 9, grammar: g, fluency: 11, pronunciation: 11 });
      expect(Math.floor(r.overall)).toBeLessThanOrEqual(4);
      expect(r.overall).toBeLessThanOrEqual(g + 1);
      expect(r.anchorKey).toBe("grammar");
      expect(r.capped).toBe(true);
    }
  });

  it("anchors to whichever core competency is lowest (vocabulary, task)", () => {
    expect(anchoredOverall({ task: 8, coherence: 8, lexicon: 4, grammar: 8, fluency: 8 })).toMatchObject({ anchorKey: "lexicon", overall: 5 });
    expect(anchoredOverall({ task: 5, coherence: 9, lexicon: 9, grammar: 9, fluency: 9 })).toMatchObject({ anchorKey: "task", overall: 6 });
  });

  it("weak coherence or fluency still pulls the level down", () => {
    const r = anchoredOverall({ task: 7, coherence: 4, lexicon: 7, grammar: 7, fluency: 4 });
    expect(r.overall).toBeLessThan(7);
  });

  it("even profile stays where it is", () => {
    expect(anchoredOverall({ task: 7, coherence: 7, lexicon: 7, grammar: 7, fluency: 7 }).overall).toBe(7);
  });

  it("accepts the criteria-list shape", () => {
    expect(anchoredOverall([{ key: "grammar", nclc: 3 }, { key: "lexicon", nclc: 8 }, { key: "task", nclc: 8 }, { key: "fluency", nclc: 10 }]).overall).toBeLessThanOrEqual(4);
  });
});

describe("anchored overall in writing", () => {
  it("writing with grammar at NCLC 3 can't end above NCLC 4", async () => {
    const { mergeAiWriting } = await import("@/lib/ai/writing");
    const preview = {
      overall: 7, ci_low: 6, ci_high: 8, uncertain: false, disagreement: 0,
      criteria: [{ key: "task", nclc: 9 }, { key: "coherence", nclc: 9 }, { key: "lexicon", nclc: 9 }, { key: "grammar", nclc: 3.2 }],
      grader_votes: [{ grader: "g1", provider: "x", overall: 7, criteria: { task: 9, coherence: 9, lexicon: 9, grammar: 3.2 }, confidence: 0.8 }],
      errors: [], feedback: { highlights: [], summary_en: "", summary_fr: "", summary_l1: null },
    } as never;
    const ai = { model: "m", criteria: { task: 9, coherence: 10, lexicon: 9, grammar: 3.2 }, confidence: 0.9, errors: [], strength_en: "", strength_fr: "", top_fix: null, summary_en: "", summary_fr: "", summary_l1: null, rewrite_text: "" } as never;
    const r = mergeAiWriting(preview, ai, "texte", null);
    expect(Math.floor(r.overall)).toBeLessThanOrEqual(4);
    expect(r.ci_high).toBeLessThanOrEqual(4.2 + 0.001);
  });
});
