/**
 * POST /api/speech/pronunciation — pronunciation scores for one recording of a target sentence.
 * multipart: audio (the browser's recording, ≤ 2 MB), wav (optional 16 kHz mono WAV copy made in the browser, ≤ 4 MB),
 * sentence, quick=1 (guided lessons: which words were said, as fast as possible). One of audio / wav is enough. Signed-in learners only, daily quota `pronunciation`. Our AI listens to the WAV and scores each word; Lingolix
 * (sound by sound) is the backup when the AI can't answer. Audio is processed once and never stored.
 */
import { guard, json } from "@/lib/ai/auth";
import { scorePronunciation } from "@/lib/speech/server/score";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > 9_000_000) return json({ error: "validation" }, 413);
  // the recording arrives while the account is being checked
  const [g, form] = await Promise.all([guard(req, "pronunciation"), req.formData().catch(() => null)]);
  if (g instanceof Response) return g;
  if (!form) return json({ error: "validation" }, 400);
  const audio = form.get("audio");
  const wav = form.get("wav");
  const sentence = String(form.get("sentence") ?? "").trim();
  const main = audio instanceof Blob ? audio : wav instanceof Blob ? wav : null;
  if (!main || main.size < 1000 || main.size > 4_000_000 || sentence.length < 2 || sentence.length > 300) return json({ error: "validation" }, 400);
  const bytes = new Uint8Array(await main.arrayBuffer());
  const wavBytes = wav instanceof Blob && wav.size > 1000 && wav.size <= 4_000_000 ? new Uint8Array(await wav.arrayBuffer()) : null;
  const r = await scorePronunciation({ bytes, mime: main.type || "audio/webm", wav: wavBytes, sentence, quick: form.get("quick") === "1" });
  if ("score" in r) return json({ ...r.score, via: r.via });
  return json({ error: "speech_failed", detail: r.error }, 503);
}
