/**
 * POST /api/auth/restore — the browser lost its saved sign-in (Safari storage purge, closed private tab…): renew it from the
 * HttpOnly backup cookie and hand the fresh session back. 204 = nothing to restore; 401 = the backup was no longer valid.
 */
import { keepConfigured, keepCookie, readKeep, refreshWith, reply, sameOrigin } from "@/lib/auth-keep";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!keepConfigured()) return reply(null, 204);
  if (!sameOrigin(req)) return reply({ error: "forbidden" }, 403);
  const rt = readKeep(req);
  if (!rt) return reply(null, 204);
  const r = await refreshWith(rt);
  if (r.ok) return reply({ session: r.session }, 200, keepCookie(req, r.session.refresh_token));
  if (r.invalid) return reply({ error: "expired" }, 401, keepCookie(req, null));
  return reply({ error: "unavailable" }, 503);
}
