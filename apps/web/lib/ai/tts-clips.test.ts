import { describe, expect, it } from "vitest";
import { shippedClips } from "./tts-clips";
import { cleanLines } from "./tts";

describe("shipped listening clips", () => {
  it("includes the bank and the story clips, each a valid voice request", () => {
    const clips = shippedClips();
    expect(clips.length).toBeGreaterThanOrEqual(22);
    expect(new Set(clips.map((c) => c.id)).size).toBe(clips.length);
    for (const c of clips) expect(cleanLines(c.lines), c.id).not.toBeNull();
  });
});
