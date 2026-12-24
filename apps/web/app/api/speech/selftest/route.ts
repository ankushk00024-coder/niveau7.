/**
 * POST /api/speech/selftest — staff check (Vault cron key in `x-p7-cron`): records a French sentence with our natural voice,
 * then scores it with Lingolix and with the AI listener, and reports what each said. Nothing is stored.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { json } from "@/lib/billing/server/user";
import { speakAs } from "@/lib/ai/eleven";
import { pcmToWav, synthesize } from "@/lib/ai/tts";
import { scoreAi, scoreLingolix } from "@/lib/speech/server/score";
import { feedbackFrom } from "@/lib/guided/feedback";
import { errText } from "@/lib/billing/server/log";

export const dynamic = "force-dynamic";

/** Three seconds at 16 kHz with nobody speaking: level 0 = silence, else hiss. */
function nobody(level: number) {
  const pcm = new Uint8Array(3 * 16000 * 2);
  const v = new DataView(pcm.buffer);
  for (let i = 0; i < pcm.length; i += 2) v.setInt16(i, Math.round((Math.random() * 2 - 1) * level * 32767), true);
  return pcmToWav(pcm, 16000);
}

/** Staff timing: recordings of chosen sentences through the same check as a guided lesson: how long, what was heard, what the learner sees. */
async function bench(items: { say: string; target: string }[]) {
  const out = [];
  for (const it of items) {
    const wav = await speakAs("elise", String(it.say).slice(0, 160), { check: false });
    const t = Date.now();
    const r = await scoreAi(wav, String(it.target).slice(0, 300), true);
    out.push({ ...it, ms: Date.now() - t, ...("score" in r ? { heard: r.score.text, en: r.score.text_en, model: r.score.model_version, words: r.score.words.map((w) => Math.round(w.accuracy * 100)), feedback: feedbackFrom({ ok: true, score: r.score }) } : { error: r.error }) });
  }
  return out;
}

export async function POST(req: Request) {
  if (!billingDbConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  const body = (await req.json().catch(() => null)) as { bench?: { say: string; target: string }[] } | null;
  if (Array.isArray(body?.bench)) return json(await bench(body.bench.slice(0, 12)));
  const sentence = "Je voudrais un café, s'il vous plaît.";
  let wav: Uint8Array;
  try {
    wav = (await synthesize([{ speaker: "A", gender: "f", text: sentence }], "fr_eu")).wav;
  } catch (e) {
    return json({ error: "tts_failed", detail: errText(e).slice(0, 160) }, 503);
  }
  const t0 = Date.now();
  const lx = await scoreLingolix(wav, "audio/wav", sentence);
  const t1 = Date.now();
  const ai = await scoreAi(wav, sentence);
  const t2 = Date.now();
  // strictness: the same recording scored against a DIFFERENT sentence must come out low
  // …and Guided Speaking must give no feedback at all when nobody spoke or something else was said
  const [mismatch, silence, noise] = await Promise.all([scoreAi(wav, "Il pleut souvent à Vancouver en novembre."), scoreAi(nobody(0), sentence), scoreAi(nobody(0.08), sentence)]);
  const guided = (r: Awaited<ReturnType<typeof scoreAi>>) => feedbackFrom("score" in r ? { ok: true, score: r.score } : { ok: false, reason: "failed" });
  const sum = (r: Awaited<ReturnType<typeof scoreAi>>) => ("score" in r ? { ok: true, accuracy: Math.round(r.score.accuracy * 100), words: r.score.words.map((w) => `${w.word} ${Math.round(w.accuracy * 100)}`), heard: r.score.text } : { ok: false, ...r });
  return json({ sentence, bytes: wav.length, lingolix: { ms: t1 - t0, ...sum(lx) }, ai: { ms: t2 - t1, ...sum(ai) }, ai_wrong_sentence: sum(mismatch), guided: { spoken: guided(ai), wrong_sentence: guided(mismatch), silence: guided(silence), noise: guided(noise) } });
}
