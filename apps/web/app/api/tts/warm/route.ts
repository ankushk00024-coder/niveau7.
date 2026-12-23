/**
 * POST /api/tts/warm — records the natural voice of every listening clip that ships with the app, so no learner waits
 * the first time. Called by Supabase pg_cron (`listen-voices`, every 15 minutes) with the Vault key in `x-p7-cron`; it only makes
 * clips that are missing and stops before the time limit (the next run continues). Returns counts, never audio.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { adoptEarlier, cleanLines, clipKey, synthesize, TtsUnavailable } from "@/lib/ai/tts";
import { examinerClips, shippedClips } from "@/lib/ai/tts-clips";
import { clipExists, clipStoreConfigured, clipUrl, saveClip } from "@/lib/ai/tts-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  // the examiner's stock sentences first (speaking waits on them live), then the listening clips
  const clips = [...examinerClips(), ...shippedClips()];
  let ready = 0;
  let made = 0;
  const failed: string[] = [];
  for (const c of clips) {
    // the same cleaning the learner route applies, so both name the same file
    const lines = cleanLines(c.lines);
    if (!lines) continue;
    const path = `clips/${await clipKey(lines, c.accent)}.wav`;
    if (await clipExists(path)) {
      ready++;
      continue;
    }
    if (Date.now() - started > 40_000) continue; // leave the rest for the next run
    try {
      const old = await adoptEarlier(lines, clipUrl(`clips/${await clipKey(lines, c.accent, "v1")}.wav`));
      if (old) {
        await saveClip(path, old);
        ready++;
        made++;
        blog("info", "tts_clip_reused", { clip: c.id });
        continue;
      }
      const { wav, model } = await synthesize(lines, c.accent, Math.max(5_000, 52_000 - (Date.now() - started)));
      await saveClip(path, wav);
      ready++;
      made++;
      blog("info", "tts_clip_made", { clip: c.id, model, bytes: wav.length });
    } catch (e) {
      failed.push(c.id);
      const why = e instanceof TtsUnavailable ? e.attempts.map((a) => `${a.model}:${a.status}`).join(",") : errText(e);
      blog("warn", "tts_clip_failed", { clip: c.id, error: why.slice(0, 300) });
    }
  }
  const out = { total: clips.length, ready, made, failed: failed.length, ms: Date.now() - started };
  blog("info", "tts_warm", out);
  return json(out);
}
