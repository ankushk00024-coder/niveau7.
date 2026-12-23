/**
 * Shared (client + server) shape of the AI writing assessment and the pure merge into a WritingResult.
 * The rule-based preview scorer stays in the panel as a second grader: AI–rules disagreement widens the range,
 * exactly like grader disagreement in the PRD pipeline.
 */
import { anchoredOverall } from "@/lib/speaking/overall";
import type { ErrorFound, Highlight, WritingResult } from "@/lib/types";
import { ERROR_META } from "@/lib/writing/scorer";

export const AI_ERROR_TYPES = [
  "PREPOSITION", "ELISION", "ARTICLE_PARTITIVE", "COMPARATIVE", "PASSE_COMPOSE_AUX", "VERB_AGREEMENT", "SUBJONCTIF_MISSING",
  "REGISTER_MISMATCH", "NEGATION", "GENDER_AGREEMENT", "SPELLING_ACCENT", "ANGLICISM", "CONNECTOR_REPETITION", "TASK_ELEMENT_MISSING", "OTHER",
] as const;
export type AiErrorType = (typeof AI_ERROR_TYPES)[number];

export interface AiWriting {
  model: string;
  criteria: { task: number; coherence: number; lexicon: number; grammar: number };
  confidence: number;
  errors: { type: AiErrorType; quote: string; correction: string; explanation_en: string; explanation_fr: string; severity: 1 | 2 | 3 }[];
  strength_en: string;
  strength_fr: string;
  top_fix: { title_en: string; title_fr: string; why_en: string; why_fr: string; example_before: string; example_after: string };
  summary_en: string;
  summary_fr: string;
  summary_l1: string | null;
  rewrite_text: string;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 1, hi = 12) => Math.min(hi, Math.max(lo, n));

/** Find each quote in the text (first unused occurrence) so the editor can highlight it. */
function locate(text: string, quote: string, taken: [number, number][]): [number, number] | null {
  const q = quote.trim();
  if (q.length < 2) return null;
  let from = 0;
  while (from <= text.length) {
    const i = text.indexOf(q, from);
    if (i < 0) return null;
    const span: [number, number] = [i, i + q.length];
    if (!taken.some(([a, b]) => span[0] < b && span[1] > a)) return span;
    from = i + 1;
  }
  return null;
}

export function mergeAiWriting(preview: WritingResult, ai: AiWriting, text: string, l1: string | null): WritingResult {
  const keys = ["task", "coherence", "lexicon", "grammar"] as const;
  const aiCrit = Object.fromEntries(keys.map((k) => [k, r1(clamp(Number(ai.criteria[k]) || 1))])) as Record<(typeof keys)[number], number>;
  const aiOverall = anchoredOverall(aiCrit).overall;
  const rules = preview.grader_votes.find((v) => v.grader === "g1") ?? preview.grader_votes[0];
  const rulesOverall = rules?.overall ?? preview.overall;
  // the AI grader counts double per criterion (it reads meaning, the rules only count surface errors); the overall is
  // then anchored to the weakest of grammar / vocabulary / task, +1 at most — never a plain average
  const merged = keys.map((k) => ({ key: k, nclc: r1((2 * aiCrit[k] + (rules?.criteria[k] ?? aiCrit[k])) / 3) }));
  const anchored = anchoredOverall(merged);
  const overall = anchored.overall;
  const disagreement = r1(Math.abs(aiOverall - rulesOverall));
  const half = 0.5 + disagreement / 3 + (1 - clamp(ai.confidence ?? 0.6, 0, 1)) * 0.4;
  const uncertain = disagreement > 1.5;

  const taken: [number, number][] = [];
  const errors: ErrorFound[] = [];
  const highlights: Highlight[] = [];
  for (const e of (ai.errors ?? []).slice(0, 12)) {
    const at = locate(text, e.quote ?? "", taken);
    const meta = ERROR_META[e.type];
    const sev = ([1, 2, 3].includes(e.severity) ? e.severity : 2) as 1 | 2 | 3;
    if (at) {
      taken.push(at);
      highlights.push({ start: at[0], end: at[1], type: "error", note_en: e.explanation_en || meta?.en || "Check this", note_fr: e.explanation_fr || meta?.fr || "À vérifier", correction: e.correction });
    }
    // only known types feed the Error Genome / micro-skills
    if (meta) errors.push({ type: e.type, excerpt: e.quote, correction: e.correction, severity: sev, start: at?.[0] ?? -1, end: at?.[1] ?? -1, micro_skill: meta.micro });
  }
  // keep the preview's "strength" marks where they don't overlap AI errors
  for (const h of preview.feedback.highlights) if (h.type === "strength" && !taken.some(([a, b]) => h.start < b && h.end > a)) highlights.push(h);
  highlights.sort((a, b) => a.start - b.start);

  const top = Math.min(clamp(overall + half), anchored.ceiling); // the range never goes past the ceiling either
  const lvl = uncertain ? `${clamp(overall - half).toFixed(1)}–${top.toFixed(1)}` : overall.toFixed(1);
  return {
    ...preview,
    overall,
    raw_overall: overall,
    ci_low: r1(clamp(overall - half)),
    ci_high: r1(top),
    uncertain,
    disagreement,
    criteria: merged,
    grader_votes: [
      { grader: "ai", provider: "google", overall: aiOverall, criteria: aiCrit, confidence: r1(clamp(ai.confidence ?? 0.6, 0, 1)) },
      ...(rules ? [{ ...rules, grader: "rules", provider: "niveau7-rules" }] : []),
    ],
    model_version: `gemini:${ai.model}`,
    errors: errors.length ? errors : preview.errors,
    feedback: {
      ...preview.feedback,
      summary_en: ai.summary_en?.trim() ? `${ai.summary_en.trim()} (Level ${lvl}.)` : preview.feedback.summary_en,
      summary_fr: ai.summary_fr?.trim() ? `${ai.summary_fr.trim()} (Niveau ${lvl}.)` : preview.feedback.summary_fr,
      summary_l1: l1 && l1 !== "en" && l1 !== "fr" && ai.summary_l1?.trim() ? ai.summary_l1.trim() : null,
      l1,
      strength: ai.strength_en?.trim() ? { en: ai.strength_en.trim(), fr: ai.strength_fr?.trim() || ai.strength_en.trim() } : preview.feedback.strength,
      // the AI's Top Fix is used whole or not at all: mixing its title with the rule scorer's explanation said one thing and explained another
      top_fix: ai.top_fix?.title_en?.trim() && ai.top_fix.why_en?.trim()
        ? {
            title_en: ai.top_fix.title_en.trim(),
            title_fr: ai.top_fix.title_fr?.trim() || ai.top_fix.title_en.trim(),
            why_en: ai.top_fix.why_en.trim(),
            why_fr: ai.top_fix.why_fr?.trim() || ai.top_fix.why_en.trim(),
            example_before: ai.top_fix.example_before?.trim() ?? "",
            example_after: ai.top_fix.example_after?.trim() ?? "",
          }
        : preview.feedback.top_fix,
      highlights: highlights.length ? highlights : preview.feedback.highlights,
      rewrite_text: ai.rewrite_text?.trim() ? ai.rewrite_text.trim() : preview.feedback.rewrite_text,
    },
  };
}
