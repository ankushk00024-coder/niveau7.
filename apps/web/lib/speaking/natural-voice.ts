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
import { speak } from "@/lib/speaking/tts";
import type { Accent, Stimulus, VoiceStyle } from "@/lib/types";

type Opts = { accent: Accent; gender: "f" | "m"; speaker?: string; style: VoiceStyle; speed: number; muted?: boolean };

/** One recording per sentence + accent + voice (no speaker name: every examiner with this voice shares it). */
function asStim(text: string, o: Pick<Opts, "accent" | "gender">): Stimulus {
  return { id: "examiner", delivery: "examiner", skill: "listening", kind: "dialogue", title: "", theme: "", accent: o.accent, level: 0, text, lines: [{ speaker: "", gender: o.gender, text }], glossary: [] };
}

// recordings already fetched on this device (blob promises), so a sentence asked twice is fetched once
const cache = new Map<string, Promise<Blob | null>>();
// when the voice service keeps failing (e.g. its daily quota is used up), stop asking for 2 minutes: the device voice
// speaks at once instead of after a wait, and background recordings pause
let fails = 0;
let downUntil = 0;
const voiceDown = () => Date.now() < downUntil;
function clip(text: string, o: Pick<Opts, "accent" | "gender">): Promise<Blob | null> {
  const k = `${o.accent}|${o.gender}|${text}`;
  let p = cache.get(k);
  if (!p) {
    if (voiceDown()) return Promise.resolve(null);
    p = data.naturalClip(asStim(text, o)).catch(() => null);
    void p.then((b) => {
      if (b) fails = 0;
      else {
        cache.delete(k); // failed: allow a later retry
        if (++fails >= 2) downUntil = Date.now() + 120_000;
      }
    });
    cache.set(k, p);
  }
  return p;
}

// one audio element, unlocked inside the learner's tap (iPhone only lets a page play sound it started from a tap)
let shared: HTMLAudioElement | null = null;
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";
export function unlockExaminerAudio() {
  if (typeof Audio === "undefined") return;
  shared ??= new Audio();
  shared.src = SILENCE;
  void shared.play().catch(() => {});
}

/**
 * Records these sentences in the background — at most 2 at a time, so the speech service isn't flooded — in the order
 * given (put what is said first, first). Already-recorded sentences come back from the shared store at once.
 */
export function prewarmExaminer(texts: (string | null | undefined)[], o: Pick<Opts, "accent" | "gender">) {
  const queue = [...new Set(texts.flatMap((t) => (t && t.trim() ? examinerSentences(t) : [])))];
  let running = 0;
  const next = () => {
    while (running < 2 && queue.length && !voiceDown()) {
      const s = queue.shift()!;
      running++;
      void clip(s, o).finally(() => {
        running--;
        next();
      });
    }
  };
  next();
}

const timeout = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));

/**
 * Says one examiner line: recorded sentences played back to back; a sentence not ready within `budgetMs` (first) or
 * `nextBudgetMs` (later ones) is spoken with the device voice together with the rest of the line.
 */
export function sayExaminer(text: string, o: Opts, budgetMs = 2500, nextBudgetMs = 1500): { done: Promise<void>; cancel: () => void } {
  let cancelled = false;
  let stop: () => void = () => {};
  const device = async (t: string) => {
    const s = speak(t, { accent: o.accent, style: o.style, speed: o.speed, gender: o.gender, muted: o.muted });
    stop = s.cancel;
    await s.done;
  };
  const done = (async () => {
    const sentences = examinerSentences(text);
    if (o.muted || !sentences.length) return device(text);
    const jobs = sentences.map((s) => clip(s, o)); // all in parallel
    for (let i = 0; i < sentences.length; i++) {
      if (cancelled) return;
      const blob = await Promise.race([jobs[i], timeout(i === 0 ? budgetMs : nextBudgetMs)]);
      if (cancelled) return;
      if (!blob) return device(sentences.slice(i).join(" "));
      const url = URL.createObjectURL(blob);
      const audio = shared ?? new Audio();
      audio.onended = audio.onerror = null;
      audio.src = url;
      audio.playbackRate = Math.max(0.85, Math.min(1.15, o.speed));
      const played = await new Promise<boolean>((resolve) => {
        stop = () => {
          audio.pause();
          resolve(true);
        };
        audio.onended = () => resolve(true);
        audio.onerror = () => resolve(false);
        audio.play().catch(() => resolve(false));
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
