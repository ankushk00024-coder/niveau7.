import { describe, expect, it } from "vitest";
import { distinct, FACE, frame, mainFace, MIDDLE } from "./portrait-crop";

const free = () => false;
const face = { x: 400, y: 300, w: 200, h: 260 };

describe("teacher photo frame", () => {
  it("puts every face at the same size and place", () => {
    for (const f of [face, { x: 900, y: 500, w: 340, h: 420 }]) {
      const c = frame(f, 3000, 3000, free);
      if (typeof c === "string") throw new Error(c);
      expect(f.h / c.h).toBeCloseTo(FACE);
      expect((f.y + f.h / 2 - c.y) / c.h).toBeCloseTo(MIDDLE);
      expect((f.x + f.w / 2 - c.x) / c.w).toBeCloseTo(0.5);
    }
  });
  it("never goes below the photo, so the body reaches the bottom", () => {
    const c = frame(face, 1000, 800, free);
    if (typeof c === "string") throw new Error(c);
    expect(c.y + c.h).toBeLessThanOrEqual(800.001);
  });
  it("moves in when the shoulders touch the side of the photo, and leaves an empty side alone", () => {
    const f = { x: 200, y: 300, w: 200, h: 260 };
    const wide = frame(f, 3000, 3000, free);
    const tight = frame(f, 3000, 3000, (s) => s === "left");
    if (typeof wide === "string" || typeof tight === "string") throw new Error("frame");
    expect(wide.x).toBeLessThan(0);
    expect(tight.x).toBeGreaterThanOrEqual(-0.001);
  });
  it("refuses a cut-off head or a photo with no room around the face", () => {
    expect(frame(face, 1000, 2000, (s) => s === "top")).toBe("too_close");
    expect(frame(face, 1000, 600, free)).toBe("too_close");
  });
  it("wants one clear face, and ignores small ones far behind", () => {
    const a = { ...face, score: 0.99 };
    expect(mainFace([])).toBe("no_face");
    expect(mainFace([a, { ...a, x: 900 }])).toBe("many_faces");
    expect(mainFace([a, { x: 900, y: 0, w: 40, h: 50, score: 0.9 }])).toMatchObject(face);
    expect(mainFace([{ ...a, w: 50, h: 60 }])).toBe("too_small");
    expect(distinct([a, { ...a, x: 405, score: 0.8 }, { ...a, x: 900 }])).toHaveLength(2);
  });
});
