/**
 * Pronunciation scored by our AI listening to the recording (used when the sound-by-sound scorer — Lingolix — is out of
 * free minutes, busy or down). Pure: prompt, schema and the strict conversion into the same AcousticScore shape, so the
 * Pronunciation result screen works the same either way. Each word becomes one chip (no syllable detail from this path).
 */
import type { AcousticScore } from "@/lib/types";
import type { Schema } from "@/lib/ai/gemini";
import { words as splitWords } from "@/lib/shadow/phonemes";
import { compareHeard, targetWords } from "./heard";

/** One number per word and nothing else: writing the words out again took three quarters of the wait. */
export const AI_PRON_SCHEMA: Schema = {
  type: "OBJECT",
  properties: { scores: { type: "ARRAY", items: { type: "INTEGER" }, description: "0-100 for each numbered word, in order" } },
  required: ["scores"],
};

export const AI_PRON_SYSTEM =
  "You are a strict French pronunciation examiner for adult learners preparing TEF/TCF Canada. You listen to one recording of the " +
  "learner reading a target sentence aloud and score how each numbered target word SOUNDED (not grammar): 95-100 native-like; " +
  "80-94 clear, small accent; 60-79 understandable but a sound is off (nasal vowel, French R, u vs ou, closed é, missing liaison, " +
  "pronounced silent letters); 30-59 hard to recognise; 0 if the word was not said or another word was said. Be strict: " +
  "do not give 90+ unless it truly sounded French. Return exactly one score per numbered word, in order.";

export const pronTargets = (sentence: string) => sentence.split(/\s+/).filter((w) => splitWords(w).length);
export const aiPronPrompt = (sentence: string) => `Target sentence: «${sentence}»\n${pronTargets(sentence).map((w, i) => `${i + 1}. ${w}`).join("\n")}\nScore the learner's recording.`;

/** The model's numbers in the shape `normaliseAiPron` reads; null when there isn't one per word. */
export function fromScores(raw: unknown, sentence: string, heard: string) {
  const scores = (raw as { scores?: unknown } | null)?.scores;
  const target = pronTargets(sentence);
  if (!Array.isArray(scores) || scores.length !== target.length) return null;
  return { heard, words: target.map((word, i) => ({ word, score: scores[i] })) };
}

type Raw = { heard?: unknown; completeness?: unknown; words?: { word?: unknown; score?: unknown; heard?: unknown }[] };
const pct = (v: unknown) => Math.min(100, Math.max(0, Math.round(Number(v) || 0))) / 100;
const key = (s: string) => splitWords(s).join(" ");

/** Strict conversion: every target word gets a score (missing → 0); the sentence score = mean × completeness. */
export function normaliseAiPron(raw: unknown, sentence: string): AcousticScore {
  const r = (raw ?? {}) as Raw;
  const given = Array.isArray(r.words) ? r.words : [];
  const heardText = typeof r.heard === "string" ? r.heard.replace(/\s+/g, " ").trim().slice(0, 400) : "";
  const noSpeech = splitWords(heardText).length === 0;
  const targets = pronTargets(sentence);
  let j = 0;
  const words = targets.map((t) => {
    let hit: (typeof given)[number] | undefined;
    for (let k = j; k < Math.min(given.length, j + 3); k++) {
      if (typeof given[k]?.word === "string" && key(String(given[k].word)) === key(t)) {
        hit = given[k];
        j = k + 1;
        break;
      }
    }
    const acc = noSpeech || !hit ? 0 : pct(hit.score);
    const heard = !noSpeech && hit && typeof hit.heard === "string" ? hit.heard.slice(0, 40) : "";
    return { word: t, accuracy: acc, syllables: [{ text: t, expected: "", heard, accuracy: acc, missing: acc === 0 }] };
  });
  const mean = words.length ? words.reduce((a, w) => a + w.accuracy, 0) / words.length : 0;
  const completeness = noSpeech ? 0 : r.completeness == null ? words.filter((w) => w.accuracy > 0).length / Math.max(1, words.length) : pct(r.completeness);
  const accuracy = Math.round(mean * Math.min(1, completeness + 0.15) * 1000) / 1000;
  return { provider: "ai", model_version: null, accuracy, completeness, fluency: null, speaking_rate: null, text: heardText, words };
}

/**
 * Guard against the listener "hearing" the target because it was shown the target: a word only keeps its score when a blind
 * transcript (made WITHOUT the target) contains it, in order. Missing words are capped at 25; completeness follows.
 * Without a blind transcript the score is returned unchanged.
 */
export function checkAgainstBlind(a: AcousticScore, blind: string | null): AcousticScore {
  if (blind == null) return a;
  if (!targetWords(blind).length) return { ...a, blind_checked: true, text: "", accuracy: 0, completeness: 0, words: a.words.map((w) => ({ ...w, accuracy: 0, syllables: w.syllables.map((s) => ({ ...s, accuracy: 0, missing: true })) })) };
  const { said } = compareHeard(a.words.map((w) => w.word).join(" "), blind);
  const found = said.filter(Boolean).length;
  const words = a.words.map((w, i) => {
    const acc = said[i] ? w.accuracy : Math.min(w.accuracy, 0.25);
    return { ...w, accuracy: acc, syllables: w.syllables.map((s) => ({ ...s, accuracy: Math.min(s.accuracy, acc), missing: acc === 0 })) };
  });
  const completeness = Math.min(a.completeness, found / Math.max(1, words.length));
  const mean = words.length ? words.reduce((x, w) => x + w.accuracy, 0) / words.length : 0;
  return { ...a, blind_checked: true, words, completeness, accuracy: Math.round(mean * Math.min(1, completeness + 0.15) * 1000) / 1000, text: blind.slice(0, 400) };
}
