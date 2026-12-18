"use client";
/** Sleigh bells and a bulb "ting", made with Web Audio (no files). Only ever played after a tap. */
let ctx: AudioContext | null = null;
function ac() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx ??= new Ctx();
  void ctx.resume();
  return ctx;
}
function bell(c: AudioContext, f: number, at: number, vol = 0.09, len = 0.5) {
  // a bell = a fundamental + an inharmonic partial, fast attack, long decay
  for (const [mult, v] of [[1, vol], [2.76, vol * 0.45], [5.4, vol * 0.18]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sine";
    o.frequency.value = f * mult;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len / mult ** 0.3);
    o.connect(g).connect(c.destination);
    o.start(at);
    o.stop(at + len);
  }
}
/** one bulb: a note from a C-major pentatonic so any order sounds nice */
const SCALE = [1046.5, 1174.7, 1318.5, 1568, 1760, 2093];
export function ting(i: number) {
  try {
    const c = ac();
    bell(c, SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length], c.currentTime + 0.01, 0.07, 0.7);
  } catch {}
}
/** a shake of sleigh bells */
export function jingle() {
  try {
    const c = ac();
    const t = c.currentTime + 0.01;
    for (let k = 0; k < 9; k++) bell(c, 2400 + Math.random() * 900, t + k * 0.055 + Math.random() * 0.02, 0.035, 0.25);
    bell(c, 1568, t + 0.52, 0.06, 0.9);
    bell(c, 2093, t + 0.62, 0.05, 0.9);
  } catch {}
}
