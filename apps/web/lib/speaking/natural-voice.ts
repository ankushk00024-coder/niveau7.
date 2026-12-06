"use client";
/**
 * The examiner's natural voice: the same Gemini speech recordings as the listening clips (recorded once, stored, shared),
 * played as an audio file. Fixed lines (the opening, interview questions, objections) are recorded ahead of time so they
 * play instantly; a line the AI phrased on the fly gets a short budget, and the device voice takes over if it's late,
 * if the recording fails, or if the browser blocks playback. Never silent, never stuck.
 */
import { data } from "@/lib/data";
import { speak } from "@/lib/speaking/tts";
import type { Accent, Stimulus, VoiceStyle } from "@/lib/types";

type Opts = { accent: Accent; gender: "f" | "m"; speaker: string; style: VoiceStyle; speed: number; muted?: boolean };

function asStim(text: string, o: Pick<Opts, "accent" | "gender" | "speaker">): Stimulus {
  return { id: "examiner", skill: "listening", kind: "dialogue", title: "", theme: "", accent: o.accent, level: 0, text, lines: [{ speaker: o.speaker, gender: o.gender, text }], glossary: [] };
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

/** Starts recording these lines in the background (cached per text, shared by everyone). */
export function prewarmExaminer(lines: (string | null | undefined)[], o: Pick<Opts, "accent" | "gender" | "speaker">) {
  for (const l of lines) if (l && l.trim()) void data.naturalClip(asStim(l.trim(), o)).catch(() => null);
}

/** Says one examiner line: natural recording if it is ready within `budgetMs`, else the device voice. */
export function sayExaminer(text: string, o: Opts, budgetMs = 6000): { done: Promise<void>; cancel: () => void } {
  let cancelled = false;
  let stop: () => void = () => {};
  const done = (async () => {
    if (o.muted) {
      const s = speak(text, { accent: o.accent, style: o.style, speed: o.speed, gender: o.gender, muted: true });
      stop = s.cancel;
      return s.done;
    }
    const blob = await Promise.race([data.naturalClip(asStim(text.trim(), o)).catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), budgetMs))]);
    if (cancelled) return;
    if (blob) {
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
      if (played || cancelled) return;
    }
    // fallback: the device's French voice
    const s = speak(text, { accent: o.accent, style: o.style, speed: o.speed, gender: o.gender });
    stop = s.cancel;
    await s.done;
  })();
  return {
    done,
    cancel: () => {
      cancelled = true;
      stop();
    },
  };
}
