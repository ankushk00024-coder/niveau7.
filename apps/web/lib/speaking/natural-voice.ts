"use client";
/**
 * The examiner's natural voice. Every examiner line is split into sentences; each sentence is one shared recording
 * (Gemini speech, made once, stored, the same for every learner and every examiner of that voice), so the fixed
 * sentences — openings, interview questions, objections, answers, acknowledgements — play instantly once recorded.
 * Sentences are fetched in parallel and played one after another. A sentence that isn't ready within a short wait
 * is spoken by the device voice instead (from that sentence on), so the examiner never leaves the learner waiting.
 */
import { data } from "@/lib/data";
import { examinerSentences } from "@/lib/speaking/examiner";
import { FRIEND, REACT, THINKING, THINKING_TU } from "@/lib/speaking/examiner-lines";
import { speak } from "@/lib/speaking/tts";
import type { Accent, Stimulus, VoiceStyle } from "@/lib/types";

const REACTIONS = new Set([...Object.values(REACT).flat(), ...FRIEND.strong, ...FRIEND.weak, ...FRIEND.pass, ...THINKING, ...THINKING_TU, "Bonne question."].flatMap((l) => examinerSentences(l)));

type Opts = { accent: Accent; gender: "f" | "m"; speaker?: string; style: VoiceStyle; speed: number; muted?: boolean;
  /** a learner asked for a slow version: play the recording at `speed` even below the examiner's usual range */ slow?: boolean;
  /** the first sound starts now (until then the recording is on its way) */ onStart?: () => void };

/** One recording per sentence + accent + voice (no speaker name: every examiner with this voice shares it). */
function asStim(text: string, o: Pick<Opts, "accent" | "gender">): Stimulus {
  return { id: "examiner", delivery: "examiner", skill: "listening", kind: "dialogue", title: "", theme: "", accent: o.accent, level: 0, text, lines: [{ speaker: "", gender: o.gender, text }], glossary: [] };
}

type Voice = Pick<Opts, "accent" | "gender">;
const keyOf = (text: string, o: Voice) => `${o.gender}|${text}`;
// addresses of finished recordings (null = asked, not recorded yet) and the audio already on this device
const urls = new Map<string, string | null>();
const audio = new Map<string, Promise<Blob | null>>();
// Recording NEW sentences pauses for 2 minutes when the voice service keeps failing (rate limit). Finished recordings are plain
// files and always play — before 24 Dec the pause silenced those too, and a whole session fell back to the robotic voice.
let fails = 0;
let downUntil = 0;
const recordingPaused = () => Date.now() < downUntil;

/** Asks once, for a whole session's sentences, which are already recorded. */
async function lookUp(sentences: string[], o: Voice) {
  const ask = [...new Set(sentences)].filter((s) => !urls.get(keyOf(s, o)) && !audio.has(keyOf(s, o)));
  if (!ask.length) return;
  const found = await data.examinerClipUrls(ask, o.gender).catch(() => ask.map(() => null));
  ask.forEach((s, i) => urls.set(keyOf(s, o), found[i] ?? null));
}

/** The recording of one sentence: finished file if there is one, else a new recording (`live` = a learner is waiting for it). */
function clip(text: string, o: Voice, live = false): Promise<Blob | null> {
  const k = keyOf(text, o);
  const have = audio.get(k);
  if (have) return have;
  const url = urls.get(k);
  if (!url && recordingPaused()) return Promise.resolve(null);
  const job = url
    ? fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null)
    : data.naturalClip({ ...asStim(text, o), live }).catch(() => null);
  audio.set(k, job);
  void job.then((b) => {
    if (!b) audio.delete(k); // failed: allow a later retry
    if (url) return;
    if (b) fails = 0;
    else if (++fails >= 2) downUntil = Date.now() + 120_000;
  });
  return job;
}

// one audio element, unlocked inside the learner's tap (iPhone only lets a page play sound it started from a tap)
let shared: HTMLAudioElement | null = null;
// a tenth of a second of real silence: a WAV with no samples in it is refused by Firefox, so nothing was unlocked there
const SILENCE = "data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAG" + "A".repeat(2136);
export function unlockExaminerAudio() {
  if (typeof Audio === "undefined") return;
  shared ??= new Audio();
  shared.src = SILENCE;
  void shared.play().catch(() => {});
}

async function inParallel(list: string[], n: number, run: (s: string) => Promise<unknown>, stop?: () => boolean) {
  const queue = [...list];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (queue.length && !stop?.()) await run(queue.shift()!);
    }),
  );
}

/**
 * Gets a session's voice ready: downloads every finished recording, then records what is missing of the scenario's `own`
 * lines (2 at a time, in the order given). Missing shared reactions are left to the server's own recording job.
 */
export async function prewarmExaminer(own: string[], stock: string[], o: Voice) {
  await lookUp([...own, ...stock], o);
  const done = (s: string) => Boolean(urls.get(keyOf(s, o)));
  await inParallel([...own.filter(done), ...stock.filter(done)], 4, (s) => clip(s, o));
  await inParallel(own.filter((s) => !done(s)), 2, (s) => clip(s, o), recordingPaused);
}

const timeout = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

/**
 * Says one examiner line: recorded sentences played back to back. A small reaction with no recording is left out rather than
 * said in the robotic device voice; the device voice is only the last resort for a line that matters.
 */
export function sayExaminer(text: string, o: Opts, budgetMs = 4000, nextBudgetMs = 5000): { done: Promise<void>; cancel: () => void } {
  let cancelled = false;
  let stop: () => void = () => {};
  let started = false;
  const begin = () => {
    if (!started) o.onStart?.();
    started = true;
  };
  const device = async (t: string) => {
    begin();
    const s = speak(t, { accent: o.accent, style: o.style, speed: o.speed, gender: o.gender, muted: o.muted });
    stop = s.cancel;
    await s.done;
  };
  const done = (async () => {
    const sentences = examinerSentences(text);
    if (o.muted || !sentences.length) return device(text);
    await Promise.race([lookUp(sentences, o), timeout(1500)]);
    const optional = (i: number) => i < sentences.length - 1 && REACTIONS.has(sentences[i]);
    // all in parallel; a reaction is only played if its recording exists (never made live)
    const jobs = sentences.map((s, i) => (optional(i) && !urls.get(keyOf(s, o)) && !audio.has(keyOf(s, o)) ? Promise.resolve(null) : clip(s, o, true)));
    for (let i = 0; i < sentences.length; i++) {
      if (cancelled) return;
      const blob = await Promise.race([jobs[i], timeout(i === 0 ? budgetMs : nextBudgetMs)]);
      if (cancelled) return;
      if (!blob && optional(i)) continue;
      if (!blob) return device(sentences.slice(i).join(" "));
      const url = URL.createObjectURL(blob);
      const player = shared ?? new Audio();
      player.onended = player.onerror = null;
      player.src = url;
      player.playbackRate = Math.max(o.slow ? 0.6 : 0.85, Math.min(1.15, o.speed));
      const played = await new Promise<boolean>((resolve) => {
        stop = () => {
          player.pause();
          resolve(true);
        };
        player.onended = () => resolve(true);
        player.onerror = () => resolve(false);
        player.play().then(begin, () => resolve(false));
      });
      URL.revokeObjectURL(url);
      if (cancelled) return;
      if (!played) return device(sentences.slice(i).join(" "));
    }
  })();
  return {
    done,
    cancel: () => {
      cancelled = true;
      stop();
    },
  };
}
