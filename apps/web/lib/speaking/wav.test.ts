import { describe, expect, it } from "vitest";
import { pcmToWav16k } from "./wav";

const tone = (secs: number, rate: number, amp = 0.2) => {
  const n = Math.round(secs * rate);
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = amp * Math.sin((2 * Math.PI * 220 * i) / rate);
  return a;
};

describe("raw mic sound → 16 kHz WAV", () => {
  it("builds a valid 16 kHz mono 16-bit WAV of the right length from 48 kHz chunks", async () => {
    const all = tone(2, 48000);
    const chunks = [all.subarray(0, 4096), all.subarray(4096, 50000), all.subarray(50000)].map((c) => new Float32Array(c));
    const wav = pcmToWav16k(chunks, 48000)!;
    const b = new Uint8Array(await wav.arrayBuffer());
    const v = new DataView(b.buffer);
    expect(String.fromCharCode(...b.subarray(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...b.subarray(8, 12))).toBe("WAVE");
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(40, true)).toBe(32000 * 2); // 2 s × 16 000 samples × 2 bytes
    expect(wav.type).toBe("audio/wav");
  });
  it("works from Safari's 44.1 kHz too, and lifts a quiet mic", async () => {
    const wav = pcmToWav16k([tone(1, 44100, 0.05)], 44100)!;
    const v = new DataView(await wav.arrayBuffer());
    let peak = 0;
    for (let i = 44; i < v.byteLength; i += 2) peak = Math.max(peak, Math.abs(v.getInt16(i, true)));
    expect(v.getUint32(40, true)).toBe(16000 * 2);
    expect(peak / 32767).toBeGreaterThan(0.15); // normalised up from 0.05
  });
  it("returns null for nothing or a click (< 0.3 s)", () => {
    expect(pcmToWav16k([], 48000)).toBeNull();
    expect(pcmToWav16k([tone(0.1, 48000)], 48000)).toBeNull();
  });
});
