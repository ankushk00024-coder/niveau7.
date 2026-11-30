/**
 * Server-only helpers for /api/admin/*: verify the caller's JWT, check a permission in the database AS the caller,
 * then (only then) use the secret key for Supabase Auth admin calls. Web-standard fetch only (Vercel + Cloudflare Workers).
 */
if (typeof window !== "undefined") throw new Error("admin server helpers are server-only");

const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUBLIC_KEY = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVER_KEY = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const adminServerConfigured = () => !!URL_() && !!PUBLIC_KEY() && SERVER_KEY().length > 20;

export function serverHeaders(): Record<string, string> {
  const k = SERVER_KEY();
  return k.startsWith("sb_secret_") ? { apikey: k } : { apikey: k, authorization: `Bearer ${k}` };
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

/** Returns the caller's headers (JWT) if they hold `perm`; otherwise a 401/403 Response. */
export async function requirePerm(req: Request, perm: string): Promise<{ headers: Record<string, string>; userId: string } | Response> {
  if (!URL_() || !PUBLIC_KEY()) return json({ error: "backend_not_configured" }, 503);
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token.length > 4096) return json({ error: "unauthenticated" }, 401);
  const headers = { apikey: PUBLIC_KEY(), authorization: `Bearer ${token}`, "content-type": "application/json" };
  const u = await fetch(`${URL_()}/auth/v1/user`, { headers }).catch(() => null);
  if (!u || !u.ok) return json({ error: "unauthenticated" }, 401);
  const user = (await u.json()) as { id?: string };
  if (!user.id) return json({ error: "unauthenticated" }, 401);
  const r = await fetch(`${URL_()}/rest/v1/rpc/admin_can`, { method: "POST", headers, body: JSON.stringify({ p_perm: perm }) }).catch(() => null);
  if (!r || !r.ok || (await r.json()) !== true) return json({ error: "forbidden" }, 403);
  return { headers, userId: user.id };
}

/** Calls a database function as the caller (permission + audit happen inside). */
export async function rpcAs<T>(headers: Record<string, string>, fn: string, args: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const r = await fetch(`${URL_()}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: JSON.stringify(args) }).catch(() => null);
  if (!r) return { ok: false, error: "network" };
  const text = await r.text();
  if (!r.ok) {
    let msg = "admin_failed";
    try {
      msg = ((JSON.parse(text) as { message?: string }).message ?? msg).toLowerCase();
    } catch {}
    return { ok: false, error: msg };
  }
  return { ok: true, data: (text ? JSON.parse(text) : null) as T };
}

/** Supabase Auth ban that matches the database block: none, hours until the end, or ~100 years for indefinite. */
export function banDuration(state: { blocked: boolean; ends_at?: string | null }, now = Date.now()): string {
  if (!state.blocked) return "none";
  if (!state.ends_at) return "876000h";
  const hours = Math.ceil((new Date(state.ends_at).getTime() - now) / 3_600_000);
  return hours > 0 ? `${hours}h` : "none";
}

export async function blockState(userId: string): Promise<{ blocked: boolean; ends_at?: string | null } | null> {
  const r = await fetch(`${URL_()}/rest/v1/rpc/admin_block_state`, { method: "POST", headers: { ...serverHeaders(), "content-type": "application/json" }, body: JSON.stringify({ p_user: userId }) }).catch(() => null);
  if (!r || !r.ok) return null;
  return (await r.json()) as { blocked: boolean; ends_at?: string | null };
}

export async function setBan(userId: string, duration: string): Promise<boolean> {
  const r = await fetch(`${URL_()}/auth/v1/admin/users/${userId}`, {
    method: "PUT",
    headers: { ...serverHeaders(), "content-type": "application/json" },
    body: JSON.stringify({ ban_duration: duration }),
  }).catch(() => null);
  return !!r && r.ok;
}

const BUCKETS = ["audio", "certificates", "exports"];
/** Deletes everything a learner stored under their own folder (<user id>/…) in the private buckets. */
export async function deleteUserFiles(userId: string): Promise<number> {
  let n = 0;
  for (const b of BUCKETS) {
    const list = await fetch(`${URL_()}/storage/v1/object/list/${b}`, {
      method: "POST",
      headers: { ...serverHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ prefix: `${userId}/`, limit: 1000 }),
    }).catch(() => null);
    if (!list || !list.ok) continue;
    const files = ((await list.json()) as { name: string }[]).map((f) => `${userId}/${f.name}`);
    if (!files.length) continue;
    const del = await fetch(`${URL_()}/storage/v1/object/${b}`, {
      method: "DELETE",
      headers: { ...serverHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ prefixes: files }),
    }).catch(() => null);
    if (del && del.ok) n += files.length;
  }
  return n;
}

export async function deleteAuthUser(userId: string): Promise<boolean> {
  const r = await fetch(`${URL_()}/auth/v1/admin/users/${userId}`, { method: "DELETE", headers: serverHeaders() }).catch(() => null);
  return !!r && r.ok;
}
