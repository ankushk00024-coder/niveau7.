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
import { STREAK_SHARE } from "@/lib/email/budget";
import { render } from "@/lib/email/templates";
import { stopUrl } from "@/lib/email/unsubscribe";
import { reminderCopy } from "@/lib/engage/duo-streak";
import { VAPID_SUBJECT, vapidKeys } from "@/lib/push/server/vapid";
import { sendPush } from "@/lib/push/webpush";
import { flushDemoMail } from "@/lib/instructors/server/demo-mail";
import { flushTeacherMail } from "@/lib/instructors/server/mail";
import { sendInstructorRefunds } from "@/lib/instructors/server/pay";
import { sendCheckoutReminders, sendOfferNews, sendTeacherNews } from "@/lib/engage/server/campaigns";
import { sendThankYouOffers } from "@/lib/engage/server/thank-you";
import { engagePush, type EngageKind } from "@/lib/engage/messages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Due = {
  id: string;
  user_id?: string;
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

  // demo calls first: their reminders are the only ones here that must arrive at a certain minute
  const demoMails = await flushDemoMail();

  let due: Due[] = [];
  try {
    due = (await serviceRpc<Due[]>("streak_reminders_claim", { p_limit: 300 })) ?? [];
  } catch (e) {
    blog("error", "streak_claim_failed", { error: errText(e) });
    return json({ error: "claim_failed" }, 500);
  }

  const keys = due.some((d) => d.push.length) ? await vapidKeys().catch(() => null) : null;
  const base = appUrl();
  const rep = { due: due.length, push_ok: 0, push_failed: 0, email_ok: 0, email_failed: 0, review_emails: 0, engage_messages: 0, thank_you_offers: 0, checkout_reminders: 0, offer_news: 0, teacher_news: 0, demo_mails: demoMails, instructor_digests: 0, teacher_mails: 0 };

  // a streak that can still be saved gets its e-mail every day, longest streak first, and is first in line for the day's e-mails.
  // A streak that has already ended gets the notification only: the come-back e-mails take over.
  let room = due.length && emailConfigured() ? await bulkRoom(STREAK_SHARE) : 0;
  due.sort((a, b) => b.current - a.current);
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
      if (d.email && emailConfigured() && d.current <= 0) result.email = "streak_over";
      else if (d.email && emailConfigured() && room-- <= 0) result.email = "skipped_daily_limit";
      else if (d.email && emailConfigured()) {
        const stop = await stopUrl(base, d.user_id, locale);
        const mail = render(d.kind === "at_risk" ? "streak_at_risk" : "streak_practice", { locale, name: d.name, appUrl: base, streak: d.current, freezesLeft: d.freezes_left, notifications: d.push.length > 0, stopUrl: stop });
        const r = await sendEmail({ email: d.email, name: d.name }, mail, `streak_${d.kind}`, { stopUrl: stop });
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
        const stop = await stopUrl(base, a.user_id, locale);
        const r = await sendEmail({ email: a.email, name: a.name }, render("review_request", { locale, name: a.name, appUrl: base, stopUrl: stop }), "review_request", { stopUrl: stop });
        if (r.ok) rep.review_emails++;
      }
    } catch (e) {
      blog("error", "review_emails_failed", { error: errText(e) });
    }
  }
  // the $11 thank-you price for regular free learners (only while staff have it switched on), before the ordinary messages
  try {
    rep.thank_you_offers = await sendThankYouOffers();
  } catch (e) {
    blog("warn", "thank_you_offers_failed", { error: errText(e) });
  }
  // campaigns staff switched on in Admin → Growth: New Year price, one reminder of an unused $11 price, one of an unfinished payment, one teacher a day
  for (const [key, send] of [["offer_news", sendOfferNews], ["checkout_reminders", sendCheckoutReminders], ["teacher_news", sendTeacherNews]] as const)
    try {
      rep[key] = await send();
    } catch (e) {
      blog("warn", `${key}_failed`, { error: errText(e) });
    }
  // engagement intelligence (public.engage_messages_claim decides who, what and when, in each learner's own time zone):
  // install the app (push, every 2 days), turn on notifications (e-mail every 2 days while practising), "you use Parlé 7 a lot" →
  // Premium, come back (push daily, e-mail on days 2/4/7/9/12/14/30 away; at most one reminder e-mail a day), and win-back for people who turned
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
          notifications: (m.data.notifications as boolean | undefined) ?? null,
          stopUrl: await stopUrl(base, m.user_id, locale),
        } as const;
        const r = await sendEmail({ email: m.email, name: m.name }, render(kind, vars), kind, { stopUrl: vars.stopUrl });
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
    const digests = (await serviceRpc<{ id: string; name: string; email: string; unread: number; locale?: string; has_account?: boolean }[]>("instructor_digest_claim", {})) ?? [];
    if (digests.length && emailConfigured()) {
      for (const d of digests) {
        if (!(await bulkAllowed(40, { paced: false }))) break; // instructors: more important than reminders, still never at the codes' expense
        const r = await sendEmail({ email: d.email, name: d.name }, render("instructor_messages", { locale: d.locale === "fr" ? "fr" : "en", name: d.name, appUrl: base, unread: d.unread, account: d.has_account }), "instructor_messages");
        if (r.ok) rep.instructor_digests++;
      }
    }
  } catch (e) {
    // the marketplace tables may not exist yet on an older database: never block reminders
    blog("warn", "instructor_digest_failed", { error: errText(e) });
  }
  // teachers: sessions over for 48 hours count as done, reminders, refunds that are waiting, and e-mails to teachers and the team
  try {
    await serviceRpc("teacher_sweep", {});
    await sendInstructorRefunds();
    const m = await flushTeacherMail();
    rep.teacher_mails = m.teachers + m.team;
  } catch (e) {
    blog("warn", "teacher_sweep_failed", { error: errText(e) });
  }
  if (due.length || demoMails || rep.thank_you_offers || rep.review_emails || rep.teacher_mails || rep.engage_messages || rep.instructor_digests) blog("info", "streak_reminders_sent", rep);
  return json(rep);
}
