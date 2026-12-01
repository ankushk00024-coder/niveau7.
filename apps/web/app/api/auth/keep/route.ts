/**
 * POST /api/auth/keep { access_token, refresh_token } — back up the current sign-in in an HttpOnly cookie (called after every
 * sign-in and token refresh). The access token must be valid, so only the signed-in browser can store its own session.
 * DELETE /api/auth/keep — forget it (sign-out).
 */
import { keepConfigured, keepCookie, reply, sameOrigin, userOf } from "@/lib/auth-keep";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!keepConfigured()) return reply({ kept: false }, 503);
  if (!sameOrigin(req)) return reply({ error: "forbidden" }, 403);
  const body = (await req.json().catch(() => null)) as { access_token?: unknown; refresh_token?: unknown } | null;
  const at = typeof body?.access_token === "string" ? body.access_token : "";
  const rt = typeof body?.refresh_token === "string" ? body.refresh_token : "";
  if (!at || at.length > 8192 || !/^[A-Za-z0-9._-]{8,512}$/.test(rt)) return reply({ error: "bad_request" }, 400);
  if (!(await userOf(at))) return reply({ error: "unauthenticated" }, 401);
  return reply({ kept: true }, 200, keepCookie(req, rt));
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return reply({ error: "forbidden" }, 403);
  return reply({ kept: false }, 200, keepCookie(req, null));
}
