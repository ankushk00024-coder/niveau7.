/** GET /api/platform/signer — the public half of this site's stats-signing key (client platforms check signed requests with it). */
import { signerKeys } from "@/lib/clients/signer";

export const dynamic = "force-dynamic";

export async function GET() {
  const k = await signerKeys().catch(() => null);
  if (!k) return new Response(JSON.stringify({ error: "unavailable" }), { status: 503, headers: { "content-type": "application/json" } });
  return new Response(JSON.stringify(k.publicJwk), { headers: { "content-type": "application/json", "cache-control": "public, max-age=3600" } });
}
