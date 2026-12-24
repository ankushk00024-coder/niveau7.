import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = { ready: [] as unknown[][], clip: [] as { cast?: string; voice_set?: string; text: string }[], device: [] as string[], played: [] as string[] };
let have: (t: string) => string | null = () => null;
let made: (t: string) => Blob | null = () => null;
let set: "cast" | "shared" = "cast";
vi.mock("@/lib/data", () => ({
  data: {
    examinerClipUrls: async (s: string[], g: string, cast: string, chosen?: string) => (calls.ready.push([s, g, cast, chosen]), { urls: s.map((t) => have(t)), set: chosen ?? set }),
    naturalClip: async (stim: { cast?: string; voice_set?: string; text: string }) => (calls.clip.push(stim), made(stim.text)),
  },
}));
vi.mock("@/lib/speaking/tts", () => ({ estimateSpeechMs: () => 10, speak: (t: string) => (calls.device.push(t), { done: Promise.resolve(), cancel: () => {} }) }));

class FakeAudio {
  src = "";
  playbackRate = 1;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  pause() {}
  async play() {
    calls.played.push(this.src);
    setTimeout(() => this.onended?.(), 1);
  }
}

const o = { accent: "qc" as const, gender: "m" as const, persona: "jp", style: "warm" as const, speed: 1.1 };
beforeEach(() => {
  vi.resetModules();
  Object.assign(calls, { ready: [], clip: [], device: [], played: [] });
  set = "cast";
  have = () => null;
  made = () => null;
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("fetch", async (u: string) => ({ ok: true, blob: async () => new Blob([u]) }));
  URL.createObjectURL = () => `blob:${calls.played.length}`;
  URL.revokeObjectURL = () => {};
});

describe("one session, one voice", () => {
  it("plays every sentence in the character's own recordings, and a new sentence is asked for in that same voice", async () => {
    const { sayExaminer } = await import("./natural-voice");
    have = (t) => (t === "Bonjour." ? "https://x/1.wav" : null);
    made = () => new Blob(["new"]);
    await sayExaminer("Bonjour. Pourquoi tu veux y aller ?", o).done;
    expect(calls.played).toHaveLength(2);
    expect(calls.device).toEqual([]);
    expect(calls.clip.map((c) => [c.cast, c.voice_set])).toEqual([["jp", "cast"]]);
  });
  it("the set chosen first is kept for the whole visit", async () => {
    const { sayExaminer } = await import("./natural-voice");
    set = "shared";
    have = () => "https://x/1.wav";
    await sayExaminer("Bonjour.", o).done;
    set = "cast"; // the new voices are switched on in the middle of the conversation
    await sayExaminer("Au revoir.", o).done;
    expect(calls.ready[1][3]).toBe("shared");
  });
  it("once a character has been heard, a missing sentence is never said by the device's robotic voice", async () => {
    const { sayExaminer } = await import("./natural-voice");
    have = (t) => (t === "Bonjour." ? "https://x/1.wav" : null);
    await sayExaminer("Bonjour.", o).done;
    const onMissing = vi.fn();
    await sayExaminer("Il pleut souvent ici.", { ...o, onMissing }).done;
    expect(calls.device).toEqual([]);
    expect(onMissing).toHaveBeenCalledTimes(1);
  });
  it("a small reaction without a recording is left out; a lesson's Listen button always answers", async () => {
    const { sayExaminer } = await import("./natural-voice");
    have = (t) => (t.startsWith("Et ") ? "https://x/1.wav" : null);
    await sayExaminer("Ah, d’accord. Et le prix ?", o).done;
    expect([calls.played.length, calls.device.length, calls.clip.length]).toEqual([1, 0, 0]);
    await sayExaminer("Je lis beaucoup.", { ...o, device: true }).done;
    expect(calls.device).toEqual(["Je lis beaucoup."]);
  });
});
