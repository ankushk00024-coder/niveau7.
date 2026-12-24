/**
 * What a pronunciation check becomes in a guided lesson: "clear", ONE thing to fix, "wrong" (most of the sentence wasn't
 * said), or no feedback at all with the reason. The learner always sees the words we heard, wrong ones marked.
 * It never shows a score, and a problem with the mic, the sound or the check is never presented as bad speaking.
 *
 * Uses only what the existing checker reports. A result counts when our AI listener scored it AND its blind transcript
 * (made without seeing the sentence) was compared. The backup scorer is left out: in our own check on 15 Dec it marked a
 * clear native recording 26%. The word limits are the Pronunciation feature's own (`wordStatus`).
 */
import type { AcousticScore, PhonemeKey, ShadowWord } from "@/lib/types";
import { compareHeard, type HeardWord } from "@/lib/speech/heard";
import { soundsIn, words as splitWords } from "@/lib/shadow/phonemes";
import { wordStatus } from "@/lib/speech/acoustic";

/** Why there is no feedback. */
export type NoFeedback =
  | "denied" | "no_mic" | "mic_busy" | "unsupported" // the microphone
  | "too_short" | "silent" // the recording
  | "unreliable" | "failed" | "timeout" | "offline" | "daily_limit" | "no_access"; // the check

export type Feedback =
  | { kind: "clear" }
  | { kind: "tip"; word: string; status: Exclude<ShadowWord["status"], "ok"> | "extra"; sound: PhonemeKey | null; heard: HeardWord[] }
  /** most of the sentence wasn't said: what we heard instead, and what that means in English */
  | { kind: "wrong"; heard: HeardWord[]; en: string | null }
  | { kind: "none"; reason: NoFeedback };

export type PronunciationCheck = { ok: true; score: AcousticScore } | { ok: false; reason: NoFeedback };

const bare = (w: string) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

export function feedbackFrom(c: PronunciationCheck): Feedback {
  if (!c.ok) return { kind: "none", reason: c.reason };
  const s = c.score;
  if (s.provider !== "ai" || !s.blind_checked || !s.words.length) return { kind: "none", reason: "unreliable" };
  if (!s.text.trim()) return { kind: "none", reason: "silent" };
  const { words: heard, said } = compareHeard(s.words.map((w) => w.word).join(" "), s.text);
  if (said.filter(Boolean).length < said.length / 2) return { kind: "wrong", heard, en: s.text_en ?? null };
  let worst = -1;
  s.words.forEach((w, i) => {
    if (wordStatus(w.accuracy) !== "ok" && (worst < 0 || w.accuracy < s.words[worst].accuracy)) worst = i;
  });
  // every word is there, but something was added ("je ne m'appelle pas Alex")
  const extra = heard.find((w) => !w.ok);
  if (extra && (worst < 0 || said.every(Boolean))) return { kind: "tip", word: bare(extra.text), status: "extra", sound: null, heard };
  if (worst < 0) return { kind: "clear" };
  const w = s.words[worst];
  const status = wordStatus(w.accuracy) as Exclude<ShadowWord["status"], "ok">;
  // a sound tip only when the word was said but sounded off; liaison needs two words, so it isn't blamed on one
  const sound = status === "changed" ? (soundsIn(splitWords(w.word)[0] ?? "").find((k) => k !== "liaison") ?? null) : null;
  return { kind: "tip", word: bare(w.word), status, sound, heard };
}
