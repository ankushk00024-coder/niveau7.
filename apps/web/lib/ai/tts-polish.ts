/**
 * Makes separate recordings sound like one person talking (pure, tested). Each examiner sentence is its own file: measured on
 * 271 of them, the loudness varied by 10 dB and the silence between two sentences was about 0.6 s, which sounds chopped up.
 * Every recording gets the same loudness, a short natural pause at its ends and soft edges. The voice itself isn't changed.
 */
const TARGET_DB = -18; // loudness of the spoken parts
const PEAK = 0.89; // −1 dB: never clips
const LEAD_S = 0.05;
const TAIL_S = 0.18;
const FADE_S = 0.008;

/** 16-bit mono WAV with a plain 44-byte header (what pcmToWav writes); anything else comes back unchanged. */
export function polishSpeech(wav: Uint8Array): Uint8Array {
  if (wav.length < 44 + 4800) return wav;
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const tag = (o: number) => String.fromCharCode(wav[o], wav[o + 1], wav[o + 2], wav[o + 3]);
  if (tag(0) !== "RIFF" || tag(36) !== "data" || v.getUint16(22, true) !== 1 || v.getUint16(34, true) !== 16) return wav;
  const rate = v.getUint32(24, true);
  const n = Math.floor((wav.length - 44) / 2);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = v.getInt16(44 + i * 2, true) / 32768;

  const size = Math.max(1, Math.round(rate * 0.01));
  const level: number[] = [];
  for (let i = 0; i + size <= n; i += size) {
    let e = 0;
    for (let k = i; k < i + size; k++) e += x[k] * x[k];
    level.push(Math.sqrt(e / size));
  }
  const top = level.reduce((a, b) => Math.max(a, b), 0);
  if (top < 0.005) return wav; // silence: leave it to the checks
  // edges: 34 dB under the loudest moment, so soft last syllables and breaths are kept
  const first = level.findIndex((l) => l > top * 0.02);
  let last = level.length - 1;
  while (last > first && level[last] <= top * 0.02) last--;
  const from = Math.max(0, first * size - Math.round(LEAD_S * rate));
  const to = Math.min(n, (last + 1) * size + Math.round(TAIL_S * rate));

  const spoken = level.filter((l) => l > top * 0.12);
  const loud = Math.sqrt(spoken.reduce((s, l) => s + l * l, 0) / spoken.length);
  let peak = 0;
  for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(x[i]));
  const gain = Math.min(10 ** (TARGET_DB / 20) / loud, PEAK / peak);

  const len = to - from;
  const out = new Uint8Array(44 + len * 2);
  out.set(wav.subarray(0, 44));
  const o = new DataView(out.buffer);
  o.setUint32(4, 36 + len * 2, true);
  o.setUint32(40, len * 2, true);
  const fade = Math.max(1, Math.round(FADE_S * rate));
  for (let i = 0; i < len; i++) {
    const edge = Math.min(1, i / fade, (len - 1 - i) / fade);
    o.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, x[from + i] * gain * edge)) * 32767), true);
  }
  return out;
}
