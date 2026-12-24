/**
 * Natural voices for listening clips (server only): Gemini text-to-speech. The browser's built-in voices sound robotic,
 * differ on every device and sometimes stay silent in Chrome; a clip made once here is stored and played everywhere as
 * a plain audio file. Web-standard only (Cloudflare-compatible). Never import from client code: it reads GEMINI_API_KEY.
 */
import type { ListenAccent } from "@/lib/types";
import { FAST_MODELS, generate } from "./gemini";
import { FRIEND, OPENING_WARM, OPENING_WARM_TU, REACT } from "@/lib/speaking/examiner-lines";
import { polishSpeech } from "./tts-polish";
import { durationFits, transcriptMatches, wavSeconds } from "./tts-check";

export type TtsLine = { speaker: string; gender: "f" | "m"; text: string };

/** Warm, natural voices (Gemini prebuilt voice names). Two per gender so a two-person dialogue never shares a voice. */
export const TTS_VOICES = { f: ["Sulafat", "Achernar"], m: ["Achird", "Algieba"] } as const;

const STYLE: Record<ListenAccent, { en: string }> = {
  qc: { en: "Canadian French from Québec (a natural Québécois accent)" },
  acadian: { en: "Canadian French from New Brunswick (a soft Acadian accent)" },
  on: { en: "Canadian French from Ontario (Franco-Ontarian accent)" },
  west_africa: { en: "French as spoken in West Africa (for example Senegal or Côte d'Ivoire)" },
  fr_eu: { en: "standard French from France" },
};

export const MAX_TTS_CHARS = 3000;
export const MAX_TTS_LINES = 16;

/** Cleans and bounds the input; null when it isn't a valid clip. */
export function cleanLines(raw: unknown): TtsLine[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > MAX_TTS_LINES) return null;
  const out: TtsLine[] = [];
  let total = 0;
  for (const r of raw) {
    if (!r || typeof r !== "object") return null;
    const o = r as Record<string, unknown>;
    const text = typeof o.text === "string" ? o.text.replace(/\s+/g, " ").trim() : "";
    const speaker = typeof o.speaker === "string" ? o.speaker.replace(/[^\p{L}\p{N} '’-]/gu, "").trim().slice(0, 40) : "";
    const gender = o.gender === "m" ? "m" : "f";
    if (!text) continue;
    total += text.length;
    out.push({ speaker, gender, text });
  }
  if (!out.length || total > MAX_TTS_CHARS) return null;
  return out;
}

export function isAccent(x: unknown): x is ListenAccent {
  return typeof x === "string" && x in STYLE;
}

/**
 * The request body for one clip. One speaker → one voice; two or more → Gemini's two-voice dialogue mode, people grouped
 * into two voices (by gender when possible) so a conversation sounds like a conversation.
 * `styled` adds one short direction in the format the speech model expects ("Say in … :"); `bare` sends only the French
 * text (dialogues keep the bare minimum needed for two voices). A long English paragraph got read aloud once: keep these short,
 * and every recording is checked before it is stored (`verifyRecording`).
 */
export type Delivery = "examiner";
/** Examiner sentences are one shared set of recordings, filed under this accent whatever accent the learner picked. */
export const EXAMINER_ACCENT: ListenAccent = "qc";
/** Version of the examiner recordings (part of the file name). */
export const EXAMINER_CLIPS = "v5-examiner";
/** The set before it: still played until each sentence has its new file, so no session falls back to the device voice. */
export const EXAMINER_CLIPS_BEFORE = "v4-examiner";
/**
 * Which speech models speak the examiner, best first. One family leads, so a session keeps the same tone from line to line.
 * The 3.8 models read the "Say warmly:" cue aloud almost every time (24 Dec logs) — they only ever get the bare French text.
 */
export function examinerPlan(models: string[], fast = false): { model: string; mode: "styled" | "bare" }[] {
  const rank = (m: string) => (/3\.1/.test(m) ? 0 : /2\.5.*flash/.test(m) ? 1 : /3\.8/.test(m) && !/lite/.test(m) ? 2 : /lite/.test(m) ? 3 : 4);
  const order = [...models].sort((a, b) => rank(a) - rank(b));
  const styled = fast ? [] : order.filter((m) => !/3\.8/.test(m)).map((model) => ({ model, mode: "styled" as const }));
  return [...styled, ...order.map((model) => ({ model, mode: "bare" as const }))];
}
/** The speaking examiner: a real person across the table — warm, expressive, natural intonation (questions rise, reactions sound genuine). */
// Kept to the short cue form the speech models are trained on ("Say cheerfully: …"): a long direction (13–15 s takes for 1-s
// sentences, 24 Dec) gets read aloud. The voice and the French text already set the language; the cue only adds warmth.
// One adverb per kind of line, so a reaction sounds pleased, a comforting word soft and a question curious.
const FRIEND_LINES = Object.values(FRIEND).flat();
export function examinerCue(text: string): string {
  const among = (bank: readonly string[]) => bank.some((l) => l.includes(text));
  if (among(REACT.positive) || among(REACT.surprise)) return "Say cheerfully:";
  if (among(REACT.empathy) || among([OPENING_WARM, OPENING_WARM_TU])) return "Say gently:";
  if (among(FRIEND_LINES)) return "Say playfully:";
  return /\?$/.test(text.trim()) ? "Say curiously:" : "Say warmly:";
}

export function buildTtsBody(lines: TtsLine[], accent: ListenAccent, mode: "styled" | "bare" = "styled", delivery?: Delivery) {
  const names = [...new Set(lines.map((l) => l.speaker || "_"))];
  if (names.length < 2) {
    const g = lines[0].gender;
    const text = lines.map((l) => l.text).join("\n");
    const direction = delivery === "examiner" ? examinerCue(text) : `Say in a warm, natural voice, in ${STYLE[accent].en}:`;
    return {
      contents: [{ parts: [{ text: mode === "styled" ? `${direction}\n${text}` : text }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICES[g][0] } } } },
    };
  }
  // two voices: the first speaker is "A"; "B" is the first speaker of the other gender if there is one, else the second speaker
  const genderOf = new Map(lines.map((l) => [l.speaker || "_", l.gender]));
  const first = names[0];
  const second = names.find((n) => genderOf.get(n) !== genderOf.get(first)) ?? names[1];
  const slot = (n: string) => (n === first ? "A" : n === second ? "B" : genderOf.get(n) === genderOf.get(first) ? "A" : "B");
  const gA = genderOf.get(first)!;
  const gB = genderOf.get(second)!;
  const voiceA = TTS_VOICES[gA][0];
  const voiceB = gB === gA ? TTS_VOICES[gB][1] : TTS_VOICES[gB][0];
  const script = lines.map((l) => `Speaker ${slot(l.speaker || "_")}: ${l.text}`).join("\n");
  const head = mode === "styled" ? `TTS the following conversation between Speaker A and Speaker B, in ${STYLE[accent].en}:` : "TTS the following conversation between Speaker A and Speaker B:";
  return {
    contents: [{ parts: [{ text: `${head}\n${script}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        multiSpeakerVoiceConfig: {
          speakerVoiceConfigs: [
            { speaker: "Speaker A", voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceA } } },
            { speaker: "Speaker B", voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceB } } },
          ],
        },
      },
    },
  };
}

/** Wraps raw 16-bit little-endian mono PCM in a WAV header (every browser plays WAV). */
export function pcmToWav(pcm: Uint8Array, sampleRate = 24000, channels = 1, bits = 16): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const v = new DataView(out.buffer);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  w(8, "WAVE");
  w(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, (sampleRate * channels * bits) / 8, true);
  v.setUint16(32, (channels * bits) / 8, true);
  v.setUint16(34, bits, true);
  w(36, "data");
  v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

/** "audio/L16;codec=pcm;rate=24000" → 24000. */
export function rateOf(mime: string | undefined) {
  const m = /rate=(\d+)/.exec(mime ?? "");
  return m ? Number(m[1]) : 24000;
}

/** Stable name for a clip: same text, speakers, accent and voices → same file, shared by every learner. */
export async function clipKey(lines: TtsLine[], accent: ListenAccent, version = "v2") {
  const data = new TextEncoder().encode(JSON.stringify([version, accent, TTS_VOICES, lines.map((l) => [l.speaker, l.gender, l.text])]));
  const h = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ── calling Gemini ──────────────────────────────────────────────────────────────────────────────

const ROOT = "https://generativelanguage.googleapis.com/v1beta";
let found: { at: number; models: string[] } | null = null;
const cooldown = new Map<string, number>();

/** Speech models this key can use: GEMINI_TTS_MODELS if set, else discovered from the API (flash first), cached an hour. */
export async function ttsModels(key: string): Promise<string[]> {
  const env = process.env.GEMINI_TTS_MODELS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (env?.length) return env;
  if (found && Date.now() - found.at < 3600_000 && found.models.length) return found.models;
  const r = await fetch(`${ROOT}/models?pageSize=1000&key=${encodeURIComponent(key)}`).catch(() => null);
  const j = r && r.ok ? ((await r.json().catch(() => null)) as { models?: { name: string }[] } | null) : null;
  const names = (j?.models ?? []).map((m) => m.name.replace(/^models\//, "")).filter((n) => /tts/i.test(n));
  // newest full flash voice first (best quality for its speed), lite and preview models after
  const score = (n: string) => (/flash/.test(n) ? 0 : 1) + (/lite/.test(n) ? 0.6 : 0) + (/preview/.test(n) ? 0.5 : 0) - Number(/(\d+(?:\.\d+)?)/.exec(n)?.[1] ?? 0) / 100;
  const models = names.sort((a, b) => score(a) - score(b));
  found = { at: Date.now(), models: models.length ? models : ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"] };
  return found.models;
}

/** True while every speech model this server knows is resting after a rate limit / used-up quota (nothing to try). */
export function ttsResting(): boolean {
  const known = found?.models ?? [];
  return known.length > 0 && known.every((m) => (cooldown.get(m) ?? 0) > Date.now());
}

export class TtsUnavailable extends Error {
  constructor(public attempts: { model: string; status: number | string }[]) {
    super("TTS_UNAVAILABLE");
  }
}

/**
 * An earlier recording of the same clip (made before every recording was checked), if it passes the same check now.
 * Reusing it costs a transcript, not a new recording — the speech models are rate-limited.
 */
export async function adoptEarlier(lines: TtsLine[], url: string): Promise<Uint8Array | null> {
  const r = await fetch(url).catch(() => null);
  if (!r || !r.ok) return null;
  const wav = new Uint8Array(await r.arrayBuffer());
  if (wav.length < 4844) return null;
  const v = await verifyRecording(lines, wav, false);
  if (!v.ok) console.warn(JSON.stringify({ scope: "tts", msg: "old_clip_rejected", why: v.why, text: lines.map((l) => l.text).join(" ").slice(0, 120) }));
  return v.ok ? wav : null;
}

/** Transcribes a recording (fast models) so it can be checked against its text. Null when no transcript is available. */
async function hear(wav: Uint8Array): Promise<string | null> {
  let bin = "";
  for (let i = 0; i < wav.length; i += 0x8000) bin += String.fromCharCode(...wav.subarray(i, i + 0x8000));
  try {
    const r = await generate<{ text?: string }>({
      system: "You transcribe a short audio recording exactly, word for word, in the language spoken (French, English or both). Do not translate, correct or summarise.",
      user: "Transcribe this recording.",
      parts: [{ inlineData: { mimeType: "audio/wav", data: btoa(bin) } }],
      schema: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] },
      temperature: 0,
      maxTokens: 1500,
      budgetMs: 14_000,
      timeoutMs: 10_000,
      models: [...FAST_MODELS, "gemini-3.5-flash"],
    });
    return typeof r.data?.text === "string" ? r.data.text : null;
  } catch {
    return null;
  }
}

/**
 * Is this recording safe to store and play? Its length must fit the French text and a transcript must say the text and
 * nothing else (no instruction, no "Speaker A"). With no transcript available, only an instruction-free (bare, one voice)
 * recording of the right length is trusted.
 */
export async function verifyRecording(lines: TtsLine[], wav: Uint8Array, bareSingle: boolean): Promise<{ ok: boolean; why: string }> {
  const text = lines.map((l) => l.text).join(" ");
  const d = durationFits(text, wavSeconds(wav));
  if (!d.ok) return { ok: false, why: `duration_${wavSeconds(wav).toFixed(1)}s_max_${d.max.toFixed(1)}` };
  // one voice + bare French text: there is no instruction in the request that could be read aloud, so the length check is
  // enough — skipping the transcript saves 2–4 s on every new examiner sentence
  if (bareSingle) return { ok: true, why: "bare_duration" };
  const heard = await hear(wav);
  if (heard === null) return { ok: false, why: "unverified" };
  const m = transcriptMatches(text, heard);
  return m.ok ? { ok: true, why: "verified" } : { ok: false, why: `${m.reason}${m.leaked.length ? ":" + m.leaked.slice(0, 4).join("+") : ""}` };
}

/**
 * Makes the clip; returns WAV bytes and the model used. Walks the speech models on busy/quota/timeout errors, and checks
 * every recording (verifyRecording): a styled attempt that reads its direction aloud is thrown away and the clip is made
 * again from the French text alone. If nothing passes, it fails — the learner hears the device voice, never a bad file.
 */
export async function synthesize(lines: TtsLine[], accent: ListenAccent, budgetMs = 50_000, delivery?: Delivery, fast = false): Promise<{ wav: Uint8Array; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new TtsUnavailable([{ model: "-", status: "not_configured" }]);
  const started = Date.now();
  const single = new Set(lines.map((l) => l.speaker || "_")).size < 2;
  const all = await ttsModels(key);
  const live = all.filter((m) => (cooldown.get(m) ?? 0) < Date.now());
  const attempts: { model: string; status: number | string }[] = [];
  // every speech model is resting after a rate limit: fail fast (the learner hears the device voice) instead of hammering
  if (!live.length) throw new TtsUnavailable([{ model: "all", status: "cooling_down" }]);
  // one voice: the bare French text only (nothing in the request can be read aloud, and it's faster); a conversation needs
  // the speaker directions ("styled"), then the bare speaker script as a second try. An examiner line gets its expressive cue
  // first (every such take is transcribed and thrown away if the cue was read aloud), then the bare text.
  // `fast` = a learner is waiting for this very line: bare text at once, no transcript.
  const plan =
    delivery === "examiner" && single
      ? examinerPlan(live, fast)
      : (single ? (["bare"] as const) : (["styled", "bare"] as const)).flatMap((mode) => live.map((model) => ({ model, mode })));
  const rejected = { styled: 0, bare: 0 };
  {
    for (const { model, mode } of plan) {
      // a styled take that failed the check: go straight to the bare text (a second one only doubles the wait and the cost);
      // a rejected bare take gets one more model
      if (rejected[mode] >= (mode === "styled" ? 1 : 2)) continue;
      if ((cooldown.get(model) ?? 0) > Date.now()) continue;
      const body = JSON.stringify(buildTtsBody(lines, accent, mode, delivery));
      const left = budgetMs - (Date.now() - started);
      if (left < 4000) break;
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), Math.min(left, 40_000));
      try {
        const r = await fetch(`${ROOT}/models/${model}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body, signal: ctl.signal });
        if (!r.ok) {
          attempts.push({ model, status: r.status });
          if ([429, 500, 503, 404].includes(r.status)) cooldown.set(model, Date.now() + 4 * 60_000);
          continue;
        }
        const j = (await r.json()) as { candidates?: { content?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] } }[] };
        const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)?.inlineData;
        if (!part?.data) {
          attempts.push({ model, status: "no_audio" });
          continue;
        }
        const bin = atob(part.data);
        const pcm = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) pcm[i] = bin.charCodeAt(i);
        if (pcm.length < 4800) {
          attempts.push({ model, status: "too_short" });
          continue;
        }
        const wav = pcmToWav(pcm, rateOf(part.mimeType));
        const v = await verifyRecording(lines, wav, mode === "bare" && single);
        if (v.ok) return { wav: polishSpeech(wav), model };
        attempts.push({ model, status: `${mode}_rejected:${v.why}` });
        console.warn(JSON.stringify({ scope: "tts", msg: "recording_rejected", mode, model, why: v.why, text: lines.map((l) => l.text).join(" ").slice(0, 120) }));
        rejected[mode]++;
      } catch {
        attempts.push({ model, status: "timeout" });
        cooldown.set(model, Date.now() + 2 * 60_000);
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new TtsUnavailable(attempts);
}
