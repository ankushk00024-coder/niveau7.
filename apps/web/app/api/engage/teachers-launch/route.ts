/**
 * POST /api/engage/teachers-launch {"send"?: true} — announces the first live teachers to every learner (Vault cron key only).
 * Without "send" it returns the finished e-mail and how many people are waiting, and sends nothing. Each sending call takes the next 200.
 * Refuses while no teacher is live or the business address is missing.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { bulkAllowed, emailConfigured } from "@/lib/email/brevo";
import { teachersLaunch } from "@/lib/engage/server/teachers-launch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!billingDbConfigured() || !emailConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  // only an explicit {"send": true} sends; anything else is a preview
  const send = ((await req.json().catch(() => null)) as { send?: unknown } | null)?.send === true;
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
    // checked first, so nobody uses up their turn while e-mails can't go out
    if (send && !(await bulkAllowed(undefined, { paced: false }))) return json({ error: "email_reserve" }, 503);
    const rep = await teachersLaunch(send);
    if (send) blog("info", "teachers_launch", { ...rep, teachers: rep.teachers.length, preview: undefined });
    return json(rep, "error" in rep ? 409 : 200);
  } catch (e) {
    blog("error", "teachers_launch_failed", { error: errText(e) });
    return json({ error: "failed" }, 500);
  }
}
