/**
 * POST /api/creator/portal { key } — a creator's own read-only dashboard. The key (from the #fragment of their private link) is
 * hashed here; the database returns only that creator's numbers, and never a learner's name or e-mail. Unknown or switched-off
 * keys get 404 (no hint which).
 */
import { readJson } from "@/lib/ai/auth";
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { KEY_RE, keyHash } from "@/lib/referral/portal";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const b = await readJson<{ key?: string }>(req, 500);
  if (!b?.key || !KEY_RE.test(b.key)) return json({ error: "not_found" }, 404);
  if (!billingDbConfigured()) return json({ error: "unavailable" }, 503);
  try {
    const d = await serviceRpc<Record<string, unknown> | null>("creator_portal", { p_hash: await keyHash(b.key) });
    if (!d) return json({ error: "not_found" }, 404);
    return new Response(JSON.stringify(d), { headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });
  } catch (e) {
    blog("error", "creator_portal_failed", { error: errText(e) });
    return json({ error: "unavailable" }, 503);
  }
}
