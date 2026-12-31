/**
 * Messages of the campaigns staff switch on in Admin → Growth (server only, every 15 minutes with the reminders): the New Year price, one
 * reminder of an unused $11 price, one reminder of an unfinished payment, and one teacher a day. The database decides who, when (10:00–19:59 local) and writes the in-app message
 * first (that is the claim: nobody gets it twice); this sends the e-mail and the phone notification.
 */
import { monthsOf } from "@/lib/billing/catalog";
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { appUrl, bulkAllowed, emailConfigured, NEWS_TAG, sendEmail } from "@/lib/email/brevo";
import { type EmailVars, render, type RenderedEmail } from "@/lib/email/templates";
import type { TeacherCard } from "@/lib/email/campaigns";
import { stopUrl } from "@/lib/email/unsubscribe";
import { engagePush } from "@/lib/engage/messages";
import { photoUrl } from "@/lib/instructors/shared";
import { pushToUser } from "@/lib/push/server/send";

type L = "en" | "fr";
export type To = { event: number; user_id: string; email: string | null; push: boolean; name: string | null; locale: string | null };
type Base = Pick<EmailVars, "locale" | "name" | "appUrl"> & { stopUrl?: string };

/** One learner: e-mail (tried twice, never without a way to stop them) and phone notification; the result is kept with the event. */
export async function deliver(d: To, mail: ((v: Base) => RenderedEmail) | null, push: (l: L) => ReturnType<typeof engagePush>): Promise<void> {
  const base = appUrl();
  const locale: L = d.locale === "fr" ? "fr" : "en";
  const result = { push_ok: 0, push_failed: 0, email: null as string | null };
  try {
    if (d.email && mail) {
      const stop = await stopUrl(base, d.user_id, locale);
      if (!stop) result.email = "failed";
      else {
        const m = mail({ locale, name: d.name, appUrl: base, stopUrl: stop });
        let r = await sendEmail({ email: d.email, name: d.name }, m, NEWS_TAG, { stopUrl: stop });
        if (!r.ok && !r.permanent) r = await sendEmail({ email: d.email, name: d.name }, m, NEWS_TAG, { stopUrl: stop });
        result.email = r.ok ? "sent" : "failed";
        if (!r.ok) blog("warn", "campaign_email_failed", { user: d.user_id, error: r.error });
      }
    }
    if (d.push) {
      const p = await pushToUser(d.user_id, push(locale));
      result.push_ok = p.sent;
      result.push_failed = p.failed;
    }
  } catch (e) {
    if (d.email && !result.email) result.email = "failed";
    blog("warn", "campaign_message_failed", { user: d.user_id, error: errText(e) });
  }
  await serviceRpc("engage_message_done", { p_event: d.event, p_result: result }).catch(() => {});
}
export async function six<T>(list: T[], f: (x: T) => Promise<void>) {
  const queue = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await f(x); }));
}
const mayMail = async () => emailConfigured() && (await bulkAllowed(undefined, { paced: false }));

type Offer = To & { what: "new_year" | "new_year_last" | "thanks_again"; timezone: string; price: number; full: number; months: number; expires_at: string; address: string | null };
export async function sendOfferNews(): Promise<number> {
  const due = (await serviceRpc<Offer[]>("offer_news_claim", { p_limit: 40, p_mail: await mayMail() })) ?? [];
  await six(due, (d) =>
    deliver(
      d,
      d.address && d.what !== "new_year_last"
        ? (v) => render(d.what === "new_year" ? "new_year_offer" : "thank_you_again", { ...v, timezone: d.timezone, date: d.expires_at, address: d.address!, offer: { price: d.price, full: d.full, months: d.months } })
        : null,
      (l) => engagePush("msg_offer", l, { name: d.name, what: d.what, price: d.price, months: d.months, full: d.full }),
    ),
  );
  return due.length;
}

type Left = To & { plan: string; timezone: string; offer: { price: number; full: number; months: number } | null; expires_at: string | null; address: string | null };
/** One reminder, ever, to a learner who opened the payment page and didn't pay (`checkout_reminders_claim` decides who and when). */
export async function sendCheckoutReminders(): Promise<number> {
  const due = (await serviceRpc<Left[]>("checkout_reminders_claim", { p_limit: 40, p_mail: await mayMail() })) ?? [];
  await six(due, (d) =>
    deliver(
      d,
      d.address ? (v) => render("checkout_left", { ...v, timezone: d.timezone, date: d.expires_at, address: d.address!, planId: d.plan, offer: d.offer ?? undefined }) : null,
      (l) => engagePush("msg_checkout", l, { name: d.name, pro: d.plan.startsWith("pro"), months: monthsOf(d.plan), price: d.offer?.price, full: d.offer?.full, offerMonths: d.offer?.months }),
    ),
  );
  return due.length;
}

export type TeacherRow = Omit<TeacherCard, "photo"> & { photo_path: string | null };
export const cardOf = ({ photo_path, ...t }: TeacherRow): TeacherCard => ({ ...t, photo: photoUrl(photo_path) });
export async function sendTeacherNews(): Promise<number> {
  const r = await serviceRpc<{ address: string | null; teacher: TeacherRow; people: To[] } | null>("teacher_news_claim", { p_limit: 40, p_mail: await mayMail() });
  if (!r?.people.length) return 0;
  const teacher = cardOf(r.teacher);
  const push = (l: L) => engagePush("msg_teacher", l, { teacher: teacher.name, slug: teacher.slug, advisor: teacher.formats.includes("Exam advisor"), demo: teacher.demo });
  await six(r.people, (d) => deliver(d, r.address ? (v) => render("teacher_news", { ...v, teacher, address: r.address! }) : null, push));
  return r.people.length;
}
