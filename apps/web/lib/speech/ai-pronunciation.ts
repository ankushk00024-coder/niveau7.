/**
 * Pronunciation scored by our AI listening to the recording (used when the sound-by-sound scorer — Lingolix — is out of
 * free minutes, busy or down). Pure: prompt, schema and the strict conversion into the same AcousticScore shape, so the
 * Pronunciation result screen works the same either way. Each word becomes one chip (no syllable detail from this path).
 */
import type { AcousticScore } from "@/lib/types";
import type { Schema } from "@/lib/ai/gemini";
import { words as splitWords } from "@/lib/shadow/phonemes";
import { digitsToWords } from "@/lib/course/engine";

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

/** lower-case, no accents/punctuation, for comparing what was said with the target */
const fold = (w: string) => w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, ""); // "s'il" → "sil", "l'eau" → "leau"
function near(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  // one edit apart (accented speech is often written slightly differently)
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) (i++, j++);
    else {
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else (i++, j++);
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

/**
 * Guard against the listener "hearing" the target because it was shown the target: a word only keeps its score when a blind
 * transcript (made WITHOUT the target) contains it, in order. Missing words are capped at 25; completeness follows.
 * Without a blind transcript the score is returned unchanged.
 */
export function checkAgainstBlind(a: AcousticScore, blind: string | null): AcousticScore {
  if (blind == null) return a;
  // transcripts write "23 ans" for « vingt-trois ans »
  const heard = digitsToWords(blind).split(/\s+/).map(fold).filter(Boolean);
  if (!heard.length) return { ...a, blind_checked: true, text: "", accuracy: 0, completeness: 0, words: a.words.map((w) => ({ ...w, accuracy: 0, syllables: w.syllables.map((s) => ({ ...s, accuracy: 0, missing: true })) })) };
  let j = 0;
  let found = 0;
  const words = a.words.map((w) => {
    const t = fold(w.word);
    let ok = false;
    for (let k = j; k < Math.min(heard.length, j + 4); k++) {
      // one written word can be transcribed as two ("vingt trois")
      const two = k + 1 < heard.length && heard[k] + heard[k + 1] === t;
      if (two || near(heard[k], t)) {
        ok = true;
        j = k + (two ? 2 : 1);
        break;
      }
    }
    if (ok) found++;
    const acc = ok ? w.accuracy : Math.min(w.accuracy, 0.25);
    return { ...w, accuracy: acc, syllables: w.syllables.map((s) => ({ ...s, accuracy: Math.min(s.accuracy, acc), missing: acc === 0 })) };
  });
  const completeness = Math.min(a.completeness, found / Math.max(1, words.length));
  const mean = words.length ? words.reduce((x, w) => x + w.accuracy, 0) / words.length : 0;
  return { ...a, blind_checked: true, words, completeness, accuracy: Math.round(mean * Math.min(1, completeness + 0.15) * 1000) / 1000, text: blind.slice(0, 400) };
}
