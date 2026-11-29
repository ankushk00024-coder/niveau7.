/** Who is calling: the learner's Supabase access token, verified with Supabase Auth (no cookies, no trust in the body). */
if (typeof window !== "undefined") throw new Error("server-only");

export interface BillingUser {
  id: string;
  email: string | null;
  token: string;
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}

export async function requireUser(req: Request): Promise<BillingUser | Response> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return json({ error: "backend_not_configured" }, 503);
  const auth = req.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token || token.length > 4096) return json({ error: "unauthenticated" }, 401);
  const r = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r || !r.ok) return json({ error: "unauthenticated" }, 401);
  const u = (await r.json()) as { id?: string; email?: string };
  if (!u.id) return json({ error: "unauthenticated" }, 401);
  return { id: u.id, email: u.email ?? null, token };
}

/** Where Stripe sends people back to. Only our own hosts — never a URL from the request body. */
export function appOrigin(req: Request) {
  const allowed = new Set(
    ["niveau7-eight.vercel.app", "parle7.com", "www.parle7.com", ...(process.env.APP_HOSTS ?? "").split(",")].map((s) => s.trim()).filter(Boolean),
  );
  const u = new URL(req.url);
  if (allowed.has(u.host) || u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  return process.env.APP_URL || "https://niveau7-eight.vercel.app";
}
