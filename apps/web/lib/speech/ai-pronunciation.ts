/**
 * Pronunciation scored by our AI listening to the recording (used when the sound-by-sound scorer — Lingolix — is out of
 * free minutes, busy or down). Pure: prompt, schema and the strict conversion into the same AcousticScore shape, so the
 * Pronunciation result screen works the same either way. Each word becomes one chip (no syllable detail from this path).
 */
import type { AcousticScore } from "@/lib/types";
import type { Schema } from "@/lib/ai/gemini";
import { words as splitWords } from "@/lib/shadow/phonemes";

export const AI_PRON_SCHEMA: Schema = {
  type: "OBJECT",
  properties: {
    heard: { type: "STRING", description: "verbatim French of what was actually said; empty if no speech" },
    completeness: { type: "INTEGER", description: "0-100: share of the target sentence that was actually said" },
    words: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          word: { type: "STRING", description: "the target word, exactly as written in the target sentence" },
          score: { type: "INTEGER", description: "0-100 pronunciation score for this word; 0 if not said" },
          heard: { type: "STRING", description: "how it sounded, in plain letters; empty if not said" },
        },
        required: ["word", "score"],
      },
    },
  },
  required: ["heard", "completeness", "words"],
};

export const AI_PRON_SYSTEM =
  "You are a strict French pronunciation examiner for adult learners preparing TEF/TCF Canada. You listen to one recording of the " +
  "learner reading a target sentence aloud and score how each target word SOUNDED (not grammar). Scoring per word: 95-100 native-like; " +
  "80-94 clear, small accent; 60-79 understandable but a sound is off (nasal vowel, French R, u vs ou, closed é, missing liaison, " +
  "pronounced silent letters); 30-59 hard to recognise; 0-29 wrong word or barely audible; 0 if the word was not said. Be strict: " +
  "do not give 90+ unless it truly sounded French. If the recording has no speech, or the speech is not this sentence, give low scores " +
  "and say so in `heard`. Return every target word in order, spelled exactly as in the target sentence.";

export const aiPronPrompt = (sentence: string) => `Target sentence: «${sentence}»\nScore the learner's recording.`;

type Raw = { heard?: unknown; completeness?: unknown; words?: { word?: unknown; score?: unknown; heard?: unknown }[] };
const pct = (v: unknown) => Math.min(100, Math.max(0, Math.round(Number(v) || 0))) / 100;
const key = (s: string) => splitWords(s).join(" ");

/** Strict conversion: every target word gets a score (missing → 0); the sentence score = mean × completeness. */
export function normaliseAiPron(raw: unknown, sentence: string): AcousticScore {
  const r = (raw ?? {}) as Raw;
  const given = Array.isArray(r.words) ? r.words : [];
  const heardText = typeof r.heard === "string" ? r.heard.replace(/\s+/g, " ").trim().slice(0, 400) : "";
  const noSpeech = splitWords(heardText).length === 0;
  const targets = sentence.split(/\s+/).filter((w) => splitWords(w).length);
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
