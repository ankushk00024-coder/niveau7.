/**
 * POST /api/streak/remind — called every 15 minutes by Supabase pg_cron (`streak-reminders`), carrying the Vault key in
 * `x-p7-cron`. The database decides who is due in their own time zone (`streak_reminders_claim`: at their reminder time,
 * or 21:30 when the streak is at risk; never after they practised today; once per kind per day) and this route delivers:
 * web push to each of their devices + one e-mail. Every claimed row is marked done with what happened (no addresses).
 * The same run sends the one-time review e-mail to learners who reached 3 active days (`review_emails_claim`, 10:00–19:59
 * their time, never if they already reviewed or turned e-mail reminders off).
 */
import { billingDbConfigured, DbError, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { appUrl, bulkAllowed, bulkRoom, emailConfigured, sendEmail } from "@/lib/email/brevo";
import { emailDay } from "@/lib/email/budget";
import { render } from "@/lib/email/templates";
import { reminderCopy } from "@/lib/engage/duo-streak";
import { VAPID_SUBJECT, vapidKeys } from "@/lib/push/server/vapid";
import { sendPush } from "@/lib/push/webpush";
import { engagePush, type EngageKind } from "@/lib/engage/messages";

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
  const rep = { due: due.length, push_ok: 0, push_failed: 0, email_ok: 0, email_failed: 0, review_emails: 0, engage_messages: 0, instructor_digests: 0 };

  // e-mail part of the streak reminders: at most half of the day's allowance, "practice" every third day per learner
  let room = due.length && emailConfigured() ? await bulkRoom(0.5) : 0;
  const today = new Date().toISOString().slice(0, 10);
  await Promise.all(
    due.map(async (d) => {
      const locale = d.locale === "fr" ? "fr" : "en";
      const copy = reminderCopy(d.kind, d.current, locale, d.name);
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
      if (d.email && emailConfigured() && d.kind === "practice" && !emailDay(d.email, today)) result.email = "other_day";
      else if (d.email && emailConfigured() && room-- <= 0) result.email = "skipped_daily_limit";
      else if (d.email && emailConfigured()) {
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
  if (emailConfigured() && (await bulkAllowed())) {
    try {
      const asks = (await serviceRpc<{ user_id: string; email: string; name: string | null; locale: string | null }[]>("review_emails_claim", { p_limit: 100 })) ?? [];
      for (const a of asks) {
        const locale = a.locale === "fr" ? "fr" : "en";
        if (!(await bulkAllowed())) break;
        const r = await sendEmail({ email: a.email, name: a.name }, render("review_request", { locale, name: a.name, appUrl: base }), "review_request");
        if (r.ok) rep.review_emails++;
      }
    } catch (e) {
      blog("error", "review_emails_failed", { error: errText(e) });
    }
  }
  // engagement intelligence (public.engage_messages_claim decides who, what and when, in each learner's own time zone):
  // install the app (every 3 days, at most 6), "you use Parlé 7 a lot" → Premium (every 5 days, at most 4), come back
  // after 1–30 days without practice (push morning + evening, e-mail on days 2/4/7/14/21/30), and win-back for people who turned
  // auto-pay off (day 1, then every 3 days, at most 3, while they still have access) or whose subscription ended (days 1, 7, 21).
  // It replaces the old one-time install reminder (its sends still count, so nobody gets a double).
  // The claim gets the number of e-mails that may still go out, so nobody uses up their turn on an e-mail that can't be sent
  // (migration 20261224000100; a database without it doesn't know p_emails, runs nothing and answers PGRST202: ask the old way).
  try {
    type Msg = { event: number; user_id: string; kind: EngageKind; email: string | null; push: boolean; name: string | null; locale: string | null; data: Record<string, unknown> };
    let mailRoom = emailConfigured() ? Math.min(150, await bulkRoom()) : 0;
    const msgs =
      (await serviceRpc<Msg[]>("engage_messages_claim", { p_limit: 150, p_emails: mailRoom }).catch((e) => {
        if (!(e instanceof DbError && e.code === "PGRST202")) throw e;
        return serviceRpc<Msg[]>("engage_messages_claim", { p_limit: 150 });
      })) ?? [];
    const vk = msgs.some((m) => m.push) ? keys ?? (await vapidKeys().catch(() => null)) : null;
    for (const m of msgs) {
      const locale = m.locale === "fr" ? "fr" : "en";
      const result = { push_ok: 0, push_failed: 0, email: null as string | null };
      const p = engagePush(m.kind, locale, { ...m.data, name: m.name });
      if (m.push && vk) {
        const targets = (await serviceRpc<{ id: string; endpoint: string; p256dh: string; auth: string }[]>("push_targets", { p_user: m.user_id }).catch(() => [])) ?? [];
        for (const t of targets.slice(0, 5)) {
          const r = await sendPush(t, p, vk, VAPID_SUBJECT());
          if (r.ok) result.push_ok++;
          else result.push_failed++;
          await serviceRpc("push_result", { p_id: t.id, p_ok: r.ok, p_gone: r.gone }).catch(() => {});
        }
      }
      // win-back for a cancelled subscription is worth more than a reminder: it only respects the monthly reserve
      const fits = m.kind === "msg_cancel" ? await bulkAllowed(undefined, { paced: false }) : mailRoom > 0;
      if (m.email && fits) mailRoom--;
      if (m.email && emailConfigured() && !fits) result.email = "skipped_daily_limit";
      else if (m.email && emailConfigured()) {
        const kind =
          m.kind === "msg_install" ? "install_app" : m.kind === "msg_upgrade" ? "engage_upgrade" : m.kind === "msg_cancel" ? "cancel_why" : m.kind === "msg_push" ? "push_on" : "engage_winback";
        const vars = {
          locale,
          name: m.name,
          appUrl: base,
          method: (m.data.method as string | undefined) ?? null,
          sessions: (m.data.free_sessions as number | undefined) ?? null,
          idleDays: (m.data.idle_days as number | undefined) ?? null,
          paying: (m.data.paying as boolean | undefined) ?? null,
          stage: (m.data.stage as "autopay_off" | "cancelled" | undefined) ?? null,
          installed: (m.data.installed as boolean | undefined) ?? null,
          nth: (m.data.nth as number | undefined) ?? null,
          date: (m.data.ends_at as string | undefined) ?? null,
        } as const;
        const r = await sendEmail({ email: m.email, name: m.name }, render(kind, vars), kind);
        result.email = r.ok ? "sent" : "failed";
      }
      rep.engage_messages++;
      await serviceRpc("engage_message_done", { p_event: m.event, p_result: result }).catch(() => {});
    }
  } catch (e) {
    blog("error", "engage_messages_failed", { error: errText(e) });
  }
  // instructors with unread learner messages they haven't seen: one e-mail at most every 2 hours (instructor_digest_claim)
  try {
    const digests = (await serviceRpc<{ id: string; name: string; email: string; unread: number }[]>("instructor_digest_claim", {})) ?? [];
    if (digests.length && emailConfigured()) {
      for (const d of digests) {
        if (!(await bulkAllowed(40, { paced: false }))) break; // instructors: more important than reminders, still never at the codes' expense
        const r = await sendEmail({ email: d.email, name: d.name }, render("instructor_messages", { locale: "en", name: d.name, appUrl: base, unread: d.unread }), "instructor_messages");
        if (r.ok) rep.instructor_digests++;
      }
    }
  } catch (e) {
    // the marketplace tables may not exist yet on an older database: never block reminders
    blog("warn", "instructor_digest_failed", { error: errText(e) });
  }
  if (due.length || rep.review_emails || rep.engage_messages || rep.instructor_digests) blog("info", "streak_reminders_sent", rep);
  return json(rep);
}
