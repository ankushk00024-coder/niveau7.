/**
 * Structured billing logs (one JSON line each, picked up by Vercel / Workers logs). Correlation ids only:
 * user id, Stripe object ids, event id. Never keys, card data, emails or raw payloads.
 */
type Level = "info" | "warn" | "error";
const SECRETISH = /\b(?:(?:sk|rk|pk)_(?:live|test)_|whsec_|sb_secret_)[A-Za-z0-9_]+|xkeysib-[A-Za-z0-9-]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

export function redact(s: string) {
  return s.replace(SECRETISH, "[redacted]");
}

export function blog(level: Level, msg: string, ids: Record<string, string | number | boolean | null | undefined> = {}) {
  const clean: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(ids)) if (v !== undefined && v !== null) clean[k] = typeof v === "string" ? redact(v).slice(0, 300) : v;
  const line = JSON.stringify({ at: new Date().toISOString(), scope: "billing", level, msg, ...clean });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export function errText(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  return redact(m).slice(0, 400);
}
