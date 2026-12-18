/** Lesson audio: the device's French voice, normal or slow. Call from a tap the first time (phones need a gesture). */
import { primeSpeech } from "@/lib/listening/player";
import { cheer } from "@/lib/season/cheer";
import { speak } from "@/lib/speaking/tts";

let current: { cancel: () => void } | null = null;

export function sayFr(text: string, slow = false) {
  current?.cancel();
  const h = speak(text, { accent: "fr_eu", style: "neutral", speed: slow ? 0.6 : 0.92, gender: "f" });
  current = h;
  return h.done;
}
export function stopSound() {
  current?.cancel();
  current = null;
}
export { primeSpeech };

/** Short answer chimes (Web Audio, no files). Quiet; never on reduced-motion-only devices — sound is separate. */
let ctx: AudioContext | null = null;
export function chime(ok: boolean) {
  // Christmas: a right answer throws a little burst of stars (ignored outside the season / with decorations off)
  if (ok) cheer();
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    const notes = ok ? [660, 880] : [300, 220];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx!.currentTime + i * 0.11;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.18);
    });
  } catch {
    /* sound is optional */
  }
}
