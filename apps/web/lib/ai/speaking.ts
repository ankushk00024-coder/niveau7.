/**
 * AI speaking assessment (from the transcript) merged into a SpeakingResult. Fluency stays with the signal layer —
 * a transcript can't hear pauses — and pronunciation is never claimed (that needs the speech provider).
 */
import type { ErrorFound, SpeakingMoment, SpeakingResult, SpeakingTurn } from "@/lib/types";
import { ERROR_META } from "@/lib/writing/scorer";
import { anchoredOverall } from "@/lib/speaking/overall";
import { AI_ERROR_TYPES, type AiErrorType } from "./writing";

export { AI_ERROR_TYPES };
export interface AiSpeaking {
  model: string;
  criteria: { task: number; coherence: number; lexicon: number; grammar: number };
  confidence: number;
  errors: { turn: number; type: AiErrorType; quote: string; correction: string; explanation_en: string; explanation_fr: string; severity: 1 | 2 | 3 }[];
  strength_en: string;
  strength_fr: string;
  top_fix: { title_en: string; title_fr: string; why_en: string; why_fr: string; example_before: string; example_after: string };
  say_it_better: { turn: number; original: string; better: string } | null;
  summary_en: string;
  summary_fr: string;
  summary_l1: string | null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo = 1, hi = 12) => Math.min(hi, Math.max(lo, n));

/** `learnerTurns` = the learner's turns in order; AI "turn" numbers are 1-based indexes into that list. */
export function mergeAiSpeaking(preview: SpeakingResult, ai: AiSpeaking, learnerTurns: SpeakingTurn[], l1: string | null): SpeakingResult {
  const keys = ["task", "coherence", "lexicon", "grammar"] as const;
  const aiCrit = Object.fromEntries(keys.map((k) => [k, r1(clamp(Number(ai.criteria?.[k]) || 1))])) as Record<(typeof keys)[number], number>;
  const rules = preview.grader_votes[0];
  const fluency = preview.criteria.find((c) => c.key === "fluency")?.nclc ?? null;
  const criteria = [
    ...keys.map((k) => ({ key: k, nclc: r1((2 * aiCrit[k] + (rules?.criteria[k] ?? aiCrit[k])) / 3) })),
    ...(fluency != null ? [{ key: "fluency", nclc: fluency }] : []),
  ];
  const anchored = anchoredOverall(criteria);
  const overall = anchored.overall; // anchored to the weakest of grammar / vocabulary / task, +1 at most
  const aiOverall = anchoredOverall(aiCrit).overall;
  const disagreement = r1(Math.abs(aiOverall - (rules?.overall ?? preview.overall)));
  const half = 0.6 + disagreement / 3 + (1 - clamp(ai.confidence ?? 0.6, 0, 1)) * 0.4; // speaking from a transcript: a little wider
  const uncertain = disagreement > 1.5;

  const turnAt = (n: number) => learnerTurns[Math.min(learnerTurns.length - 1, Math.max(0, Math.round(n) - 1))];
  const errors: ErrorFound[] = [];
  const moments: SpeakingMoment[] = [];
  for (const e of (ai.errors ?? []).slice(0, 10)) {
    const t = turnAt(e.turn);
    if (!t) continue;
    const at = t.text.indexOf((e.quote ?? "").trim());
    const meta = ERROR_META[e.type];
    const dur = Math.max(400, t.ended_ms - t.started_ms);
    const frac = at >= 0 ? at / Math.max(1, t.text.length) : 0;
    const start = Math.round(t.started_ms + frac * dur);
    moments.push({ turn_idx: t.idx, start_ms: start, end_ms: Math.min(t.ended_ms, start + 2500), excerpt: e.quote, type: "error", note_en: e.explanation_en || meta?.en || "Check this", note_fr: e.explanation_fr || meta?.fr || "À vérifier", correction: e.correction });
    if (meta) errors.push({ type: e.type, excerpt: e.quote, correction: e.correction, severity: ([1, 2, 3].includes(e.severity) ? e.severity : 2) as 1 | 2 | 3, start: -1, end: -1, micro_skill: meta.micro });
  }
  for (const m of preview.moments) if (m.type === "strength") moments.push(m);
  moments.sort((a, b) => a.start_ms - b.start_ms);

  const sib = ai.say_it_better && ai.say_it_better.better?.trim() ? turnAt(ai.say_it_better.turn) : null;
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
    criteria,
    grader_votes: [{ grader: "ai", provider: "google", overall: aiOverall, criteria: aiCrit, confidence: r1(clamp(ai.confidence ?? 0.6, 0, 1)) }, ...(rules ? [{ ...rules, grader: "rules", provider: "niveau7-rules" }] : [])],
    model_version: `gemini:${ai.model}`,
    errors: errors.length ? errors : preview.errors,
    moments: moments.length ? moments : preview.moments,
    say_it_better: sib ? { turn_idx: sib.idx, original: ai.say_it_better!.original || sib.text, better: ai.say_it_better!.better.trim() } : preview.say_it_better,
    feedback: {
      ...preview.feedback,
      summary_en: ai.summary_en?.trim() ? `${ai.summary_en.trim()} (Level ${lvl}.)` : preview.feedback.summary_en,
      summary_fr: ai.summary_fr?.trim() ? `${ai.summary_fr.trim()} (Niveau ${lvl}.)` : preview.feedback.summary_fr,
      summary_l1: l1 && l1 !== "en" && l1 !== "fr" && ai.summary_l1?.trim() ? ai.summary_l1.trim() : null,
      l1,
      strength: ai.strength_en?.trim() ? { en: ai.strength_en.trim(), fr: ai.strength_fr?.trim() || ai.strength_en.trim() } : preview.feedback.strength,
      top_fix: ai.top_fix?.title_en ? { ...preview.feedback.top_fix, ...ai.top_fix } : preview.feedback.top_fix,
    },
  };
}
