/**
 * Pronunciation scoring on the server: our AI listening to the recording first, Lingolix (per syllable) as the backup.
 * Never throws; returns why it failed.
 * Web-standard only (Cloudflare-compatible).
 */
import { AiUnavailable, FAST_MODELS, generate } from "@/lib/ai/gemini";
import { blog, errText } from "@/lib/billing/server/log";
import { normaliseLingolix, type LingolixResponse } from "@/lib/speech/acoustic";
import { AI_PRON_SCHEMA, AI_PRON_SYSTEM, aiPronPrompt, checkAgainstBlind, normaliseAiPron } from "@/lib/speech/ai-pronunciation";
import type { AcousticScore } from "@/lib/types";

if (typeof window !== "undefined") throw new Error("server-only");

const LX = "https://api.lingolix.com/api/pronunciation/v3/check";
/** After Lingolix says "out of minutes" we skip it for a while instead of making every learner wait for a refusal. */
let lxPausedUntil = 0;

export const isWav = (b: Uint8Array) => b.length > 44 && String.fromCharCode(...b.subarray(0, 4)) === "RIFF" && String.fromCharCode(...b.subarray(8, 12)) === "WAVE";

function b64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function scoreLingolix(bytes: Uint8Array, mime: string, sentence: string): Promise<{ score: AcousticScore } | { error: string; status?: number }> {
  const key = process.env.LINGOLIX_API_KEY;
  if (!key) return { error: "not_configured" };
  if (Date.now() < lxPausedUntil) return { error: "paused" };
  const out = new FormData();
  const name = mime.includes("wav") ? "speech.wav" : mime.includes("mp4") ? "speech.m4a" : mime.includes("ogg") ? "speech.ogg" : "speech.webm";
  out.append("speechdata", new Blob([new Uint8Array(bytes)], { type: mime || "audio/wav" }), name);
  out.append("sentence", sentence);
  out.append("language_code", "fr");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15_000);
  try {
    const r = await fetch(LX, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: out, signal: ctl.signal });
    if (!r.ok) {
      const body = (await r.text().catch(() => "")).slice(0, 160);
      if (r.status === 402 || r.status === 429 || r.status === 403) lxPausedUntil = Date.now() + 30 * 60_000;
      blog("warn", "lingolix_failed", { status: r.status, body });
      return { error: "lingolix_failed", status: r.status };
    }
    return { score: normaliseLingolix((await r.json()) as LingolixResponse) };
  } catch (e) {
    blog("warn", "lingolix_unreachable", { error: errText(e) });
    return { error: "lingolix_unreachable" };
  } finally {
    clearTimeout(timer);
  }
}

/** What was said, transcribed WITHOUT seeing the target sentence (so it can't be imagined). null = couldn't tell. */
async function blindTranscript(data: string): Promise<string | null> {
  try {
    const r = await generate<{ text?: string }>({
      system: "Transcribe this short French recording exactly as spoken, keeping mistakes. Do not guess or complete words that were not clearly said. If there is no speech, return an empty text.",
      user: "Transcribe.",
      parts: [{ inlineData: { mimeType: "audio/wav", data } }],
      schema: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] },
      temperature: 0,
      maxTokens: 400,
      budgetMs: 20_000,
      timeoutMs: 15_000,
      models: [...FAST_MODELS, "gemini-3.5-flash"],
    });
    return typeof r.data?.text === "string" ? r.data.text.replace(/\s+/g, " ").trim() : null;
  } catch {
    return null;
  }
}

export async function scoreAi(wav: Uint8Array, sentence: string): Promise<{ score: AcousticScore } | { error: string }> {
  if (!isWav(wav)) return { error: "not_wav" };
  const data = b64(wav);
  try {
    // scored with the target, and checked against a blind transcript made at the same time
    const [r, blind] = await Promise.all([
      generate<unknown>({
        system: AI_PRON_SYSTEM,
        user: aiPronPrompt(sentence),
        parts: [{ inlineData: { mimeType: "audio/wav", data } }],
        schema: AI_PRON_SCHEMA,
        temperature: 0,
        maxTokens: 1500,
        budgetMs: 22_000,
        timeoutMs: 16_000,
        models: ["gemini-3.5-flash", ...FAST_MODELS],
      }),
      blindTranscript(data),
    ]);
    const score = checkAgainstBlind(normaliseAiPron(r.data, sentence), blind);
    score.model_version = r.model;
    return { score };
  } catch (e) {
    blog("warn", "ai_pronunciation_failed", { error: errText(e) });
    return { error: e instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" };
  }
}

/**
 * Our AI listener first (live check 15 Dec: it scored a clear native recording 91%, Lingolix 26% with "un" and "s'il" at 0;
 * Lingolix also has only 15 free audio minutes a month), Lingolix as the backup when the AI can't answer.
 */
export async function scorePronunciation(input: { bytes: Uint8Array; mime: string; wav: Uint8Array | null; sentence: string }) {
  const wav = input.wav ?? (isWav(input.bytes) ? input.bytes : null);
  let aiError = "no_wav";
  if (wav) {
    const ai = await scoreAi(wav, input.sentence);
    if ("score" in ai) return { score: ai.score, via: "ai" as const };
    aiError = ai.error;
  }
  const lx = await scoreLingolix(input.bytes, input.mime, input.sentence);
  if ("score" in lx) return { score: lx.score, via: "lingolix" as const };
  return { error: `${aiError}+${lx.error}` };
}
