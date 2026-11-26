/**
 * POST /api/speech/pronunciation — sound-based pronunciation scoring (Lingolix, per syllable, French).
 * multipart: audio (≤ 2 MB, ≤ 60 s), sentence (target text). Signed-in learners only, daily quota.
 * The audio is forwarded once and never stored by us; Lingolix processes it in memory (Germany) and discards it.
 */
import { guard, json } from "@/lib/ai/auth";
import { normaliseLingolix, type LingolixResponse } from "@/lib/speech/acoustic";

const LX = "https://api.lingolix.com/api/pronunciation/v3/check";

export async function POST(req: Request) {
  const key = process.env.LINGOLIX_API_KEY;
  if (!key) return json({ error: "speech_not_configured" }, 503);
  const g = await guard(req, "pronunciation");
  if (g instanceof Response) return g;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "validation" }, 400);
  }
  const audio = form.get("audio");
  const sentence = String(form.get("sentence") ?? "").trim();
  if (!(audio instanceof Blob) || audio.size < 1000 || audio.size > 2_000_000 || !/^(audio|video)\//.test(audio.type || "audio/webm") || sentence.length < 2 || sentence.length > 300) {
    return json({ error: "validation" }, 400);
  }
  const out = new FormData();
  out.append("speechdata", audio, audio.type.includes("wav") ? "speech.wav" : audio.type.includes("mp4") ? "speech.m4a" : audio.type.includes("ogg") ? "speech.ogg" : "speech.webm");
  out.append("sentence", sentence);
  out.append("language_code", "fr");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25_000);
  try {
    const r = await fetch(LX, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: out, signal: ctl.signal });
    if (!r.ok) {
      // 402/429 = provider quota (free tier: 15 min of audio / month) → the client falls back to transcript scoring
      return json({ error: r.status === 402 || r.status === 429 ? "speech_quota" : "speech_failed", status: r.status }, r.status === 400 ? 400 : 503);
    }
    return json(normaliseLingolix((await r.json()) as LingolixResponse));
  } catch {
    return json({ error: "speech_unavailable" }, 503);
  } finally {
    clearTimeout(timer);
  }
}
