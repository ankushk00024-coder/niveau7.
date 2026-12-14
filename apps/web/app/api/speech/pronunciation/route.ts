/**
 * POST /api/speech/pronunciation — pronunciation scores for one recording of a target sentence.
 * multipart: audio (the browser's recording, ≤ 2 MB), wav (optional 16 kHz mono WAV copy made in the browser, ≤ 4 MB),
 * sentence. Signed-in learners only, daily quota `pronunciation`. Lingolix scores it sound by sound; when Lingolix is out of
 * free minutes, busy or down, our AI listens to the WAV and scores each word. Audio is processed once and never stored.
 */
import { guard, json } from "@/lib/ai/auth";
import { scorePronunciation } from "@/lib/speech/server/score";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const g = await guard(req, "pronunciation");
  if (g instanceof Response) return g;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "validation" }, 400);
  }
  const audio = form.get("audio");
  const wav = form.get("wav");
  const sentence = String(form.get("sentence") ?? "").trim();
  const main = audio instanceof Blob ? audio : wav instanceof Blob ? wav : null;
  if (!main || main.size < 1000 || main.size > 4_000_000 || sentence.length < 2 || sentence.length > 300) return json({ error: "validation" }, 400);
  const bytes = new Uint8Array(await main.arrayBuffer());
  const wavBytes = wav instanceof Blob && wav.size > 1000 && wav.size <= 4_000_000 ? new Uint8Array(await wav.arrayBuffer()) : null;
  const r = await scorePronunciation({ bytes, mime: main.type || "audio/webm", wav: wavBytes, sentence });
  if ("score" in r) return json({ ...r.score, via: r.via });
  return json({ error: "speech_failed", detail: r.error }, 503);
}
