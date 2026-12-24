/**
 * When has the learner started, and finished, speaking? (pure, tested)
 * A mic also hears the start chime, the end of the examiner's voice, a breath, a chair. None of those may count as "started
 * speaking", or the mic would switch itself off 1.5 s after the first tap while the learner is still thinking.
 */
export const IGNORE_START_MS = 400; // our own chime
const ONSET_MS = 200; // this much voice before we believe it
const SHORT_SPEECH_MS = 1200;
/** silence that ends an answer; `short` = after only a word or two, when people stop to think */
export type Pause = { end: number; short: number };
export const CONVERSATION: Pause = { end: 1500, short: 2300 };
/** repeating one known sentence: nothing to think about, so the check starts sooner */
export const ONE_SENTENCE: Pause = { end: 900, short: 1300 };
const MIN_LEVEL = 0.0097;

export type Vad = { t0: number; at: number; floor: number; run: number; spoke: number; heard: boolean; last: number };
export const startVad = (now: number): Vad => ({ t0: now, at: now, floor: 0.004, run: 0, spoke: 0, heard: false, last: now });

/** One look at the mic level (RMS 0–1). Returns the new state and whether the answer is finished. */
export function stepVad(v: Vad, rms: number, now: number, pause: Pause = CONVERSATION): { v: Vad; done: boolean } {
  const dt = Math.min(100, Math.max(0, now - v.at));
  if (now - v.t0 < IGNORE_START_MS) return { v: { ...v, at: now }, done: false };
  // the room's own noise: falls fast, rises slowly, and never so high that a voice is missed
  const floor = Math.min(0.02, v.floor + (rms - v.floor) * (rms < v.floor ? 0.3 : dt / 5000));
  const voiced = rms > Math.max(MIN_LEVEL, floor * 2.5);
  const run = voiced ? v.run + dt : Math.max(0, v.run - dt);
  const heard = v.heard || run >= ONSET_MS;
  const next: Vad = { ...v, at: now, floor, run: Math.min(run, 2 * ONSET_MS), spoke: v.spoke + (voiced ? dt : 0), heard, last: voiced ? now : v.last };
  return { v: next, done: heard && now - next.last > (next.spoke < SHORT_SPEECH_MS ? pause.short : pause.end) };
}
