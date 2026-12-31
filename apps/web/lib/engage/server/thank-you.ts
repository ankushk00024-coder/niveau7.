/**
 * Gives regular free learners their thank-you price and tells them, once (server only, every 15 minutes with the reminders). The database
 * decides who and when (`loyalty_offers_claim`: switched on by staff, 10:00–19:59 local, at most two messages a day) and writes the in-app
 * message; this sends the e-mail and the phone notification. No postal address set = no e-mail address comes back.
 */
import { serviceRpc } from "@/lib/billing/server/db";
import { bulkAllowed, emailConfigured } from "@/lib/email/brevo";
import { render } from "@/lib/email/templates";
import { engagePush } from "@/lib/engage/messages";
import { deliver, six, type To } from "./campaigns";

type Due = To & { timezone: string; price: number; full: number; months: number; expires_at: string; address: string | null };

export async function sendThankYouOffers(): Promise<number> {
  const mail = emailConfigured() && (await bulkAllowed(undefined, { paced: false }));
  const due = (await serviceRpc<Due[]>("loyalty_offers_claim", { p_limit: 40, p_mail: mail })) ?? [];
  await six(due, (d) =>
    deliver(
      d,
      d.address ? (v) => render("thank_you_offer", { ...v, timezone: d.timezone, date: d.expires_at, address: d.address!, offer: { price: d.price, full: d.full, months: d.months } }) : null,
      (l) => engagePush("msg_offer", l, { name: d.name, price: d.price, months: d.months, full: d.full }),
    ),
  );
  return due.length;
}
