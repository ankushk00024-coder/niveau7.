/**
 * POST /api/streak/remind — called every 15 minutes by Supabase pg_cron (`streak-reminders`), carrying the Vault key in
 * `x-p7-cron`. The database decides who is due in their own time zone (`streak_reminders_claim`: at their reminder time,
 * or 21:30 when the streak is at risk; never after they practised today; once per kind per day) and this route delivers:
 * web push to each of their devices + one e-mail. Every claimed row is marked done with what happened (no addresses).
 * The same run sends the one-time review e-mail to learners who reached 3 active days (`review_emails_claim`, 10:00–19:59
 * their time, never if they already reviewed or turned e-mail reminders off).
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { appUrl, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { reminderCopy } from "@/lib/engage/duo-streak";
import { VAPID_SUBJECT, vapidKeys } from "@/lib/push/server/vapid";
import { sendPush } from "@/lib/push/webpush";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Due = {
  id: string;
  kind: "practice" | "at_risk";
  current: number;
  freezes_left: number;
  email: string | null;
  name: string | null;
  locale: string | null;
  push: { id: string; endpoint: string; p256dh: string; auth: string }[];
};

export async function POST(req: Request) {
  if (!billingDbConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch (e) {
    blog("error", "streak_remind_auth_failed", { error: errText(e) });
    return json({ error: "unavailable" }, 503);
  }

  let due: Due[] = [];
  try {
    due = (await serviceRpc<Due[]>("streak_reminders_claim", { p_limit: 300 })) ?? [];
  } catch (e) {
    blog("error", "streak_claim_failed", { error: errText(e) });
    return json({ error: "claim_failed" }, 500);
  }

  const keys = due.some((d) => d.push.length) ? await vapidKeys().catch(() => null) : null;
  const base = appUrl();
  const rep = { due: due.length, push_ok: 0, push_failed: 0, email_ok: 0, email_failed: 0, review_emails: 0, install_reminders: 0 };

  await Promise.all(
    due.map(async (d) => {
      const locale = d.locale === "fr" ? "fr" : "en";
      const copy = reminderCopy(d.kind, d.current, locale);
      const result = { push_ok: 0, push_failed: 0, email: null as string | null };
      if (keys) {
        for (const s of d.push.slice(0, 5)) {
          const r = await sendPush(s, { title: copy.title, body: copy.body, url: "/app", tag: `streak-${d.kind}` }, keys, VAPID_SUBJECT());
          if (r.ok) {
            rep.push_ok++;
            result.push_ok++;
          } else {
            rep.push_failed++;
            result.push_failed++;
          }
          await serviceRpc("push_result", { p_id: s.id, p_ok: r.ok, p_gone: r.gone }).catch(() => {});
        }
      }
      if (d.email && emailConfigured()) {
        const mail = render(d.kind === "at_risk" ? "streak_at_risk" : "streak_practice", { locale, name: d.name, appUrl: base, streak: d.current, freezesLeft: d.freezes_left });
        const r = await sendEmail({ email: d.email, name: d.name }, mail, `streak_${d.kind}`);
        result.email = r.ok ? "sent" : "failed";
        if (r.ok) rep.email_ok++;
        else rep.email_failed++;
      }
      await serviceRpc("streak_reminder_done", { p_id: d.id, p_result: result }).catch(() => {});
    }),
  );
  // review requests (only claimed when e-mail can actually be sent: claiming marks them as asked)
  if (emailConfigured()) {
    try {
      const asks = (await serviceRpc<{ user_id: string; email: string; name: string | null; locale: string | null }[]>("review_emails_claim", { p_limit: 100 })) ?? [];
      for (const a of asks) {
        const locale = a.locale === "fr" ? "fr" : "en";
        const r = await sendEmail({ email: a.email, name: a.name }, render("review_request", { locale, name: a.name, appUrl: base }), "review_request");
        if (r.ok) rep.review_emails++;
      }
    } catch (e) {
      blog("error", "review_emails_failed", { error: errText(e) });
    }
  }
  // "put Parlé 7 on your home screen": once, a week after joining, when no device has it (push + e-mail)
  try {
    const asks = (await serviceRpc<{ user_id: string; email: string | null; name: string | null; locale: string | null; method: string | null }[]>("install_reminders_claim", { p_limit: 100 })) ?? [];
    const vk = asks.length ? keys ?? (await vapidKeys().catch(() => null)) : null;
    for (const a of asks) {
      const locale = a.locale === "fr" ? "fr" : "en";
      const result = { push_ok: 0, push_failed: 0, email: null as string | null };
      if (vk) {
        const targets = (await serviceRpc<{ id: string; endpoint: string; p256dh: string; auth: string }[]>("push_targets", { p_user: a.user_id }).catch(() => [])) ?? [];
        for (const s of targets.slice(0, 5)) {
          const r = await sendPush(
            s,
            {
              title: locale === "fr" ? "Parlé 7 à un geste" : "Parlé 7, one tap away",
              body: locale === "fr" ? "Ajoutez Parlé 7 à votre écran d’accueil : 10 secondes, on vous montre où toucher." : "Add Parlé 7 to your home screen: 10 seconds, we’ll show you where to tap.",
              url: "/app?install=1",
              tag: "install-app",
            },
            vk,
            VAPID_SUBJECT(),
          );
          if (r.ok) result.push_ok++;
          else result.push_failed++;
          await serviceRpc("push_result", { p_id: s.id, p_ok: r.ok, p_gone: r.gone }).catch(() => {});
        }
      }
      if (a.email && emailConfigured()) {
        const r = await sendEmail({ email: a.email, name: a.name }, render("install_app", { locale, name: a.name, appUrl: base, method: a.method }), "install_app");
        result.email = r.ok ? "sent" : "failed";
      }
      rep.install_reminders++;
      await serviceRpc("install_reminder_done", { p_user: a.user_id, p_result: result }).catch(() => {});
    }
  } catch (e) {
    blog("error", "install_reminders_failed", { error: errText(e) });
  }
  if (due.length || rep.review_emails || rep.install_reminders) blog("info", "streak_reminders_sent", rep);
  return json(rep);
}
