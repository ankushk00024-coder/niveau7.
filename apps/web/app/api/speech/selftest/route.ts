/**
 * POST /api/speech/selftest — staff check (Vault cron key in `x-p7-cron`): records a French sentence with our natural voice,
 * then scores it with Lingolix and with the AI listener, and reports what each said. Nothing is stored.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { json } from "@/lib/billing/server/user";
import { generate } from "@/lib/ai/gemini";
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

/** Staff timing: the same recordings through every fast model, so the quickest one that hears correctly is a measured choice. */
async function bench(items: { say: string; target: string }[]) {
  const b64 = (b: Uint8Array) => btoa(Array.from({ length: Math.ceil(b.length / 0x8000) }, (_, i) => String.fromCharCode(...b.subarray(i * 0x8000, (i + 1) * 0x8000))).join(""));
  const out = [];
  for (const it of items) {
    const wav = await speakAs("elise", String(it.say).slice(0, 160), { check: false });
    const parts = [{ inlineData: { mimeType: "audio/wav", data: b64(wav) } }];
    const rows: Record<string, unknown> = {};
    const words = it.target.split(/\s+/);
    for (const [model, thinking] of [["gemini-3.5-flash-lite", "minimal"], ["gemini-3.1-flash-lite", "minimal"], ["gemini-3.5-flash", "minimal"], ["gemini-3.5-flash", "low"], ["gemini-3.8-flash", "minimal"]] as const) {
      const common = { parts, temperature: 0, thinking, models: [model], budgetMs: 15_000, timeoutMs: 14_000 };
      const [a, b] = await Promise.all([
        generate({ ...common, system: "Transcribe this short recording exactly as spoken, in the language spoken, keeping mistakes. Never correct or complete it. No speech: empty text.", user: "Transcribe.", maxTokens: 200, schema: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] } }).then((r) => ({ ms: r.ms, text: r.data }), (e) => ({ error: JSON.stringify((e as { attempts?: unknown }).attempts ?? String(e)) })),
        generate({ ...common, system: "You are a strict French pronunciation examiner. Score 0-100 how each numbered target word SOUNDED: 95+ native, 80-94 clear, 60-79 a sound is off, 30-59 hard to recognise, 0 not said or another word. Return one score per word, in order.", user: words.map((w, i) => `${i + 1}. ${w}`).join("\n"), maxTokens: 300, schema: { type: "OBJECT", properties: { scores: { type: "ARRAY", items: { type: "INTEGER" } } }, required: ["scores"] } }).then((r) => ({ ms: r.ms, scores: r.data }), (e) => ({ error: JSON.stringify((e as { attempts?: unknown }).attempts ?? String(e)) })),
      ]);
      rows[`${model}/${thinking}`] = { hear: a, score: b };
    }
    const t = Date.now();
    const now = await scoreAi(wav, it.target);
    rows.current = { ms: Date.now() - t, heard: "score" in now ? now.score.text : now.error, feedback: "score" in now ? feedbackFrom({ ok: true, score: now.score }) : null };
    out.push({ ...it, seconds: wav.length / 48_000, rows });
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
  if (Array.isArray(body?.bench)) return json(await bench(body.bench.slice(0, 5)));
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
