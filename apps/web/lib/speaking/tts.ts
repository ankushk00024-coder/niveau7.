/**
 * Examiner voice for the preview: the browser's own French speech synthesis, matched to the
 * persona's accent and voice style. In production this is ElevenLabs streamed through the
 * gateway (`tts()`), chosen from the `voices` table. Falls back to a silent timed pause when the
 * browser has no French voice, so the conversation flow is identical.
 */
import type { Accent, VoiceStyle } from "@/lib/types";
import { pickVoices } from "@/lib/listening/player";

export function ttsAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice(accent: Accent, gender: "f" | "m") {
  if (!ttsAvailable()) return null;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("fr"));
  if (!voices.length) return null;
  const want = accent === "fr_eu" ? "fr-fr" : "fr-ca";
  const byLang = voices.filter((v) => v.lang.toLowerCase().replace("_", "-") === want);
  // same rules as the listening player: real male/female voices, no novelty voices, no fake pitch
  return pickVoices([{ speaker: "examiner", gender }], byLang.length ? byLang : voices, voices)({ speaker: "examiner", gender });
}

export function estimateSpeechMs(text: string, rate = 1) {
  return Math.max(900, Math.round((text.split(/\s+/).length / 2.6 / rate) * 1000));
}

/** Speaks and resolves when finished (or after the estimated time if speech is unavailable). */
export function speak(text: string, opts: { accent: Accent; style: VoiceStyle; speed: number; gender: "f" | "m"; muted?: boolean }): { done: Promise<void>; cancel: () => void } {
  const rate = opts.speed * (opts.style === "brisk" ? 1.08 : opts.style === "warm" ? 0.94 : 1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolveFn: () => void = () => {};
  const done = new Promise<void>((resolve) => (resolveFn = resolve));
  const voice = opts.muted ? null : pickVoice(opts.accent, opts.gender);
  // silent only when muted or the browser has no speech engine; with no French voice listed yet (Android loads them
  // late) we still speak and let the OS choose its French voice
  if (opts.muted || !ttsAvailable()) {
    timer = setTimeout(resolveFn, estimateSpeechMs(text, rate));
    return { done, cancel: () => (clearTimeout(timer), resolveFn()) };
  }
  const u = new SpeechSynthesisUtterance(text);
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? (opts.accent === "fr_eu" ? "fr-FR" : "fr-CA");
  u.rate = rate;
  u.pitch = 1; // natural pitch only — style comes from the rate
  u.onend = () => resolveFn();
  u.onerror = () => resolveFn();
  // safety net: some browsers never fire onend
  timer = setTimeout(resolveFn, estimateSpeechMs(text, rate) + 4000);
  window.speechSynthesis.cancel();
  if (window.speechSynthesis.paused) window.speechSynthesis.resume();
  window.speechSynthesis.speak(u);
  return {
    done: done.finally(() => clearTimeout(timer)),
    cancel: () => {
      window.speechSynthesis.cancel();
      clearTimeout(timer);
      resolveFn();
    },
  };
}

export function warmUpVoices() {
  if (ttsAvailable()) window.speechSynthesis.getVoices();
}

/** Call from a tap (Start / Play) so phones allow the examiner to speak later. */
export { primeSpeech } from "@/lib/listening/player";
