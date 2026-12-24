import { describe, expect, it } from "vitest";
import { startVad, stepVad } from "./vad";

/** plays [level, ms] pieces at 60 looks a second; returns when it stopped (null = still open) and whether a voice was heard */
function play(...parts: [number, number][]) {
  let v = startVad(0);
  let now = 0;
  for (const [level, ms] of parts)
    for (const end = now + ms; now < end; ) {
      now += 16;
      const r = stepVad(v, level, now);
      v = r.v;
      if (r.done) return { at: now, heard: v.heard };
    }
  return { at: null, heard: v.heard };
}
const QUIET = 0.003;
const VOICE = 0.06;

describe("the mic knows when the learner is speaking", () => {
  it("the start chime and ten seconds of thinking never switch it off", () => {
    expect(play([0.09, 300], [QUIET, 10_000])).toEqual({ at: null, heard: false });
  });
  it("a click, a breath or a chair is not a voice", () => {
    expect(play([QUIET, 1000], [0.08, 90], [QUIET, 4000], [0.05, 120], [QUIET, 4000])).toEqual({ at: null, heard: false });
  });
  it("a noisy room is not a voice, and a voice in it still is", () => {
    expect(play([0.009, 8000]).heard).toBe(false);
    expect(play([0.02, 3000], [VOICE, 2000], [0.02, 1700])).toMatchObject({ heard: true });
    expect(play([0.02, 3000], [VOICE, 2000], [0.02, 1700]).at).not.toBeNull();
  });
  it("stops 1.5 s after a full answer, and waits longer after one or two words", () => {
    const full = play([QUIET, 800], [VOICE, 3000], [QUIET, 5000]).at!;
    expect(full - 3800).toBeGreaterThan(1400);
    expect(full - 3800).toBeLessThan(1700);
    const short = play([QUIET, 800], [VOICE, 600], [QUIET, 5000]).at!;
    expect(short - 1400).toBeGreaterThan(2200);
    expect(play([QUIET, 800], [VOICE, 600], [QUIET, 1900], [VOICE, 2000], [QUIET, 900]).at).toBeNull();
  });
  it("hears a quiet microphone", () => {
    expect(play([0.002, 800], [0.012, 2000], [0.002, 3000])).toMatchObject({ heard: true });
  });
});
