/**
 * Guards for natural-voice recordings (pure, tested). A speech model can read its own instructions aloud ("Read the
 * following aloud…", "Speaker A") or add words; such a recording must never reach a learner. A recording is accepted only
 * when (1) its length fits the French text and (2) a transcript of it contains the text's words and nothing else.
 */

/** Letters + digits only, accents folded, lower case: "Pourquoi tu veux-y aller ?" → ["pourquoi","tu","veux","y","aller"]. */
export function words(s: string): string[] {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Seconds of 16-bit mono PCM inside a WAV. */
export function wavSeconds(wav: Uint8Array): number {
  if (wav.length < 44) return 0;
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const rate = v.getUint32(24, true) || 24000;
  const channels = v.getUint16(22, true) || 1;
  const bits = v.getUint16(34, true) || 16;
  return (wav.length - 44) / (rate * channels * (bits / 8));
}

/**
 * Natural French speech runs about 11–16 letters a second. Allow slow, expressive reading (pauses, "Hmm…"), but not the
 * extra seconds an instruction read aloud would add.
 */
export function durationFits(text: string, seconds: number): { ok: boolean; expected: number; max: number; min: number } {
  const letters = words(text).join("").length;
  const expected = letters / 12;
  const max = expected * 1.6 + 2.2;
  const min = Math.max(0.4, (letters / 22) * 0.6);
  return { ok: seconds <= max && seconds >= min, expected, max, min };
}

/** English instruction words a voice model might read aloud; none of them is ever needed to say a French line. */
const LEAK = new Set([
  "read", "following", "aloud", "speaker", "speakers", "voice", "accent", "natural", "naturally", "warm", "relaxed", "radio",
  "conversation", "exactly", "written", "text", "say", "says", "tone", "style", "canadian", "quebecois", "intonation", "robotic",
  "clear", "slow", "between", "labels", "everyday", "rhythm", "feeling", "calls", "french", "only", "the", "please", "instruction",
  "examiner", "warmly", "cheerfully", "gently", "playfully", "curiously", "friendly", "candidate", "chatting", "human", "expression", "like", "this", "with", "real", "canada", "quebec", "standard", "from",
]);

/**
 * Compares a transcript of the recording with the text it should say. Rejects any instruction word that isn't in the text,
 * more than a few extra words, or a recording that misses much of the text.
 */
export function transcriptMatches(expected: string, heard: string): { ok: boolean; reason?: string; leaked: string[]; extra: number; coverage: number } {
  const want = words(expected);
  const got = words(heard);
  const wantSet = new Set(want);
  const leaked = [...new Set(got.filter((w) => LEAK.has(w) && !wantSet.has(w)))];
  const extraWords = got.filter((w) => !wantSet.has(w));
  const gotSet = new Set(got);
  const coverage = want.length ? want.filter((w) => gotSet.has(w)).length / want.length : 1;
  const extraLimit = Math.max(2, Math.ceil(want.length * 0.2));
  if (leaked.length) return { ok: false, reason: "instruction_read", leaked, extra: extraWords.length, coverage };
  if (extraWords.length > extraLimit) return { ok: false, reason: "extra_words", leaked, extra: extraWords.length, coverage };
  if (coverage < 0.6) return { ok: false, reason: "missing_words", leaked, extra: extraWords.length, coverage };
  return { ok: true, leaked, extra: extraWords.length, coverage };
}
