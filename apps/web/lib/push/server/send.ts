/**
 * Push a notification to every browser a learner turned notifications on in (server only). Dead subscriptions (404/410)
 * are removed, repeated failures pruned. Never throws: a push is a bonus on top of the e-mail, never a blocker.
 */
if (typeof window !== "undefined") throw new Error("push is server-only");

import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { sendPush, type PushMessage } from "@/lib/push/webpush";
import { VAPID_SUBJECT, vapidKeys } from "./vapid";

type Target = { id: string; endpoint: string; p256dh: string; auth: string };

export async function pushToUser(userId: string, msg: PushMessage): Promise<{ sent: number; failed: number; devices: number }> {
  const out = { sent: 0, failed: 0, devices: 0 };
  try {
    const targets = (await serviceRpc<Target[]>("push_targets", { p_user: userId })) ?? [];
    out.devices = targets.length;
    if (!targets.length) return out;
    const keys = await vapidKeys();
    if (!keys) return out;
    for (const t of targets) {
      const r = await sendPush(t, msg, keys, VAPID_SUBJECT()).catch(() => ({ ok: false, gone: false, status: 0 }));
      if (r.ok) out.sent++;
      else out.failed++;
      await serviceRpc("push_result", { p_id: t.id, p_ok: r.ok, p_gone: r.gone }).catch(() => {});
    }
  } catch (e) {
    blog("warn", "push_to_user_failed", { user: userId, error: errText(e) });
  }
  return out;
}
