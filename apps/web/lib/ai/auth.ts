/**
 * Server-side guard for /api/ai/*: the caller must send their Supabase access token. We verify it with Supabase Auth
 * and take one unit of the learner's daily quota (ai_quota_take, RLS-safe: it runs as the caller). Web-standard only.
 */
const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export type QuotaKind = "writing" | "examiner" | "speaking" | "coach" | "content" | "pronunciation" | "mock" | "stt" | "soya";

/** Which quota kinds belong to a Premium feature (writing stays free). */
const PAID_FEATURE: Partial<Record<QuotaKind, string>> = { examiner: "speaking", speaking: "speaking", pronunciation: "pronunciation", stt: "speaking" };

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/** Returns the user id, or a Response to send back (401/429/503). */
export async function guard(req: Request, kind: QuotaKind, opts: { free?: boolean } = {}): Promise<{ userId: string } | Response> {
  if (!URL_() || !KEY()) return json({ error: "backend_not_configured" }, 503);
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token.length > 4096) return json({ error: "unauthenticated" }, 401);
  const headers = { apikey: KEY(), authorization: `Bearer ${token}` };
  // Premium features: subscribers, or the learner's one free try (checked in the database, before any quota is spent).
  // Both checks only read, so they run together: someone is waiting for this answer.
  const feature = opts.free ? undefined : PAID_FEATURE[kind];
  const access = feature ? fetch(`${URL_()}/rest/v1/rpc/feature_access`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ p_feature: feature }) }).catch(() => null) : null;
  const u = await fetch(`${URL_()}/auth/v1/user`, { headers }).catch(() => null);
  if (!u || !u.ok) return json({ error: "unauthenticated" }, 401);
  const user = (await u.json()) as { id?: string };
  if (!user.id) return json({ error: "unauthenticated" }, 401);
  if (feature) {
    const f = await access;
    if (!f || !f.ok) return json({ error: "access_check_failed" }, 503);
    if ((await f.json()) !== true) return json({ error: "premium_required", feature }, 402);
  }
  const q = await fetch(`${URL_()}/rest/v1/rpc/ai_quota_take`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ p_kind: kind }) }).catch(() => null);
  if (!q || !q.ok) return json({ error: "quota_check_failed" }, 503);
  if ((await q.json()) !== true) return json({ error: "daily_limit" }, 429);
  return { userId: user.id };
}

/** Reads a JSON body with a hard size cap. */
export async function readJson<T>(req: Request, maxBytes = 24_000): Promise<T | null> {
  const raw = await req.text().catch(() => "");
  if (!raw || raw.length > maxBytes) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
