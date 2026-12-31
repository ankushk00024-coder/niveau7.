/** GET: the New Year price while it is on (null otherwise), for people who aren't signed in. Nothing personal; kept 5 minutes at the edge. */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";

export async function GET() {
  const offer = billingDbConfigured() ? await serviceRpc("new_year_public", {}).catch(() => null) : null;
  return Response.json({ offer }, { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
}
