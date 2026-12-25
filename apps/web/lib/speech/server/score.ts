/**
 * Pronunciation scoring on the server: our AI listening to the recording first, Lingolix (per syllable) as the backup.
 * Never throws; returns why it failed.
 * Web-standard only (Cloudflare-compatible).
 */
import { AiUnavailable, FAST_MODELS, generateSoon } from "@/lib/ai/gemini";
import { blog, errText } from "@/lib/billing/server/log";
import { normaliseLingolix, type LingolixResponse } from "@/lib/speech/acoustic";
import { AI_PRON_SCHEMA, AI_PRON_SYSTEM, aiPronPrompt, checkAgainstBlind, fromScores, normaliseAiPron, pronTargets } from "@/lib/speech/ai-pronunciation";
import { compareHeard } from "@/lib/speech/heard";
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

/**
 * What was said, transcribed WITHOUT seeing the target sentence (so it can't be imagined), in whatever language it was said,
 * with its English. null = couldn't tell.
 */
async function blindTranscript(data: string): Promise<{ text: string; en: string | null; model: string } | null> {
  try {
    const r = await generateSoon<{ text?: string; en?: string }>({
      system:
        "Transcribe this short recording of a learner of French exactly as spoken, word for word, keeping mistakes and wrong words. It is usually French; if another language was spoken, " +
        "write that language. Never correct, complete or guess words that were not clearly said. If there is no speech, return an empty text. Then `en`: what the text means in plain English.",
      user: "Transcribe.",
      parts: [{ inlineData: { mimeType: "audio/wav", data } }],
      schema: { type: "OBJECT", properties: { text: { type: "STRING" }, en: { type: "STRING" } }, required: ["text", "en"] },
      temperature: 0,
      thinking: "minimal",
      maxTokens: 400,
      budgetMs: 9_000,
      timeoutMs: 7_000,
      models: [...FAST_MODELS, "gemini-3.5-flash"],
    });
    if (typeof r.data?.text !== "string") return null;
    const clean = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, 400) : "");
    return { text: clean(r.data.text), en: clean(r.data.en) || null, model: r.model };
  } catch {
    return null;
  }
}

/** How long "which words were said" waits for "how they sounded" when the learner only needs the first (guided lessons). */
const SOUND_GRACE_MS = 1200;

/**
 * Two listeners at once: one writes down what was said without seeing the sentence, one scores how each word sounded.
 * `quick` (guided lessons): the answer goes out as soon as it is certain. A sentence that is mostly wrong needs no sound
 * score, and a late sound score is left out: the words that were said are then simply accepted.
 */
export async function scoreAi(wav: Uint8Array, sentence: string, quick = false): Promise<{ score: AcousticScore } | { error: string }> {
  if (!isWav(wav)) return { error: "not_wav" };
  const data = b64(wav);
  const sound = generateSoon<unknown>(
    {
      system: AI_PRON_SYSTEM,
      user: aiPronPrompt(sentence),
      parts: [{ inlineData: { mimeType: "audio/wav", data } }],
      schema: AI_PRON_SCHEMA,
      temperature: 0,
      thinking: "minimal",
      maxTokens: 600,
      budgetMs: 12_000,
      timeoutMs: 9_000,
      // the small models give every sentence 95, even a wrong one: only the larger one scores (measured 24 Dec)
      models: ["gemini-3.5-flash", "gemini-flash-latest"],
    },
    3000,
  ).then(
    (r) => ({ raw: r.data, model: r.model, error: null }),
    (e: unknown) => ({ raw: null, model: null, error: e }),
  );
  const blind = await blindTranscript(data);
  const target = pronTargets(sentence);
  const plain = () => ({ heard: sentence, words: target.map((word) => ({ word, score: 85 })) });
  const finish = (raw: object, model: string | null) => {
    const score = checkAgainstBlind(normaliseAiPron(raw, sentence), blind?.text ?? null);
    return { score: { ...score, model_version: model, text_en: blind?.en ?? null } };
  };
  if (quick && blind) {
    const { said } = compareHeard(target.join(" "), blind.text);
    if (said.filter(Boolean).length < said.length / 2) return finish(plain(), blind.model);
  }
  const s = quick && blind ? await Promise.race([sound, new Promise<null>((r) => setTimeout(() => r(null), SOUND_GRACE_MS))]) : await sound;
  const raw = s && fromScores(s.raw, sentence, sentence);
  if (raw) return finish(raw, s.model);
  if (s?.error) blog("warn", "ai_pronunciation_failed", { error: errText(s.error) });
  if (quick && blind) return finish(plain(), blind.model);
  return { error: s?.error instanceof AiUnavailable ? "ai_unavailable" : "ai_failed" };
}

/**
 * Our AI listener first (live check 15 Dec: it scored a clear native recording 91%, Lingolix 26% with "un" and "s'il" at 0;
 * Lingolix also has only 15 free audio minutes a month), Lingolix as the backup when the AI can't answer.
 */
export async function scorePronunciation(input: { bytes: Uint8Array; mime: string; wav: Uint8Array | null; sentence: string; quick?: boolean }) {
  const wav = input.wav ?? (isWav(input.bytes) ? input.bytes : null);
  let aiError = "no_wav";
  if (wav) {
    const ai = await scoreAi(wav, input.sentence, input.quick);
    if ("score" in ai) return { score: ai.score, via: "ai" as const };
    aiError = ai.error;
  }
  // a guided lesson doesn't use the backup scorer: say at once that the check didn't work
  if (input.quick) return { error: aiError };
  const lx = await scoreLingolix(input.bytes, input.mime, input.sentence);
  if ("score" in lx) return { score: lx.score, via: "lingolix" as const };
  return { error: `${aiError}+${lx.error}` };
}
