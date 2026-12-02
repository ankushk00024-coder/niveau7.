/** GET /api/push/key — the public VAPID key browsers need to subscribe to streak reminders (public by design). */
import { json } from "@/lib/billing/server/user";
import { vapidKeys } from "@/lib/push/server/vapid";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const k = await vapidKeys();
    if (!k) return json({ error: "push_not_configured" }, 503);
    return new Response(JSON.stringify({ key: k.publicKey }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
  } catch {
    return json({ error: "push_unavailable" }, 503);
  }
}
