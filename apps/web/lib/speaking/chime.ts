"use client";
/** Short, soft tones so the learner knows the mic opened (rising) or closed (falling). Web Audio, no files. */
let ctx: AudioContext | null = null;
export function chime(kind: "start" | "stop") {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new Ctx();
    void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    const notes = kind === "start" ? [660, 990] : [880, 587];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const s = t0 + i * 0.09;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.18, s + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.connect(g).connect(ctx!.destination);
      o.start(s);
      o.stop(s + 0.18);
    });
  } catch {
    /* no sound is fine */
  }
}
