/** Server-side prompt + response schema for the AI writing grader/coach (one call: grade + coach). */
import type { Schema } from "./gemini";
import { AI_ERROR_TYPES } from "./writing";

const L1_NAME: Record<string, string> = { hi: "Hindi", pa: "Punjabi (Gurmukhi script)", ur: "Urdu", tl: "Tagalog", zh: "Simplified Chinese", ar: "Arabic", fa: "Persian", es: "Spanish", pt: "Portuguese" };

export interface WritingRequest {
  exam: "TEF_CANADA" | "TCF_CANADA";
  task_name: string;
  instructions_en: string;
  prompt_fr: string;
  lead_fr?: string;
  required_elements: string[];
  min_words: number;
  max_words: number | null;
  text: string;
  l1: string | null;
  target: number;
}

export const WRITING_SCHEMA: Schema = {
  type: "OBJECT",
  properties: {
    criteria: {
      type: "OBJECT",
      properties: { task: { type: "NUMBER" }, coherence: { type: "NUMBER" }, lexicon: { type: "NUMBER" }, grammar: { type: "NUMBER" } },
      required: ["task", "coherence", "lexicon", "grammar"],
    },
    confidence: { type: "NUMBER", description: "0–1, how sure you are of the level" },
    errors: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          type: { type: "STRING", enum: [...AI_ERROR_TYPES] },
          quote: { type: "STRING", description: "exact substring copied from the learner text" },
          correction: { type: "STRING" },
          explanation_en: { type: "STRING" },
          explanation_fr: { type: "STRING" },
          severity: { type: "INTEGER", description: "1 minor, 2 noticeable, 3 blocks meaning" },
        },
        required: ["type", "quote", "correction", "explanation_en", "explanation_fr", "severity"],
      },
    },
    strength_en: { type: "STRING" },
    strength_fr: { type: "STRING" },
    top_fix: {
      type: "OBJECT",
      properties: { title_en: { type: "STRING" }, title_fr: { type: "STRING" }, why_en: { type: "STRING" }, why_fr: { type: "STRING" }, example_before: { type: "STRING" }, example_after: { type: "STRING" } },
      required: ["title_en", "title_fr", "why_en", "why_fr", "example_before", "example_after"],
    },
    summary_en: { type: "STRING" },
    summary_fr: { type: "STRING" },
    summary_l1: { type: "STRING", nullable: true },
    rewrite_text: { type: "STRING" },
  },
  required: ["criteria", "confidence", "errors", "strength_en", "strength_fr", "top_fix", "summary_en", "summary_fr", "rewrite_text"],
};

export function writingPrompt(r: WritingRequest) {
  const l1 = r.l1 && L1_NAME[r.l1] ? L1_NAME[r.l1] : null;
  const system = `You are a certified ${r.exam === "TEF_CANADA" ? "TEF Canada" : "TCF Canada"} writing examiner and a kind, concise French coach for adult immigrants to Canada.
Score the learner's text on the NCLC scale (1–12, one decimal) for four criteria:
- task: does it do what the task asks, with every required element and the right format/register?
- coherence: organisation, paragraphs, connectors, logical flow.
- lexicon: range and precision of vocabulary for the topic.
- grammar: morphosyntax and spelling.
Anchors: NCLC 4 = simple sentences, frequent errors, basic vocabulary; NCLC 7 = clear, organised, good range, errors don't block meaning; NCLC 9 = precise, varied, complex forms mostly correct; NCLC 10+ = near-native control.
Very short or off-task texts must score low on task. Never inflate scores to be nice — the learner's immigration plans depend on honest numbers.
Score each criterion on its own evidence: smooth organisation or a pleasant style must not raise grammar, lexicon or task (the overall level is anchored to the weakest of those three, so be exact there).
Errors: list the most important ones (max 10). "quote" MUST be copied exactly from the learner's text (same accents, punctuation and spacing). Pick the closest type; use OTHER only if none fits.
top_fix: the ONE change that would raise the level most, with a short before/after example taken from or modelled on the text. Its title, explanation and example must all be about that same one thing.
strength_en / strength_fr: one thing the learner really did well, visible in the text (quote a word or phrase from it). Never praise something the text doesn't contain.
rewrite_text: the learner's own text with minimal corrections — keep their ideas, structure and voice; do not make it fancier.
summary_en / summary_fr: 2 short sentences, warm and direct, no guilt, no level number.
summary_l1: ${l1 ? `the same summary written in ${l1}.` : "null."}
Keep every explanation under 25 words.`;
  const user = `Task: ${r.task_name}
Instructions: ${r.instructions_en}
${r.lead_fr ? `Lead text: ${r.lead_fr}\n` : ""}Prompt (French): ${r.prompt_fr}
Required elements: ${r.required_elements.length ? r.required_elements.join("; ") : "—"}
Length: at least ${r.min_words} words${r.max_words ? `, at most ${r.max_words}` : ""}.
Learner's target: NCLC ${r.target}.

Learner's text:
"""
${r.text}
"""`;
  return { system, user };
}
