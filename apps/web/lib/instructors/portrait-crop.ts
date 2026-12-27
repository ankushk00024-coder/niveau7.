/** Where the frame goes, so every teacher's head has the same size and place. Pure and tested; the picture work is in portrait.ts. */
export interface Box { x: number; y: number; w: number; h: number }
export type PhotoProblem = "no_face" | "many_faces" | "too_small" | "too_close";

/** The person fills this share of the frame: face height, and how far down its middle sits. */
export const FACE = 0.4;
export const FACE_MAX = 0.56;
export const MIDDLE = 0.45;
/** Faces under this many pixels come out blurred. */
export const MIN_FACE = 110;

/** One clear face. People far behind (much smaller faces) don't count. */
export function mainFace(faces: (Box & { score: number })[]): Box | PhotoProblem {
  const all = faces.filter((f) => f.score > 0.75).sort((a, b) => b.h - a.h);
  if (!all.length) return "no_face";
  if (all[1] && all[1].h > all[0].h * 0.6) return "many_faces";
  return all[0].h < MIN_FACE ? "too_small" : all[0];
}

/** Keeps the best of overlapping answers for the same face. */
export function distinct<T extends Box & { score: number }>(faces: T[]): T[] {
  const out: T[] = [];
  for (const f of [...faces].sort((a, b) => b.score - a.score)) {
    const same = out.some((o) => {
      const w = Math.min(f.x + f.w, o.x + o.w) - Math.max(f.x, o.x);
      const h = Math.min(f.y + f.h, o.y + o.h) - Math.max(f.y, o.y);
      return w > 0 && h > 0 && (w * h) / (f.w * f.h + o.w * o.h - w * h) > 0.3;
    });
    if (!same) out.push(f);
  }
  return out;
}

/**
 * The square to cut out. `solid(side, from, to)` says whether the person touches that edge of the photo between two positions:
 * there the frame moves in, so nobody ends in a straight line in the middle of the background.
 */
export function frame(face: Box, width: number, height: number, solid: (side: "left" | "right" | "top", from: number, to: number) => boolean): Box | "too_close" {
  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  if (solid("top", face.x, face.x + face.w)) return "too_close"; // the top of the head is cut off
  let side = Math.min(face.h / FACE, (height - cy) / (1 - MIDDLE)); // the body always reaches the bottom of the frame
  for (let i = 0; i < 40; i++) {
    const top = cy - side * MIDDLE;
    const bad = (cx - side / 2 < 0 && solid("left", top, top + side)) || (cx + side / 2 > width && solid("right", top, top + side));
    if (!bad) break;
    side *= 0.97;
  }
  if (face.h / side > FACE_MAX) return "too_close";
  return { x: cx - side / 2, y: cy - side * MIDDLE, w: side, h: side };
}
