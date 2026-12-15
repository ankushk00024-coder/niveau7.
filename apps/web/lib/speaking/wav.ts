"use client";
/**
 * Turns a browser recording (webm/opus or mp4/aac) into a small 16 kHz mono 16-bit WAV — a format every speech model
 * reads. ~32 KB per second, so a 60-second answer is ~2 MB. Returns null when the browser can't decode the recording.
 */
/** Raw mic sound (Float32 chunks at `rate` Hz) → 16 kHz mono 16-bit WAV, gently normalised. Pure; null when < 0.3 s. */
export function pcmToWav16k(chunks: Float32Array[], rate: number, maxSeconds = 120): Blob | null {
  const total = chunks.reduce((a, c) => a + c.length, 0);
  if (!total || total / rate < 0.3) return null;
  const outLen = Math.min(Math.floor((total * 16000) / rate), maxSeconds * 16000);
  const out = new Float32Array(outLen);
  const flat = new Float32Array(total);
  let o = 0;
  for (const c of chunks) (flat.set(c, o), (o += c.length));
  const step = rate / 16000;
  for (let i = 0; i < outLen; i++) {
    // average the source samples that fall into this output sample (simple low-pass + resample)
    const a = Math.floor(i * step);
    const b = Math.min(total, Math.max(a + 1, Math.floor((i + 1) * step)));
    let s = 0;
    for (let k = a; k < b; k++) s += flat[k];
    out[i] = s / (b - a);
  }
  return encodeWav(out, 16000);
}

function encodeWav(out: Float32Array, rate: number): Blob {
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const gain = peak > 0 && peak < 0.5 ? Math.min(4, 0.9 / peak) : 1;
  const buf = new ArrayBuffer(44 + out.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + out.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, out.length * 2, true);
  for (let i = 0; i < out.length; i++) {
    const s = Math.max(-1, Math.min(1, out[i] * gain));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

export async function toWav16k(blob: Blob, maxSeconds = 120): Promise<Blob | null> {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    void ctx.close().catch(() => {});
    const secs = Math.min(maxSeconds, decoded.duration);
    if (secs < 0.3) return null;
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.ceil(secs * rate), rate);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const out = (await off.startRendering()).getChannelData(0);
    // gentle normalisation so quiet microphones still come through clearly
    let peak = 0;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
    const gain = peak > 0 && peak < 0.5 ? Math.min(4, 0.9 / peak) : 1;
    const buf = new ArrayBuffer(44 + out.length * 2);
    const v = new DataView(buf);
    const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF");
    v.setUint32(4, 36 + out.length * 2, true);
    w(8, "WAVE");
    w(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, rate, true);
    v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    w(36, "data");
    v.setUint32(40, out.length * 2, true);
    for (let i = 0; i < out.length; i++) {
      const s = Math.max(-1, Math.min(1, out[i] * gain));
      v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Blob([buf], { type: "audio/wav" });
  } catch {
    return null;
  }
}
