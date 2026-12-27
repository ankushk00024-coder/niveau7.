/**
 * The same look for every teacher photo: the real picture of the person, on the Parlé 7 pale blue, with the head always the same
 * size and in the same place. The face itself is never changed. Everything happens in this browser: only the finished picture is
 * uploaded. The tools in /public/portrait (about 22 MB, licences in NOTICE.txt) load only when a photo is picked.
 */
import { shrink } from "./image";
import { distinct, frame, mainFace, type Box, type PhotoProblem } from "./portrait-crop";

/** Same blue as the box behind the photo on the cards and the profile, so the photo has no visible edge. */
export const PHOTO_BLUE = "#dce6f5";
const SIDE = 800;

export class PhotoError extends Error {
  constructor(public problem: PhotoProblem) {
    super(problem);
  }
}
export const PHOTO_HELP: Record<PhotoProblem | "bad_file", { en: string; fr: string }> = {
  no_face: { en: "We can’t see a face clearly. Use a photo facing the camera, in good light.", fr: "On ne voit pas bien le visage. Prenez une photo de face, bien éclairée." },
  many_faces: { en: "There is more than one person. Use a photo with only you in it.", fr: "Il y a plusieurs personnes. Prenez une photo où vous êtes seul·e." },
  too_small: { en: "The face is too small. Use a closer or larger photo, not a screenshot.", fr: "Le visage est trop petit. Prenez une photo plus proche ou plus grande, pas une capture d’écran." },
  too_close: { en: "The photo is cropped too tightly. Use one that shows your whole head and your shoulders.", fr: "La photo est trop serrée. Prenez-en une où l’on voit toute la tête et les épaules." },
  bad_file: { en: "Use a JPG, PNG or WebP picture.", fr: "Utilisez une image JPG, PNG ou WebP." },
};
export const photoHelp = (e: unknown) => PHOTO_HELP[(e as Error)?.message as PhotoProblem] ?? null;

interface Tensor { data: Float32Array; dims: readonly number[] }
interface Session { inputNames: string[]; outputNames: string[]; run(feeds: Record<string, unknown>): Promise<Record<string, Tensor>> }
interface Ort {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => unknown;
  InferenceSession: { create(url: string, o: { executionProviders: string[] }): Promise<Session> };
}
let tools: Promise<{ ort: Ort; person: Session; face: Session }> | null = null;
/** Safe to call early (when the file window opens), so the wait is shorter. */
export function loadPortraitTools() {
  tools ??= (async () => {
    const url = "/portrait/ort.wasm.min.mjs";
    const ort = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as Ort;
    ort.env.wasm.wasmPaths = "/portrait/";
    ort.env.wasm.numThreads = 1;
    const o = { executionProviders: ["wasm"] };
    const [person, face] = [await ort.InferenceSession.create("/portrait/person.onnx", o), await ort.InferenceSession.create("/portrait/face.onnx", o)];
    return { ort, person, face };
  })();
  tools.catch(() => (tools = null)); // a lost connection can be tried again
  return tools;
}

const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
/** The picture as numbers, colours in separate layers. */
function pixels(img: CanvasImageSource, w: number, h: number, scale: number) {
  const g = canvas(w, h).getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff";
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  const p = g.getImageData(0, 0, w, h).data;
  const out = new Float32Array(3 * w * h);
  for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) out[c * w * h + i] = (p[i * 4 + c] - 127) / scale;
  return out;
}

/** Throws PhotoError when the photo itself is the problem, any other error when this browser can't do it. */
async function compose(photo: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const { ort, person, face } = await loadPortraitTools();
  const [PW, PH] = [photo.width, photo.height];

  // the face finder wants a 4:3 picture, so the photo sits in one without being stretched
  const k = Math.min(320 / PW, 240 / PH);
  const pad = canvas(320, 240);
  pad.getContext("2d")!.drawImage(photo, 0, 0, PW * k, PH * k);
  const f = await face.run({ [face.inputNames[0]]: new ort.Tensor("float32", pixels(pad, 320, 240, 128), [1, 3, 240, 320]) });
  const scores = f.scores.data;
  const boxes = f.boxes.data;
  const found: (Box & { score: number })[] = [];
  for (let i = 0; i < scores.length / 2; i++) {
    if (scores[i * 2 + 1] < 0.6) continue;
    const [x1, y1, x2, y2] = [(boxes[i * 4] * 320) / k, (boxes[i * 4 + 1] * 240) / k, (boxes[i * 4 + 2] * 320) / k, (boxes[i * 4 + 3] * 240) / k];
    found.push({ x: x1, y: y1, w: x2 - x1, h: y2 - y1, score: scores[i * 2 + 1] });
  }
  const main = mainFace(distinct(found));
  if (typeof main === "string") throw new PhotoError(main);

  // only the part around the person, so the outline is just as sharp when they stand far from the camera
  const reach = main.h * 1.9;
  const [cx, cy] = [main.x + main.w / 2, main.y + main.h / 2];
  const [ox, oy] = [Math.max(0, Math.round(cx - reach)), Math.max(0, Math.round(cy - reach))];
  const [W, H] = [Math.min(PW, Math.round(cx + reach)) - ox, Math.min(PH, Math.round(cy + reach)) - oy];
  const img = canvas(W, H);
  img.getContext("2d")!.drawImage(photo, -ox, -oy);
  const near = { ...main, x: main.x - ox, y: main.y - oy };

  // which parts of the picture are the person (0 = background, 1 = person)
  const s = 512 / Math.min(W, H);
  const round = (n: number) => Math.min(1024, Math.max(256, Math.round((n * s) / 32) * 32));
  const [mw, mh] = [round(W), round(H)];
  const r = await person.run({ [person.inputNames[0]]: new ort.Tensor("float32", pixels(img, mw, mh, 127.5), [1, 3, mh, mw]) });
  const alpha = r[person.outputNames[0]].data;
  const at = (x: number, y: number) => alpha[Math.min(mh - 1, Math.max(0, Math.round(y))) * mw + Math.min(mw - 1, Math.max(0, Math.round(x)))];
  const cut = frame(near, W, H, (side, from, to) => {
    const across = side === "top";
    const [n, full, small] = across ? [mw, W, mw] : [mh, H, mh];
    for (let i = Math.max(0, Math.floor((from / full) * small)); i < Math.min(n, (to / full) * small); i++) {
      if ((across ? at(i, 2) : at(side === "left" ? 2 : mw - 3, i)) > 0.5) return true;
    }
    return false;
  });
  if (cut === "too_close") throw new PhotoError(cut);

  const mask = canvas(mw, mh);
  const mg = mask.getContext("2d")!;
  const md = mg.createImageData(mw, mh);
  // a slightly firmer edge, so the old background doesn't glow around the hair
  for (let i = 0; i < alpha.length; i++) md.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, (alpha[i] - 0.12) / 0.8));
  mg.putImageData(md, 0, 0);

  const out = canvas(SIDE, SIDE);
  const g = out.getContext("2d")!;
  const z = SIDE / cut.w;
  g.imageSmoothingQuality = "high";
  const place = (x: CanvasImageSource) => g.drawImage(x, -cut.x * z, -cut.y * z, W * z, H * z);
  place(mask);
  g.globalCompositeOperation = "source-in";
  place(img);
  g.globalCompositeOperation = "destination-over";
  g.fillStyle = PHOTO_BLUE;
  g.fillRect(0, 0, SIDE, SIDE);
  return out;
}

/** The finished photo as a JPEG address. `styled` is false when this browser couldn't do it and the photo is only cropped. */
export async function portrait(file: Blob): Promise<{ image: string; styled: boolean }> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("bad_file");
  const raw = await createImageBitmap(file).catch(() => {
    throw new Error("bad_file");
  });
  const k = Math.min(1, 1800 / Math.max(raw.width, raw.height)); // big phone photos: enough detail, less memory
  const img = canvas(Math.round(raw.width * k), Math.round(raw.height * k));
  const g = img.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(raw, 0, 0, img.width, img.height);
  raw.close();
  try {
    return { image: (await compose(img)).toDataURL("image/jpeg", 0.88), styled: true };
  } catch (e) {
    if (e instanceof PhotoError) throw e;
    return { image: await shrink(new File([file], "photo", { type: file.type })), styled: false };
  }
}
