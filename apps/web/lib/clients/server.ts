/**
 * Fetches B2B client numbers from each client platform's stats link (server only; the key never reaches a browser).
 * Web-standard fetch (Vercel + Cloudflare Workers).
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { cleanStats, safeStatsUrl } from "./shared";
import { SIG_HEADER, signFor } from "./signature";
import { signerKeys } from "./signer";

if (typeof window !== "undefined") throw new Error("server-only");

type Target = { id: string; stats_url: string; stats_key: string | null };

async function fetchStats(t: Target): Promise<{ data: unknown } | { error: string }> {
  if (!safeStatsUrl(t.stats_url)) return { error: "The stats link must be a public https address." };
  const keys = await signerKeys().catch(() => null);
  if (!keys && !t.stats_key) return { error: "The signing key isn't available on this server." };
  const headers: Record<string, string> = { accept: "application/json", "user-agent": "Parle7-Admin/1" };
  if (keys) headers[SIG_HEADER] = await signFor(t.stats_url, keys.privateJwk);
  if (t.stats_key) headers.authorization = `Bearer ${t.stats_key}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const r = await fetch(t.stats_url, {
      method: "GET",
      headers,
      redirect: "error",
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (r.status === 401 || r.status === 403) return { error: "The client platform refused the request. Is it running the latest Parlé 7 version?" };
    if (r.status === 404) return { error: "No stats at that address yet (404): the client platform needs the latest Parlé 7 version." };
    if (r.status === 503) return { error: "The client platform's database needs the latest Parlé 7 update." };
    if (!r.ok) return { error: `The client platform answered ${r.status}.` };
    const text = await r.text();
    if (text.length > 300_000) return { error: "The answer was too large." };
    const stats = cleanStats(JSON.parse(text));
    if (!stats) return { error: "The answer didn't contain a user total." };
    return { data: stats };
  } catch (e) {
    const m = errText(e);
    return { error: /abort/i.test(m) ? "The client platform didn't answer within 12 seconds." : `Couldn't reach the client platform (${m.slice(0, 80)}).` };
  } finally {
    clearTimeout(timer);
  }
}

/** Refreshes one client (or every active client with a stats link). Never throws. */
export async function refreshClients(id: string | null): Promise<{ checked: number; ok: number; failed: number; errors: string[] }> {
  const targets = (await serviceRpc<Target[]>("b2b_client_targets", { p_id: id })) ?? [];
  let ok = 0;
  const errors: string[] = [];
  for (const t of targets) {
    const res = await fetchStats(t);
    try {
      if ("data" in res) {
        await serviceRpc("b2b_client_record", { p_id: t.id, p_data: res.data, p_error: null });
        ok++;
      } else {
        await serviceRpc("b2b_client_record", { p_id: t.id, p_data: null, p_error: res.error });
        errors.push(res.error);
      }
    } catch (e) {
      blog("error", "client_record_failed", { client: t.id, error: errText(e) });
      errors.push("Couldn't save the numbers.");
    }
  }
  return { checked: targets.length, ok, failed: targets.length - ok, errors };
}
