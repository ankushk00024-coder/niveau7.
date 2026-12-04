/**
 * Sends the billing e-mails waiting in `billing_notifications` (filled by the Stripe webhook's SQL steps, one row per
 * business event, deduplicated). Claim → render → Brevo → mark done. Runs right after each webhook and in the daily
 * repair job, so a Brevo outage only delays an e-mail. Never throws.
 */
if (typeof window !== "undefined") throw new Error("email is server-only");

import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { blog, errText, redact } from "@/lib/billing/server/log";
import { appUrl, emailConfigured, sendEmail } from "./brevo";
import { fromOutbox, render, type OutboxRow } from "./templates";
import { pushToUser } from "@/lib/push/server/send";

export interface DispatchReport {
  sent: number;
  skipped: number;
  failed: number;
}

export async function dispatchBillingEmails(limit = 10): Promise<DispatchReport> {
  const rep: DispatchReport = { sent: 0, skipped: 0, failed: 0 };
  if (!emailConfigured() || !billingDbConfigured()) return rep;
  let rows: OutboxRow[] = [];
  try {
    rows = (await serviceRpc<OutboxRow[]>("email_outbox_claim", { p_limit: limit })) ?? [];
  } catch (e) {
    blog("error", "email_claim_failed", { error: errText(e) });
    return rep;
  }
  for (const r of rows) {
    const done = (status: "sent" | "skipped" | "failed", messageId: string | null, error: string | null) =>
      serviceRpc("email_outbox_done", { p_id: r.id, p_status: status, p_message_id: messageId, p_error: error }).catch((e) =>
        blog("error", "email_done_failed", { id: r.id, error: errText(e) }),
      );
    try {
      const m = r.email ? fromOutbox(r, appUrl()) : null;
      if (!m) {
        rep.skipped++;
        await done("skipped", null, r.email ? null : "no_recipient");
        continue;
      }
      const res = await sendEmail({ email: r.email!, name: r.name }, render(m.kind, m.vars), m.kind);
      if (res.ok) {
        rep.sent++;
        await done("sent", res.messageId ?? null, null);
        blog("info", "email_sent", { kind: m.kind, id: r.id });
        // the welcome moment also reaches the learner's phone / browser if they turned notifications on
        if (m.kind === "subscription_started" && r.user_id) {
          const fr = m.vars.locale === "fr";
          const plan = m.vars.plan === "pro" ? "Parlé 7 Pro" : "Parlé 7 Premium";
          const p = await pushToUser(r.user_id, {
            title: fr ? `Félicitations ! ${plan} est activé` : `Congratulations! ${plan} is active`,
            body: fr ? "Votre paiement a bien été reçu. Toutes les fonctions sont ouvertes : bon apprentissage !" : "Your payment was successful. Every feature is open: enjoy learning French!",
            url: "/app",
            tag: "payment",
          });
          if (p.devices) blog("info", "payment_push", { id: r.id, sent: p.sent, failed: p.failed });
        }
      } else {
        rep.failed++;
        await done(res.permanent ? "skipped" : "failed", null, redact(res.error ?? "send_failed"));
        blog("warn", "email_send_failed", { kind: m.kind, id: r.id, error: res.error ?? null });
      }
    } catch (e) {
      rep.failed++;
      await done("failed", null, errText(e));
    }
  }
  return rep;
}
