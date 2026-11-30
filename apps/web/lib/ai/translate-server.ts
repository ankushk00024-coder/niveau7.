/** Server-only helpers for /api/ai/translate: learner JWT check, RPCs as the learner, shared cache with the secret key. */
import { json } from "@/lib/ai/auth";

if (typeof window !== "undefined") throw new Error("translate-server is server-only");

const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVER_KEY = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const serverHeaders = (): Record<string, string> => {
  const k = SERVER_KEY();
  return k.startsWith("sb_secret_") ? { apikey: k } : { apikey: k, authorization: `Bearer ${k}` };
};

export async function userHeaders(req: Request): Promise<Record<string, string> | Response> {
  if (!URL_() || !KEY()) return json({ error: "backend_not_configured" }, 503);
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token.length > 4096) return json({ error: "unauthenticated" }, 401);
  const headers = { apikey: KEY(), authorization: `Bearer ${token}`, "content-type": "application/json" };
  const u = await fetch(`${URL_()}/auth/v1/user`, { headers }).catch(() => null);
  if (!u || !u.ok) return json({ error: "unauthenticated" }, 401);
  return headers;
}

export async function rpc<T>(fn: string, headers: Record<string, string>): Promise<T | null> {
  const r = await fetch(`${URL_()}/rest/v1/rpc/${fn}`, { method: "POST", headers, body: "{}" }).catch(() => null);
  if (!r || !r.ok) return null;
  return (await r.json()) as T;
}

export async function cacheGet(hash: string): Promise<string[] | null> {
  if (SERVER_KEY().length < 20) return null;
  const r = await fetch(`${URL_()}/rest/v1/translation_cache?hash=eq.${hash}&select=en`, { headers: serverHeaders() }).catch(() => null);
  if (!r || !r.ok) return null;
  const rows = (await r.json().catch(() => [])) as { en: string[] }[];
  return Array.isArray(rows[0]?.en) ? rows[0].en : null;
}

export async function cachePut(hash: string, en: string[], model: string) {
  if (SERVER_KEY().length < 20) return;
  await fetch(`${URL_()}/rest/v1/translation_cache`, {
    method: "POST",
    headers: { ...serverHeaders(), "content-type": "application/json", prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ hash, en, model }),
  }).catch(() => null);
}

