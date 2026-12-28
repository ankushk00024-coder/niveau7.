/**
 * Gives regular free learners their thank-you price and tells them, once (server only, every 15 minutes with the reminders). The database
 * decides who and when (`loyalty_offers_claim`: switched on by staff, 10:00–19:59 local, at most two messages a day) and writes the in-app
 * message; this sends the e-mail and the phone notification. No postal address set = no e-mail address comes back.
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { blog, errText } from "@/lib/billing/server/log";
import { appUrl, bulkAllowed, emailConfigured, NEWS_TAG, sendEmail } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { stopUrl } from "@/lib/email/unsubscribe";
import { engagePush } from "@/lib/engage/messages";
import { pushToUser } from "@/lib/push/server/send";

type Due = { event: number; user_id: string; email: string | null; push: boolean; name: string | null; locale: string | null; timezone: string; price: number; full: number; months: number; expires_at: string; address: string | null };

export async function sendThankYouOffers(): Promise<number> {
  const mail = emailConfigured() && (await bulkAllowed(undefined, { paced: false }));
  const due = (await serviceRpc<Due[]>("loyalty_offers_claim", { p_limit: 40, p_mail: mail })) ?? [];
  const base = appUrl();
  const queue = [...due];
  const one = async (d: Due) => {
    const locale = d.locale === "fr" ? "fr" : "en";
    const result = { push_ok: 0, push_failed: 0, email: null as string | null };
    try {
      if (d.email && d.address) {
        const stop = await stopUrl(base, d.user_id, locale);
        if (!stop) result.email = "failed"; // a promotional e-mail never goes out without a way to stop them
        else {
          const m = render("thank_you_offer", { locale, name: d.name, appUrl: base, timezone: d.timezone, date: d.expires_at, address: d.address, offer: { price: d.price, full: d.full, months: d.months }, stopUrl: stop });
          let r = await sendEmail({ email: d.email, name: d.name }, m, NEWS_TAG, { stopUrl: stop });
          if (!r.ok && !r.permanent) r = await sendEmail({ email: d.email, name: d.name }, m, NEWS_TAG, { stopUrl: stop });
          result.email = r.ok ? "sent" : "failed";
          if (!r.ok) blog("warn", "offer_email_failed", { user: d.user_id, error: r.error });
        }
      }
      if (d.push) {
        const p = await pushToUser(d.user_id, engagePush("msg_offer", locale, { name: d.name, price: d.price, months: d.months, full: d.full }));
        result.push_ok = p.sent;
        result.push_failed = p.failed;
      }
    } catch (e) {
      if (d.email && !result.email) result.email = "failed";
      blog("warn", "offer_message_failed", { user: d.user_id, error: errText(e) });
    }
    await serviceRpc("engage_message_done", { p_event: d.event, p_result: result }).catch(() => {});
  };
  await Promise.all(Array.from({ length: 6 }, async () => { for (let d = queue.shift(); d; d = queue.shift()) await one(d); }));
  return due.length;
}
