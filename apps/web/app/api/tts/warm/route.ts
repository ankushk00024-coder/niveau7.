/**
 * POST /api/tts/warm — records the natural voice of every listening clip that ships with the app, so no learner waits
 * the first time. Called by Supabase pg_cron (`listen-voices`, every 15 minutes) with the Vault key in `x-p7-cron`; it only makes
 * clips that are missing and stops before the time limit (the next run continues). Returns counts, never audio.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { adoptEarlier, cleanLines, clipKey, EXAMINER_CLIPS_BEFORE, examinerSets, synthesize, TtsUnavailable } from "@/lib/ai/tts";
import { castAvailable, castConfigured, castPath, CastUnavailable, speakAs } from "@/lib/ai/eleven";
import { castClips, examinerClips, guidedClips, shippedClips } from "@/lib/ai/tts-clips";
import { polishSpeech } from "@/lib/ai/tts-polish";
import { clipExists, clipStoreConfigured, clipUrl, saveClip } from "@/lib/ai/tts-store";

export const dynamic = "force-dynamic";
// one sentence takes the speech models 10–30 s: a 50-second run made only 2, so the examiner's set would have taken days
export const maxDuration = 300;

const pause = () => new Promise((r) => setTimeout(r, 5_500));

/** Records what is missing of every character's sentences, 3 at a time; stops when the voice service refuses (next run carries on). */
async function recordCast(started: number) {
  const all = castClips();
  const todo: { cast: string; text: string; path: string }[] = [];
  for (let i = 0; i < all.length; i += 50) {
    const batch = await Promise.all(all.slice(i, i + 50).map(async (c) => ({ ...c, path: await castPath(c.cast, c.text) })).map(async (p) => ({ ...(await p), there: await clipExists((await p).path) })));
    todo.push(...batch.filter((b) => !b.there));
  }
  let made = 0;
  let failed = 0;
  let next = 0;
  let why = "";
  const work = async () => {
    while (next < todo.length && (castAvailable() || (await pause(), castAvailable())) && failed < 10 && Date.now() - started < 200_000) {
      const c = todo[next++];
      try {
        await saveClip(c.path, await speakAs(c.cast, c.text, { check: true }));
        made++;
      } catch (e) {
        failed++;
        why = e instanceof CastUnavailable ? String(e.status) : errText(e).slice(0, 120);
      }
    }
  };
  await Promise.all([work(), work(), work()]);
  return { total: all.length, ready: all.length - todo.length + made, made, failed, ...(why ? { why } : {}) };
}

export async function POST(req: Request) {
  if (!billingDbConfigured() || !clipStoreConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch (e) {
    blog("error", "tts_warm_auth_failed", { error: errText(e) });
    return json({ error: "unavailable" }, 503);
  }
  const started = Date.now();
  // the characters' own voices first; the earlier shared pair is only recorded further while the voice service refuses us
  const cast = castConfigured() ? await recordCast(started) : null;
  // the examiner's sentences (speaking waits on them live), the lessons, then the listening clips
  const clips = [...(cast && castAvailable() ? [] : [...examinerClips(), ...guidedClips(["A1", "A2", "B1"])]), ...shippedClips()];
  let ready = 0;
  let made = 0;
  const failed: string[] = [];
  // which clips exist: checked 25 at a time (one by one took over a minute for ~450 clips and the job timed out)
  const todo: { c: (typeof clips)[number]; lines: NonNullable<ReturnType<typeof cleanLines>>; path: string }[] = [];
  for (let i = 0; i < clips.length; i += 25) {
    const batch = await Promise.all(
      clips.slice(i, i + 25).map(async (c) => {
        // the same cleaning the learner route applies, so both name the same file
        const lines = cleanLines(c.lines);
        if (!lines) return null;
        const delivery = "delivery" in c ? (c.delivery as "examiner") : undefined;
        const path = `clips/${await clipKey(lines, c.accent, delivery ? examinerSets(lines[0])[0] : undefined)}.wav`;
        return { c, lines, path, exists: await clipExists(path) };
      }),
    );
    for (const b of batch) {
      if (!b) continue;
      if (b.exists) ready++;
      else todo.push(b);
    }
  }
  // examiner sentences recorded before the sound was evened out: polish the same recording (no new one, no speech allowance)
  let polished = 0;
  const older = todo.filter((t) => "delivery" in t.c && examinerSets(t.lines[0]).length > 1);
  let o = 0;
  const upgrade = async () => {
    while (o < older.length && Date.now() - started < 60_000) {
      const t = older[o++];
      const r = await fetch(clipUrl(`clips/${await clipKey(t.lines, t.c.accent, EXAMINER_CLIPS_BEFORE)}.wav`)).catch(() => null);
      if (!r || !r.ok) continue;
      const done = await saveClip(t.path, polishSpeech(new Uint8Array(await r.arrayBuffer()))).then(() => true, () => false);
      if (!done) continue;
      todo.splice(todo.indexOf(t), 1);
      ready++;
      polished++;
    }
  };
  await Promise.all(Array.from({ length: 6 }, upgrade));
  const missing = todo.length;
  // record 2 clips at a time (one at a time took ~9 hours of runs for the examiner sentences); all workers stop as soon
  // as the speech models refuse (rate limit / used-up quota) or the run's time is up — the next run carries on
  let next = 0;
  let stop = false;
  const work = async () => {
    while (!stop && next < todo.length) {
      if (Date.now() - started > 240_000) return; // leave the rest for the next run
      const { c, lines, path } = todo[next++];
      try {
        // only listening clips can have a recording from before the checks (examiner sentences are new files)
        const old = c.id.startsWith("examiner-") ? null : await adoptEarlier(lines, clipUrl(`clips/${await clipKey(lines, c.accent, "v1")}.wav`));
        if (old) {
          await saveClip(path, old);
          ready++;
          made++;
          blog("info", "tts_clip_reused", { clip: c.id });
          continue;
        }
        const { wav, model } = await synthesize(lines, c.accent, Math.min(50_000, 285_000 - (Date.now() - started)), "delivery" in c ? (c.delivery as "examiner") : undefined);
        await saveClip(path, wav);
        ready++;
        made++;
        blog("info", "tts_clip_made", { clip: c.id, model, bytes: wav.length });
      } catch (e) {
        failed.push(c.id);
        const why = e instanceof TtsUnavailable ? e.attempts.map((a) => `${a.model}:${a.status}`).join(",") : errText(e);
        blog("warn", "tts_clip_failed", { clip: c.id, error: why.slice(0, 300) });
        if (e instanceof TtsUnavailable && (why.includes("cooling_down") || e.attempts.every((a) => a.status === 429))) stop = true;
      }
    }
  };
  // 2 at a time: the speech models' per-minute limit is shared with learners speaking live right now — never take it all
  await Promise.all([work(), work()]);
  const out = { total: clips.length, ready, missing: missing - made, made, polished, failed: failed.length, ms: Date.now() - started };
  blog("info", "tts_warm", { ...out, ...(cast ? { cast_total: cast.total, cast_ready: cast.ready, cast_made: cast.made, cast_failed: cast.failed, cast_why: cast.why ?? "" } : {}) });
  return json({ ...out, cast });
}
