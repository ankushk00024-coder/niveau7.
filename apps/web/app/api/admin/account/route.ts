/**
 * POST /api/admin/account — operations that need the server's secret key.
 *   { action: "sync_ban", user_id }  → match the Supabase Auth ban to the account's suspension (users.manage)
 *   { action: "delete", user_id, confirm_email, reason } → permanent deletion (users.delete, super admins only)
 *   { action: "test_push", user_id } → one test notification to every phone/browser registered to that account (users.manage)
 * The permission is checked in the database as the caller first; the deletion is audited before anything is removed.
 */
import { readJson } from "@/lib/ai/auth";
import { pushToUser } from "@/lib/push/server/send";
import { adminServerConfigured, banDuration, blockState, deleteAuthUser, deleteUserFiles, json, requirePerm, rpcAs, setBan } from "@/lib/admin/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Body = { action?: string; user_id?: string; confirm_email?: string; reason?: string };

export async function POST(req: Request) {
  const b = await readJson<Body>(req, 4000);
  if (!b || !b.user_id || !UUID.test(b.user_id)) return json({ error: "validation" }, 400);
  if (!adminServerConfigured()) return json({ error: "server_key_missing" }, 503);

  if (b.action === "sync_ban") {
    const g = await requirePerm(req, "users.manage");
    if (g instanceof Response) return g;
    const st = await blockState(b.user_id);
    if (!st) return json({ error: "state_failed" }, 503);
    const ok = await setBan(b.user_id, banDuration(st));
    return ok ? json({ ok: true, blocked: st.blocked }) : json({ error: "ban_failed" }, 502);
  }

  if (b.action === "test_push") {
    const g = await requirePerm(req, "users.manage");
    if (g instanceof Response) return g;
    const r = await pushToUser(b.user_id, {
      title: "Parlé 7",
      body: "Test from the Parlé 7 team: notifications reach this phone even when the app is closed. ✓",
      url: "/app",
      tag: "test",
    });
    return json({ ok: true, ...r });
  }

  if (b.action === "delete") {
    const g = await requirePerm(req, "users.delete");
    if (g instanceof Response) return g;
    if (b.user_id === g.userId) return json({ error: "not_on_yourself" }, 400);
    const prep = await rpcAs<{ ok: boolean }>(g.headers, "admin_delete_prepare", { p_user: b.user_id, p_confirm_email: b.confirm_email ?? "", p_reason: b.reason ?? "" });
    if (!prep.ok) {
      const known = ["confirmation_mismatch", "active_subscription", "reason_required", "forbidden_target", "user_not_found", "rate_limited"].find((k) => prep.error.includes(k));
      return json({ error: known ?? "delete_refused" }, 400);
    }
    // stop new sign-ins first, then files, then the identity (profile + learner data cascade; financial rows are kept, unlinked)
    await setBan(b.user_id, "876000h");
    const files = await deleteUserFiles(b.user_id);
    const ok = await deleteAuthUser(b.user_id);
    return ok ? json({ ok: true, files_deleted: files }) : json({ error: "auth_delete_failed", files_deleted: files }, 502);
  }

  return json({ error: "validation" }, 400);
}
