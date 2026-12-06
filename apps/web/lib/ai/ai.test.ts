import { describe, expect, it } from "vitest";
import { mergeAiWriting, type AiWriting } from "./writing";
import { scoreWriting } from "@/lib/writing/scorer";
import { WRITING_BLUEPRINTS } from "@/lib/writing/content";
import { modelChain } from "./gemini";

const TEXT = "Hier je ai allé à le bureau. Je pense que le télétravail est une bonne idée parce que on économise du temps.";
const bp = WRITING_BLUEPRINTS[0];
const ai = (over: Partial<AiWriting> = {}): AiWriting => ({
  model: "gemini-test",
  criteria: { task: 5, coherence: 5.5, lexicon: 5, grammar: 4.5 },
  confidence: 0.8,
  errors: [
    { type: "PASSE_COMPOSE_AUX", quote: "je ai allé", correction: "je suis allé", explanation_en: "aller takes être", explanation_fr: "aller prend être", severity: 3 },
    { type: "PREPOSITION", quote: "à le", correction: "au", explanation_en: "à + le = au", explanation_fr: "à + le = au", severity: 2 },
    { type: "OTHER", quote: "parce que on", correction: "parce qu’on", explanation_en: "elision", explanation_fr: "élision", severity: 1 },
    { type: "VERB_AGREEMENT", quote: "not in the text", correction: "x", explanation_en: "x", explanation_fr: "x", severity: 1 },
  ],
  strength_en: "Clear opinion",
  strength_fr: "Opinion claire",
  top_fix: { title_en: "Use être with aller", title_fr: "Être avec aller", why_en: "w", why_fr: "w", example_before: "je ai allé", example_after: "je suis allé" },
  summary_en: "Good start.",
  summary_fr: "Bon début.",
  summary_l1: "ਵਧੀਆ ਸ਼ੁਰੂਆਤ।",
  rewrite_text: "Hier, je suis allé au bureau.",
  ...over,
});

describe("AI writing merge", () => {
  const preview = scoreWriting({ text: TEXT, blueprint: bp, requiredElements: [], l1: "pa" });
  it("uses AI criteria (2/3 weight) with the rule grader as second opinion", () => {
    const r = mergeAiWriting(preview, ai(), TEXT, "pa");
    expect(r.model_version).toBe("gemini:gemini-test");
    expect(r.grader_votes.map((v) => v.grader)).toEqual(["ai", "rules"]);
    expect(r.criteria.map((c) => c.key)).toEqual(["task", "coherence", "lexicon", "grammar"]);
    expect(r.ci_low).toBeLessThanOrEqual(r.overall);
    expect(r.ci_high).toBeGreaterThanOrEqual(r.overall);
  });
  it("highlights exact quotes, skips quotes not in the text, keeps OTHER out of the Error Genome", () => {
    const r = mergeAiWriting(preview, ai(), TEXT, "pa");
    const err = r.feedback.highlights.filter((h) => h.type === "error");
    expect(err.map((h) => TEXT.slice(h.start, h.end))).toEqual(["je ai allé", "à le", "parce que on"]);
    expect(r.errors.map((e) => e.type)).toEqual(["PASSE_COMPOSE_AUX", "PREPOSITION", "VERB_AGREEMENT"]);
    expect(r.errors.find((e) => e.type === "VERB_AGREEMENT")!.start).toBe(-1);
  });
  it("uses the AI Top Fix whole, never its title with the rule scorer's explanation", () => {
    const whole = mergeAiWriting(preview, ai(), TEXT, "pa").feedback.top_fix;
    expect(whole.title_en).toBe("Use être with aller");
    expect(whole.why_en).toBe("w");
    // title but no explanation from the AI → keep the rule scorer's Top Fix entirely (title and explanation agree)
    const partial = mergeAiWriting(preview, ai({ top_fix: { title_en: "Vocabulary", title_fr: "Vocabulaire", why_en: "", why_fr: "", example_before: "", example_after: "" } }), TEXT, "pa").feedback.top_fix;
    expect(partial).toEqual(preview.feedback.top_fix);
  });
  it("only shows a first-language summary for non EN/FR learners", () => {
    expect(mergeAiWriting(preview, ai(), TEXT, "pa").feedback.summary_l1).toBe("ਵਧੀਆ ਸ਼ੁਰੂਆਤ।");
    expect(mergeAiWriting(preview, ai(), TEXT, "en").feedback.summary_l1).toBeNull();
  });
  it("clamps out-of-range scores and widens the range when AI and rules disagree", () => {
    const wild = mergeAiWriting(preview, ai({ criteria: { task: 40, coherence: 12, lexicon: 12, grammar: 12 } }), TEXT, null);
    expect(Math.max(...wild.grader_votes[0] ? Object.values(wild.grader_votes[0].criteria) : [0])).toBeLessThanOrEqual(12);
    const close = mergeAiWriting(preview, ai({ criteria: { task: preview.overall, coherence: preview.overall, lexicon: preview.overall, grammar: preview.overall } }), TEXT, null);
    expect(wild.ci_high - wild.ci_low).toBeGreaterThan(close.ci_high - close.ci_low);
  });
  it("walks a fallback chain of models by default", () => expect(modelChain().length).toBeGreaterThan(2));
});
