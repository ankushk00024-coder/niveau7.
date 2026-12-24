/**
 * Billing database access (server only). Every write goes through one SECURITY DEFINER function per business step,
 * each a single transaction. Those functions run only for the Supabase service role, i.e. requests made with the
 * project's secret API key (SUPABASE_SECRET_KEY = sb_secret_…, or the legacy SUPABASE_SERVICE_ROLE_KEY JWT).
 * Web-standard fetch only (Vercel + Cloudflare Workers).
 */
if (typeof window !== "undefined") throw new Error("billing db is server-only");

const URL_ = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const PUBLIC_KEY = () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const SERVER_KEY = () => process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export function billingDbConfigured() {
  return !!URL_() && !!PUBLIC_KEY() && SERVER_KEY().length > 20;
}

export class DbError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

function serverHeaders(): Record<string, string> {
  const k = SERVER_KEY();
  // new-style secret keys go in `apikey` only; a legacy service_role key is a JWT and also goes in Authorization
  return k.startsWith("sb_secret_") ? { apikey: k } : { apikey: k, authorization: `Bearer ${k}` };
}

async function call<T>(fn: string, args: Record<string, unknown>, headers: Record<string, string>): Promise<T> {
  const res = await fetch(`${URL_()}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(args) });
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    let code: string | undefined;
    try {
      const j = JSON.parse(text) as { message?: string; code?: string };
      msg = j.message ?? text;
      code = j.code;
    } catch {}
    throw new DbError(`${fn}: ${msg}`.slice(0, 400), res.status, code);
  }
  return (text ? JSON.parse(text) : null) as T;
}

/** Server-side billing step (service role only). */
export function billingRpc<T>(fn: string, args: Record<string, unknown>) {
  return call<T>(fn, { p_secret: null, ...args }, serverHeaders());
}

/** Any service-role-only RPC (no p_secret argument). */
export function serviceRpc<T>(fn: string, args: Record<string, unknown>) {
  return call<T>(fn, args, serverHeaders());
}

/** A call that runs as the signed-in learner (RLS + auth.uid()). */
export function userRpc<T>(token: string, fn: string, args: Record<string, unknown> = {}) {
  return call<T>(fn, args, { apikey: PUBLIC_KEY(), authorization: `Bearer ${token}` });
}

/** Reads or writes rows with the server's key (service role: skips row security, so only from server routes that decide who may ask). */
export async function serviceRest<T>(path: string, init: { method?: "GET" | "POST" | "PATCH"; body?: unknown; prefer?: string } = {}): Promise<T> {
  const res = await fetch(`${URL_()}/${path}`, {
    method: init.method ?? "GET",
    headers: { ...serverHeaders(), "content-type": "application/json", ...(init.prefer ? { prefer: init.prefer } : {}) },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) throw new DbError(`${path.split("?")[0]}: ${text}`.slice(0, 300), res.status);
  return (text ? JSON.parse(text) : null) as T;
}
