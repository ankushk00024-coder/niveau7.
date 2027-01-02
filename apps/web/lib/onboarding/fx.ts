/** Onboarding sounds and vibration. Sounds are made on the spot (Web Audio, no files); everything is optional and never throws. */
let ctx: AudioContext | null = null;
let quiet = false;
export const setQuiet = (q: boolean) => void (quiet = q);

/** Call inside the first tap: phones only allow sound after one. */
export function unlock() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    void ctx.resume();
  } catch {}
}

function tone(freq: number, at = 0, dur = 0.14, gain = 0.07, to = freq, type: OscillatorType = "sine") {
  if (!ctx || quiet) return;
  try {
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.03);
  } catch {}
}

function air(dur: number, from: number, to: number, gain: number) {
  if (!ctx || quiet) return;
  try {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length);
    const s = ctx.createBufferSource();
    s.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(from, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start();
  } catch {}
}

/** Android phones vibrate here. iPhones don’t let a website do it; there the tap itself gives a light tick (see Tap). */
function buzz(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {}
}

const SCALE = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568];
export const fx = {
  pop: (n = 3) => (tone(SCALE[n % SCALE.length] * 0.9, 0, 0.12, 0.08, SCALE[n % SCALE.length] * 1.35), buzz(14)),
  tick: (n = 0) => (tone(900 + n * 24, 0, 0.035, 0.035, 900 + n * 24, "triangle"), buzz(6)),
  go: () => (air(0.34, 400, 2400, 0.1), buzz(18)),
  swell: () => (air(1.1, 200, 3000, 0.13), buzz([10, 50, 14, 45, 18, 40, 24, 35, 32])),
  land: () => (tone(170, 0, 0.22, 0.2, 60), buzz(38)),
  word: () => (tone(784, 0, 0.1, 0.06), tone(1175, 0.08, 0.2, 0.06), buzz([12, 45, 18])),
  win: () => ([523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.085, 0.3, 0.07)), buzz([18, 40, 18, 40, 45])),
  soft: () => (tone(440, 0, 0.16, 0.06, 392), tone(349, 0.13, 0.24, 0.06), buzz([20, 60, 20])),
  station: (n: number) => (tone(SCALE[2 + n * 2], 0, 0.34, 0.09), tone(SCALE[2 + n * 2] * 2, 0.02, 0.2, 0.025), buzz(22)),
  meet: () => (tone(130, 0, 0.3, 0.2, 55), [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.12 + i * 0.07, 0.5, 0.06)), buzz([45, 60, 20, 40, 20, 40, 60])),
};
