/**
 * POST /api/tts/clip  { lines: [{ speaker, gender, text }], accent }  →  { url, cached }
 * A natural-voice recording of a listening clip. Each clip is made once (Gemini speech) and stored in the public
 * `listen-audio` bucket under a hash of its text, so every learner after the first gets the same file instantly.
 * Only new recordings count against the learner's daily `tts` allowance. Signed-in learners only.
 */
import { json, requireUser } from "@/lib/billing/server/user";
import { userRpc } from "@/lib/billing/server/db";
import { adoptEarlier, clipKey, cleanLines, EXAMINER_ACCENT, examinerSets, isAccent, synthesize, TtsUnavailable, ttsResting } from "@/lib/ai/tts";
import { castAvailable, castConfigured, castPath, CastUnavailable, speakAs } from "@/lib/ai/eleven";
import { CAST } from "@/lib/speaking/cast";
import { castClips } from "@/lib/ai/tts-clips";
import { clipExists, clipsThere, clipStoreConfigured, clipUrl, saveClip } from "@/lib/ai/tts-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** This character's first sentence has been recorded: the voice service really works for them (a key alone doesn't prove it). */
async function castStarted(cast: string) {
  const first = castClips().find((c) => c.cast === cast);
  return Boolean(first && (await clipExists(await castPath(cast, first.text))));
}

/** Clips being made right now on this server, so two learners opening the same clip don't make it twice. */
const inflight = new Map<string, Promise<string>>();

export async function POST(req: Request) {
  if (!clipStoreConfigured()) return json({ error: "backend_not_configured" }, 503);
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > 20_000) return json({ error: "bad_request" }, 400);
  let body: { lines?: unknown; accent?: unknown; delivery?: unknown; fast?: unknown; ready?: unknown; gender?: unknown; cast?: unknown; set?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const cast = typeof body.cast === "string" && Object.hasOwn(CAST, body.cast) ? body.cast : null;
  // { ready: [sentences], gender } → which examiner sentences are already recorded (one request for a whole session)
  if (Array.isArray(body.ready)) {
    const gender = body.gender === "m" ? "m" : "f";
    // the session's set of recordings is chosen here once and sent back with every later request
    // the character's own voice is chosen when (nearly) everything it says in this session is recorded, so nobody waits
    if (cast && body.set !== "shared") {
      const paths = await Promise.all(
        body.ready.slice(0, 120).map(async (t) => {
          const l = cleanLines([{ speaker: "", gender, text: t }]);
          return l ? await castPath(cast, l[0].text) : null;
        }),
      );
      const found = await clipsThere(paths.filter((p) => p !== null));
      const own = paths.map((p) => (p && found.has(p) ? clipUrl(p) : null));
      const there = own.filter(Boolean).length;
      const few = own.length < 5; // one sentence to listen to again: it can be made on the spot
      if (body.set === "cast" || (castConfigured() && (there >= own.length * 0.9 || (few && castAvailable() && (await castStarted(cast)))))) return json({ urls: own, set: "cast" });
    }
    const sets = await Promise.all(
      body.ready.slice(0, 120).map(async (t) => {
        const l = cleanLines([{ speaker: "", gender, text: t }]);
        return l ? Promise.all(examinerSets(l[0]).map(async (version) => `clips/${await clipKey(l, EXAMINER_ACCENT, version)}.wav`)) : [];
      }),
    );
    const found = await clipsThere(sets.flat());
    const urls = sets.map((paths) => {
      const p = paths.find((x) => found.has(x));
      return p ? clipUrl(p) : null;
    });
    return json({ urls, set: "shared" });
  }
  const lines = cleanLines(body.lines);
  // speaking-examiner lines: warm, expressive human delivery, in their own file set
  const delivery = body.delivery === "examiner" ? ("examiner" as const) : undefined;
  const accent = delivery ? EXAMINER_ACCENT : isAccent(body.accent) ? body.accent : "qc";
  if (!lines) return json({ error: "bad_request" }, 400);

  const own = delivery && cast && body.set === "cast" && lines.length === 1 ? cast : null;
  const path = own ? await castPath(own, lines[0].text) : `clips/${await clipKey(lines, accent, delivery ? examinerSets(lines[0])[0] : undefined)}.wav`;
  if (await clipExists(path)) return json({ url: clipUrl(path), cached: true });
  if (delivery && !own) {
    const older = examinerSets(lines[0])[1];
    const before = older ? `clips/${await clipKey(lines, accent, older)}.wav` : "";
    if (before && (await clipExists(before))) return json({ url: clipUrl(before), cached: true });
  }

  let job = inflight.get(path);
  if (!job) {
    // an earlier recording that passes today's check is reused (no new recording, no allowance used)
    const adopted = (async () => {
      if (delivery) return null; // examiner recordings are all new: nothing earlier to reuse
      const old = await adoptEarlier(lines, clipUrl(`clips/${await clipKey(lines, accent, "v1")}.wav`));
      if (!old) return null;
      await saveClip(path, old);
      return clipUrl(path);
    })();
    const shared = adopted.then((u) => u ?? Promise.reject(new Error("no_earlier")));
    shared.catch(() => {});
    inflight.set(path, shared);
    const reused = await adopted.catch(() => null);
    inflight.delete(path);
    if (reused) return json({ url: reused, cached: true });
    // every speech model is resting (rate limit / quota): answer at once, without using the learner's allowance
    if (own ? !castAvailable() : ttsResting()) return json({ error: "tts_unavailable" }, 503);
    // a new recording: take one unit of today's allowance first (it runs as the learner, RLS-safe)
    const ok = await userRpc<boolean>(user.token, "ai_quota_take", { p_kind: "tts" }).catch(() => null);
    if (ok === null) return json({ error: "quota_check_failed" }, 503);
    if (!ok) return json({ error: "daily_limit" }, 429);
    job = (async () => {
      const wav = own ? await speakAs(own, lines[0].text, { check: false, budgetMs: 12_000 }) : (await synthesize(lines, accent, undefined, delivery, Boolean(delivery) && body.fast === true)).wav;
      await saveClip(path, wav);
      return clipUrl(path);
    })();
    inflight.set(path, job);
    job.finally(() => inflight.delete(path)).catch(() => {});
  }
  try {
    return json({ url: await job, cached: false });
  } catch (e) {
    console.warn(JSON.stringify({ scope: "tts", msg: "clip_failed", why: e instanceof TtsUnavailable ? e.attempts.map((a) => `${a.model}:${a.status}`).join(",") : String((e as Error)?.message ?? e).slice(0, 200) }));
    return json({ error: e instanceof TtsUnavailable || e instanceof CastUnavailable ? "tts_unavailable" : "tts_failed" }, 503);
  }
}
