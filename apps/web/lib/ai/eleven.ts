/**
 * The speaking characters' voices (server only): ElevenLabs text-to-speech, one fixed library voice per character
 * (lib/speaking/cast.ts). On when ELEVENLABS_API_KEY is set; without it the earlier recordings are used. The service only ever
 * receives the examiner's French sentence. Each sentence is made once, stored, and shared by every learner.
 */
import { CAST } from "@/lib/speaking/cast";
import { polishSpeech } from "./tts-polish";
import { pcmToWav, verifyRecording } from "./tts";

const MODEL = "eleven_multilingual_v2"; // their most consistent model; one model for every line keeps the voice the same
// steady enough to stay the same person, free enough to sound alive
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true };
const VERSION = "el1";

/** The shared settings plus what this character's voice needs (only what differs, so untouched voices keep their recordings). */
function settingsOf(cast: string) {
  const { speed, stability } = CAST[cast];
  return { ...SETTINGS, ...(stability ? { stability } : {}), ...(speed ? { speed } : {}) };
}

const key = () => process.env.ELEVENLABS_API_KEY?.trim() ?? "";
let restingUntil = 0;
export const castConfigured = () => Boolean(key());
/** Key set and the service isn't refusing us right now (used-up credits, wrong key, busy). */
export const castAvailable = () => castConfigured() && Date.now() >= restingUntil;

export class CastUnavailable extends Error {
  constructor(public status: number | string) {
    super(`CAST_UNAVAILABLE:${status}`);
  }
}

/** Figures the way they are said: "1 650 $" → "1650 dollars", "18 h 30" → "18 heures 30", "1er" → "premier". */
export function spoken(text: string): string {
  return text
    .replace(/(\d)[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "$1")
    .replace(/(\d)[\s\u00a0\u202f]*\$/g, "$1 dollars")
    .replace(/\b1[\s\u00a0\u202f]*h\b/g, "1 heure")
    .replace(/(\d)[\s\u00a0\u202f]*h\b/g, "$1 heures")
    .replace(/(\d)[\s\u00a0\u202f]*%/g, "$1 pour cent")
    .replace(/\b1er\b/g, "premier")
    .replace(/\u2019/g, "'");
}

/** File name of one character's sentence; anything that changes the sound changes the name. */
export async function castPath(cast: string, text: string): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify([VERSION, MODEL, settingsOf(cast), CAST[cast].voiceId, text]));
  const h = await crypto.subtle.digest("SHA-256", data);
  return `clips/${[...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("")}.wav`;
}

async function take(cast: string, text: string, seed: number, budgetMs: number, again = true): Promise<Uint8Array> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), budgetMs);
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${CAST[cast].voiceId}?output_format=pcm_24000`, {
      method: "POST",
      headers: { "content-type": "application/json", "xi-api-key": key() },
      body: JSON.stringify({ text: spoken(text), model_id: MODEL, voice_settings: settingsOf(cast), seed }),
      signal: ctl.signal,
    });
    if (!r.ok) {
      const why = await r.text().catch(() => "");
      // the same voice is being set up by another request: wait a moment and ask once more
      if (r.status === 409 && again) {
        clearTimeout(timer);
        await new Promise((done) => setTimeout(done, 1_500));
        return await take(cast, text, seed, budgetMs, false);
      }
      // wrong key, plan or used-up credits: stop asking for 10 minutes; busy: a short pause
      if ([401, 402, 403].includes(r.status) || /quota|credit/i.test(why)) restingUntil = Date.now() + 10 * 60_000;
      else if (r.status === 429 || r.status >= 500) restingUntil = Date.now() + 5_000;
      console.warn(JSON.stringify({ scope: "cast", msg: "voice_refused", status: r.status, why: /"(?:status|code)"\s*:\s*"([a-z_]+)"/.exec(why)?.[1] ?? "" }));
      throw new CastUnavailable(r.status);
    }
    const pcm = new Uint8Array(await r.arrayBuffer());
    if (pcm.length < 4800) throw new CastUnavailable("too_short");
    return pcmToWav(pcm.subarray(0, pcm.length - (pcm.length % 2)), 24000);
  } catch (e) {
    throw e instanceof CastUnavailable ? e : new CastUnavailable((e as Error)?.name === "AbortError" ? "timeout" : "network");
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One sentence in one character's voice. `check` (recordings made ahead of time): the recording is written down and compared with the
 * text; if words differ it is made once more. A learner waiting live gets the first take straight away.
 */
export async function speakAs(cast: string, text: string, o: { check: boolean; budgetMs?: number }): Promise<Uint8Array> {
  const lines = [{ speaker: "", gender: CAST[cast].gender, text }];
  const first = await take(cast, text, 7, o.budgetMs ?? 20_000);
  if (!o.check) return polishSpeech(first);
  const v = await verifyRecording(lines, first, false);
  if (v.ok || v.why === "unverified") return polishSpeech(first);
  console.warn(JSON.stringify({ scope: "cast", msg: "retake", cast, why: v.why, text: text.slice(0, 80) }));
  const second = await take(cast, text, 77, o.budgetMs ?? 20_000).catch(() => null);
  // still not matching (a sigh or "18 h 30" is written down in many ways): the first take stays unless the second one is better
  return polishSpeech(second && (await verifyRecording(lines, second, false)).ok ? second : first);
}
