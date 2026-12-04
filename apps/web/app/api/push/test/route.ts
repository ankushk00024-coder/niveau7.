/**
 * POST /api/push/test  { locale?: "en" | "fr" }  →  { sent, failed, devices }
 * Sends one test notification to the signed-in learner's own browsers (at most one per minute, `push_test_take`), so they can
 * see that notifications really arrive after turning them on.
 */
import { json, requireUser } from "@/lib/billing/server/user";
import { userRpc } from "@/lib/billing/server/db";
import { pushToUser } from "@/lib/push/server/send";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await requireUser(req);
  if (user instanceof Response) return user;
  let fr = false;
  try {
    const raw = await req.text();
    if (raw.length > 200) return json({ error: "bad_request" }, 400);
    fr = (raw ? JSON.parse(raw) : {}).locale === "fr";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const ok = await userRpc<boolean>(user.token, "push_test_take").catch(() => null);
  if (ok === null) return json({ error: "push_unavailable" }, 503);
  if (!ok) return json({ error: "too_soon" }, 429);
  const r = await pushToUser(user.id, {
    title: fr ? "Les notifications fonctionnent" : "Notifications are on",
    body: fr ? "Vous recevrez ici vos rappels de série et vos confirmations de paiement." : "You’ll get your streak reminders and payment confirmations here.",
    url: "/app",
    tag: "test",
  });
  return json(r);
}
