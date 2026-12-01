/**
 * Server side of "stay signed in" (web-standard, Vercel + Cloudflare Workers).
 * Keeps the learner's Supabase refresh token in a first-party HttpOnly cookie on parle7.com, so a sign-in survives when the
 * browser drops the site's local storage (iPhone Safari wipes script storage after 7 days without a visit; private tabs and
 * some in-app browsers lose it when closed). The cookie is HttpOnly, Secure, SameSite=Lax and only sent to /api/auth.
 */
if (typeof window !== "undefined") throw new Error("auth-keep is server-only");

export const KEEP_COOKIE = "p7_keep";
const MAX_AGE = 400 * 24 * 3600; // browsers cap cookie lifetime at 400 days

const SUPA_URL = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPA_KEY = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function keepConfigured() {
  return !!SUPA_URL() && !!SUPA_KEY();
}

/** Same-site requests only (the browser always sends Origin on POST/DELETE fetches). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const u = new URL(req.url);
    const host = req.headers.get("x-forwarded-host") ?? u.host;
    return o.host === host || o.host === u.host;
  } catch {
    return false;
  }
}

export function readKeep(req: Request): string | null {
  const raw = req.headers.get("cookie") ?? "";
  for (const part of raw.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === KEEP_COOKIE) {
      const v = decodeURIComponent(part.slice(i + 1));
      return /^[A-Za-z0-9._-]{8,512}$/.test(v) ? v : null;
    }
  }
  return null;
}

export function keepCookie(req: Request, token: string | null) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return token
    ? `${KEEP_COOKIE}=${encodeURIComponent(token)}; Path=/api/auth; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Lax${secure}`
    : `${KEEP_COOKIE}=; Path=/api/auth; Max-Age=0; HttpOnly; SameSite=Lax${secure}`;
}

export function reply(body: unknown, status = 200, cookie?: string) {
  const h = new Headers({ "content-type": "application/json", "cache-control": "no-store" });
  if (cookie) h.append("set-cookie", cookie);
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: h });
}

/** Who owns this access token (Supabase checks it). */
export async function userOf(accessToken: string): Promise<string | null> {
  const r = await fetch(`${SUPA_URL()}/auth/v1/user`, { headers: { apikey: SUPA_KEY(), authorization: `Bearer ${accessToken}` } }).catch(() => null);
  if (!r || !r.ok) return null;
  const u = (await r.json().catch(() => null)) as { id?: string } | null;
  return u?.id ?? null;
}

export type Refreshed = { ok: true; session: Record<string, unknown> & { refresh_token: string; access_token: string } } | { ok: false; invalid: boolean };

/** Exchange a refresh token for a new session. `invalid` = Supabase rejected the token (not a network problem). */
export async function refreshWith(refreshToken: string): Promise<Refreshed> {
  const r = await fetch(`${SUPA_URL()}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: SUPA_KEY(), "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => null);
  if (!r) return { ok: false, invalid: false };
  if (r.status === 400 || r.status === 401 || r.status === 403) return { ok: false, invalid: true };
  if (!r.ok) return { ok: false, invalid: false };
  const s = (await r.json().catch(() => null)) as (Record<string, unknown> & { access_token?: string; refresh_token?: string }) | null;
  if (!s?.access_token || !s?.refresh_token) return { ok: false, invalid: false };
  return { ok: true, session: s as Record<string, unknown> & { access_token: string; refresh_token: string } };
}
