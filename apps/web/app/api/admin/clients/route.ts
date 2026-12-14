/**
 * POST /api/admin/clients { action: "refresh", client_id } — fetch one client's live numbers now (staff JWT; the database
 * checks the permission and a rate limit first). Saving clients and typing numbers go straight to the database from the browser.
 */
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { billingDbConfigured } from "@/lib/billing/server/db";
import { refreshClients } from "@/lib/clients/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const who = await requirePerm(req, "analytics.view");
  if (who instanceof Response) return who;
  if (!billingDbConfigured()) return json({ error: "backend_not_configured" }, 503);
  const body = (await readJson(req)) as { action?: string; client_id?: string } | null;
  if (body?.action !== "refresh" || !UUID.test(body.client_id ?? "")) return json({ error: "bad_request" }, 400);
  const can = await rpcAs<boolean>(who.headers, "admin_client_can_refresh", { p_id: body.client_id });
  if (!can.ok) return json({ error: can.error.includes("rate_limited") ? "rate_limited" : can.error.includes("forbidden") ? "forbidden" : "failed" }, 403);
  if (!can.data) return json({ error: "no_stats_link" }, 400);
  const r = await refreshClients(body.client_id!);
  return json(r.ok ? { ok: true } : { ok: false, error_text: r.errors[0] ?? "Couldn't refresh." });
}
