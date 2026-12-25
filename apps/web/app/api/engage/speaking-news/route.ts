/**
 * POST /api/engage/speaking-news {"round": 1|2, "dry"?: true} — one-off news to everyone who has tried speaking (Vault cron key only).
 * Nobody gets the same round twice; calling it again only retries e-mails that failed. `dry` counts the people and sends nothing.
 * E-mails respect the reserve kept for codes and payments, not the daily pacing of reminders.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { bulkAllowed, emailConfigured } from "@/lib/email/brevo";
import { speakingNews } from "@/lib/engage/server/speaking-news";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!billingDbConfigured() || !emailConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  const body = (await req.json().catch(() => null)) as { round?: unknown; dry?: unknown } | null;
  const round = body?.round;
  if (round !== 1 && round !== 2) return json({ error: "validation" }, 400);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
    // checked first, so nobody uses up their turn while e-mails can't go out
    if (!(await bulkAllowed(undefined, { paced: false }))) return json({ error: "email_reserve" }, 503);
    const rep = await speakingNews(round, body?.dry === true);
    blog("info", "speaking_news", rep);
    return json(rep);
  } catch (e) {
    blog("error", "speaking_news_failed", { error: errText(e) });
    return json({ error: "failed" }, 500);
  }
}
