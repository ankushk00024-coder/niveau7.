"use client";
/**
 * The examiner's voice. Every examiner line is split into sentences; each sentence is one recording, made once and stored. One
 * session plays one set of recordings from start to end: the character's own voice ("cast"), or the earlier shared pair. A line starts
 * when all of its sentences are here, so there is no hole in the middle, and a character who has been heard never turns into the
 * device's robotic voice: a missing sentence is left to be read on screen instead.
 */
import { data } from "@/lib/data";
import { castId, type VoiceSet } from "@/lib/speaking/cast";
import { examinerSentences } from "@/lib/speaking/examiner";
import { FRIEND, REACT, THINKING, THINKING_TU } from "@/lib/speaking/examiner-lines";
import { estimateSpeechMs, speak } from "@/lib/speaking/tts";
import type { Accent, Stimulus, VoiceStyle } from "@/lib/types";

const REACTIONS = new Set([...Object.values(REACT).flat(), ...FRIEND.strong, ...FRIEND.weak, ...FRIEND.pass, ...THINKING, ...THINKING_TU, "Bonne question."].flatMap((l) => examinerSentences(l)));

type Voice = { accent: Accent; gender: "f" | "m"; /** who is speaking (persona id) */ persona?: string };
type Opts = Voice & { style: VoiceStyle; speed: number; muted?: boolean;
  /** a learner asked for a slow version: play the recording at `speed` */ slow?: boolean;
  /** the device voice may always step in (a lesson's Listen button must answer) */ device?: boolean;
  /** the first sound starts now (until then the recording is on its way) */ onStart?: () => void;
  /** part of the line has no sound: it has to be read */ onMissing?: () => void };

const who = (o: Voice) => castId(o.persona, o.gender);
const keyOf = (text: string, o: Voice) => `${who(o)}|${text}`;
// the set each character uses, fixed for the whole visit once chosen
const sets = new Map<string, VoiceSet>();
const heard = new Set<string>();

function asStim(text: string, o: Voice): Stimulus {
  return { id: "examiner", delivery: "examiner", cast: who(o), voice_set: sets.get(who(o)) ?? "shared", skill: "listening", kind: "dialogue", title: "", theme: "", accent: o.accent, level: 0, text, lines: [{ speaker: "", gender: o.gender, text }], glossary: [] };
}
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
  const found = await data.examinerClipUrls(ask, o.gender, who(o), sets.get(who(o))).catch(() => null);
  if (!found) return; // offline: ask again next time
  if (!sets.has(who(o))) sets.set(who(o), found.set);
  if (sets.get(who(o)) !== found.set) return; // two first requests at once: the one that chose the set wins
  ask.forEach((s, i) => urls.set(keyOf(s, o), found.urls[i] ?? null));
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

/** Says one examiner line: its recordings back to back. */
export function sayExaminer(text: string, o: Opts, budgetMs = 6000): { done: Promise<void>; cancel: () => void } {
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
  /** time to read the missing words on screen, in silence */
  const toRead = (t: string) => {
    begin();
    o.onMissing?.();
    return new Promise<void>((resolve) => {
      const id = setTimeout(resolve, Math.min(6000, estimateSpeechMs(t)));
      stop = () => (clearTimeout(id), resolve());
    });
  };
  const play = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const player = shared ?? new Audio();
    player.onended = player.onerror = null;
    player.src = url;
    // a character's own voice is played as recorded; the shared pair is told apart a little by speed
    player.playbackRate = o.slow ? Math.max(0.6, o.speed) : sets.get(who(o)) === "cast" ? 1 : Math.max(0.85, Math.min(1.15, o.speed));
    const ok = await new Promise<boolean>((resolve) => {
      stop = () => {
        player.pause();
        resolve(true);
      };
      player.onended = () => resolve(true);
      player.onerror = () => resolve(false);
      player.play().then(begin, () => resolve(false));
    });
    URL.revokeObjectURL(url);
    return ok;
  };
  const done = (async () => {
    const sentences = examinerSentences(text);
    if (o.muted || !sentences.length) return device(text);
    await Promise.race([lookUp(sentences, o), timeout(1500)]);
    // a small reaction is only played if its recording exists; it is never waited for
    const optional = (i: number) => i < sentences.length - 1 && REACTIONS.has(sentences[i]);
    const found: (Blob | null)[] = sentences.map(() => null);
    const jobs = sentences.map((s, i) => (optional(i) && !urls.get(keyOf(s, o)) && !audio.has(keyOf(s, o)) ? Promise.resolve(null) : clip(s, o, true)).then((b) => (found[i] = b)));
    await Promise.race([Promise.all(jobs), timeout(budgetMs)]);
    if (cancelled) return;
    const parts = sentences.map((s, i) => ({ s, blob: found[i], optional: optional(i) })).filter((p) => p.blob || !p.optional);
    if (parts.every((p) => !p.blob) && (o.device || !heard.has(who(o)))) return device(text);
    for (const p of parts) {
      if (cancelled) return;
      if (p.blob && (await play(p.blob))) {
        heard.add(who(o));
        continue;
      }
      if (cancelled) return;
      // the browser refused to play at all, or this sentence never arrived
      if (o.device || (p.blob && !heard.has(who(o)))) await device(p.s);
      else await toRead(p.s);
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
