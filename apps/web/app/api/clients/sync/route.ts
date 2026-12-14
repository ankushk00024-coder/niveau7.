/** POST /api/clients/sync — every 6 hours (pg_cron `b2b-clients-sync`, Vault key in `x-p7-cron`): fetches every active client's numbers. */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { json } from "@/lib/billing/server/user";
import { refreshClients } from "@/lib/clients/server";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!billingDbConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  return json({ done: true, ...(await refreshClients(null)) });
}
