/**
 * Examiner voice for the preview: the browser's own French speech synthesis, matched to the
 * persona's accent and voice style. In production this is ElevenLabs streamed through the
 * gateway (`tts()`), chosen from the `voices` table. Falls back to a silent timed pause when the
 * browser has no French voice, so the conversation flow is identical.
 */
import type { Accent, VoiceStyle } from "@/lib/types";

export function ttsAvailable() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice(accent: Accent, gender: "f" | "m") {
  if (!ttsAvailable()) return null;
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("fr"));
  if (!voices.length) return null;
  const want = accent === "fr_eu" ? "fr-fr" : "fr-ca";
  const byLang = voices.filter((v) => v.lang.toLowerCase().replace("_", "-") === want);
  const pool = byLang.length ? byLang : voices;
  const femaleHint = /(amélie|amelie|chantal|marie|audrey|aurelie|julie|female|femme|sylvie|céline|celine|léa|lea)/i;
  const g = pool.filter((v) => (gender === "f" ? femaleHint.test(v.name) : !femaleHint.test(v.name)));
  return (g.length ? g : pool)[0] ?? null;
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
  if (!voice || !ttsAvailable()) {
    timer = setTimeout(resolveFn, estimateSpeechMs(text, rate));
    return { done, cancel: () => (clearTimeout(timer), resolveFn()) };
  }
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  u.pitch = opts.style === "warm" ? 1.05 : opts.style === "brisk" ? 0.96 : 1;
  u.onend = () => resolveFn();
  u.onerror = () => resolveFn();
  // safety net: some browsers never fire onend
  timer = setTimeout(resolveFn, estimateSpeechMs(text, rate) + 4000);
  window.speechSynthesis.cancel();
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
