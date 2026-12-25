/**
 * POST /api/speech/transcribe — what the learner said in a speaking task, transcribed from their recording by Gemini
 * (used when the browser's own speech recognition heard nothing or wasn't sure). multipart: audio (16 kHz mono WAV made
 * in the browser, ≤ 4 MB ≈ 2 min). Signed-in learners with speaking access, daily quota `stt`. Audio is sent once and not stored.
 * Web-standard only (Cloudflare-compatible).
 */
import { AiUnavailable, FAST_MODELS, generateSoon } from "@/lib/ai/gemini";
import { guard, json } from "@/lib/ai/auth";
import type { Schema } from "@/lib/ai/gemini";

const SCHEMA: Schema = {
  type: "OBJECT",
  properties: { text: { type: "STRING", description: "verbatim French transcript; empty if no speech" }, heard: { type: "BOOLEAN" } },
  required: ["text", "heard"],
};

function b64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A spoken sentence in the free "French from zero" lessons: short clips only (≤ 8 s), no Premium check, same daily quota. */
const LESSON_MAX_BYTES = 44 + 16000 * 2 * 8;

export async function POST(req: Request) {
  const lesson = req.headers.get("x-p7-purpose") === "lesson";
  if (Number(req.headers.get("content-length") ?? 0) > 4_500_000) return json({ error: "validation" }, 413);
  // the recording arrives while the account is being checked
  const [g, form] = await Promise.all([guard(req, "stt", { free: lesson }), req.formData().catch(() => null)]);
  if (g instanceof Response) return g;
  if (!form) return json({ error: "validation" }, 400);
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || audio.size < 2000 || audio.size > (lesson ? LESSON_MAX_BYTES : 4_000_000)) return json({ error: "validation" }, 400);
  const bytes = new Uint8Array(await audio.arrayBuffer());
  // only our own WAV (RIFF....WAVE)
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== "RIFF" || String.fromCharCode(...bytes.subarray(8, 12)) !== "WAVE") return json({ error: "validation" }, 400);
  try {
    const r = await generateSoon<{ text?: string; heard?: boolean }>({
      system:
        "You transcribe short spoken answers from adult learners of French (many with an accent from India, the Philippines, Africa, Latin America or the Middle East) " +
        "in a TEF/TCF Canada speaking exam. Write exactly what they said, verbatim, even if it is wrong or makes no sense: keep every mistake, hesitations like « euh » only when clear, " +
        "and words or whole sentences in English or another language as they were said. Do not correct, translate, summarise or add anything. If there is no speech, return an empty text and heard=false.",
      user: "Transcribe this recording.",
      parts: [{ inlineData: { mimeType: "audio/wav", data: b64(bytes) } }],
      schema: SCHEMA,
      temperature: 0,
      thinking: "minimal",
      maxTokens: 1200,
      budgetMs: 14_000, // the learner is waiting for the examiner: fail over to the next model quickly
      timeoutMs: 8_000,
      models: [...FAST_MODELS, "gemini-3.5-flash"],
    }, 1500 + bytes.length / 320); // + 100 ms for each second of speech
    const text = typeof r.data?.text === "string" ? r.data.text.replace(/\s+/g, " ").trim().slice(0, 2000) : "";
    return json({ text: r.data?.heard === false ? "" : text, model: r.model });
  } catch (e) {
    return json({ error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" }, 503);
  }
}
