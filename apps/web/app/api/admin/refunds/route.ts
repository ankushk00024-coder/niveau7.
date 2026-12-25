/**
 * POST /api/admin/refunds { id, payment_id, amount (cents), reason, note, stop_autopay } — sends money back through Stripe.
 * Super admins only: the database checks the permission and the amount as the caller and records who / why first, then
 * Stripe is asked with the request id as idempotency key. The learner's e-mail goes out from the billing outbox.
 */
import { after } from "next/server";
import { readJson } from "@/lib/ai/auth";
import { json, requirePerm, rpcAs } from "@/lib/admin/server";
import { billingDbConfigured } from "@/lib/billing/server/db";
import { sendRefund, type RefundRequest } from "@/lib/billing/server/service";
import { stripeConfigured } from "@/lib/billing/server/stripe";
import { dispatchBillingEmails } from "@/lib/email/dispatch";

export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KNOWN = ["forbidden", "payment_not_found", "refund_too_much", "refund_closed", "payment_disputed", "validation"];
type Body = { id?: string; payment_id?: string; amount?: number; reason?: string; note?: string; stop_autopay?: boolean };

export async function POST(req: Request) {
  const b = await readJson<Body>(req, 4000);
  if (!b || !UUID.test(b.id ?? "") || !UUID.test(b.payment_id ?? "") || !Number.isSafeInteger(b.amount) || b.amount! < 1) return json({ error: "validation" }, 400);
  if (!stripeConfigured() || !billingDbConfigured()) return json({ error: "billing_not_configured" }, 503);
  const g = await requirePerm(req, "subs.refund");
  if (g instanceof Response) return g;
  const start = await rpcAs<RefundRequest>(g.headers, "admin_refund_start", {
    p_id: b.id, p_payment: b.payment_id, p_amount: b.amount, p_reason: b.reason ?? "", p_note: b.note ?? "", p_stop: b.stop_autopay === true,
  });
  if (!start.ok) return json({ error: KNOWN.find((k) => start.error.includes(k)) ?? "admin_failed" }, 400);
  const r = await sendRefund(b.id!, start.data);
  after(() => dispatchBillingEmails().then(() => undefined));
  return r.ok ? json({ status: r.status, refund: r.refund, plan: r.plan }) : json({ error: r.error }, r.unsure ? 504 : 400);
}
