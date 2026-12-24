/**
 * Acoustic pronunciation scores (Lingolix, per syllable) → the Pronunciation feature. Pure helpers, shared by the
 * server route (normalise) and the client data layer (merge). The transcript-based scorer stays as the fallback.
 */
import type { AcousticScore, PhonemeKey, ShadowResult, ShadowWord } from "@/lib/types";
import { soundsIn, words as splitWords } from "@/lib/shadow/phonemes";

type LxSyllable = { text?: string; expected_ipa?: string; detected_ipa?: string; accuracy?: number; is_missing?: boolean; is_extra?: boolean; is_scored?: boolean };
type LxWord = { text?: string; accuracy?: number; is_scored?: boolean; syllables?: LxSyllable[] };
export type LingolixResponse = { text?: string; accuracy?: number; completeness?: number; fluency?: number | null; speaking_rate?: number; words?: LxWord[]; model_version?: string | null };

const clamp01 = (n: unknown) => Math.min(1, Math.max(0, Number(n) || 0));
const norm = (s: string) => splitWords(s).join(" ");

/**
 * Server side: keep only what the app needs (scored words with text), scored strictly:
 * - a word is never better than its syllables (Lingolix word scores can be lenient on a wrong reading),
 * - when the whole sentence was read wrong, no word can look right (each word ≤ 2 × the sentence score).
 */
export function normaliseLingolix(r: LingolixResponse): AcousticScore {
  const overall = clamp01(r.accuracy) * Math.min(1, clamp01(r.completeness ?? 1) + 0.15);
  const strict = (w: LxWord) => {
    const syl = (w.syllables ?? []).filter((x) => !x.is_extra);
    const sylMean = syl.length ? syl.reduce((a, x) => a + (x.is_missing ? 0 : clamp01(x.accuracy)), 0) / syl.length : clamp01(w.accuracy);
    return Math.min(clamp01(w.accuracy), sylMean, overall < 0.35 ? overall * 2 : 1);
  };
  return {
    provider: "lingolix",
    model_version: r.model_version ?? null,
    accuracy: overall,
    completeness: clamp01(r.completeness),
    fluency: r.fluency == null ? null : clamp01(r.fluency),
    speaking_rate: Number(r.speaking_rate) || null,
    text: String(r.text ?? ""),
    words: (r.words ?? [])
      .filter((w) => (w.text ?? "").trim() && w.is_scored !== false)
      .map((w) => ({
        word: String(w.text),
        accuracy: strict(w),
        syllables: (w.syllables ?? []).filter((s) => !s.is_extra).map((s) => ({ text: String(s.text ?? ""), expected: String(s.expected_ipa ?? ""), heard: String(s.detected_ipa ?? ""), accuracy: clamp01(s.accuracy), missing: !!s.is_missing })),
      })),
  };
}

/** Accuracy (0–1) of each target word, matched in order; null when the word wasn't scored. */
export function wordAccuracies(target: string[], a: AcousticScore): (number | null)[] {
  const scored = a.words.map((w) => ({ key: norm(w.word), acc: w.accuracy }));
  let j = 0;
  return target.map((t) => {
    for (let k = j; k < Math.min(scored.length, j + 3); k++) {
      if (scored[k].key === t) {
        j = k + 1;
        return scored[k].acc;
      }
    }
    return null;
  });
}

export const wordStatus = (acc: number): ShadowWord["status"] => (acc >= 0.7 ? "ok" : acc >= 0.35 ? "changed" : "missed");

/** Re-score a transcript-based result with what the audio actually sounded like. */
export function mergeAcoustic(r: ShadowResult, sentenceFr: string, a: AcousticScore): ShadowResult {
  const target = splitWords(sentenceFr);
  const acc = wordAccuracies(target, a);
  const by: Partial<Record<PhonemeKey, { sum: number; n: number; words: string[] }>> = {};
  target.forEach((w, i) => {
    const here = acc[i];
    if (here == null) return;
    for (const k of soundsIn(w, target[i + 1])) {
      const v = k === "liaison" ? Math.min(here, acc[i + 1] ?? here) : here;
      const e = (by[k] ??= { sum: 0, n: 0, words: [] });
      e.sum += v;
      e.n++;
      if (v < 0.7) e.words.push(k === "liaison" ? `${w} ${target[i + 1] ?? ""}`.trim() : w);
    }
  });
  const phonemes = Object.keys(by).length
    ? (Object.entries(by) as [PhonemeKey, { sum: number; n: number; words: string[] }][]).map(([key, v]) => ({ key, score: Math.round((v.sum / v.n) * 100), words: v.words })).sort((x, y) => x.score - y.score || y.words.length - x.words.length)
    : r.phonemes;
  // word chips follow the sound, not the recogniser (which can "hear" the right words in a wrong reading)
  const heardEmpty = !r.heard.trim();
  const wordsOut: ShadowWord[] = target.map((w, i) => {
    const t = r.words[i];
    if (acc[i] == null) return heardEmpty ? { word: w, status: "missed", heard: null } : (t ?? { word: w, status: "missed", heard: null });
    return { word: w, status: wordStatus(acc[i]!), heard: t?.heard ?? (acc[i]! >= 0.35 ? w : null) };
  });
  return { ...r, heard: heardEmpty ? a.text : r.heard, words: wordsOut, accuracy: Math.round(a.accuracy * 100), phonemes, acoustic: a };
}
