/**
 * POST /api/billing/payouts — staff check (Vault cron key in `x-p7-cron`), read-only: where the money is. Stripe balance
 * (available / pending), recent payouts with their status and arrival date, the payout schedule, whether payouts are enabled,
 * and any account requirements Stripe is waiting for. Bank details are reduced to the bank name and last 4 digits.
 */
import { billingDbConfigured, serviceRpc } from "@/lib/billing/server/db";
import { errText } from "@/lib/billing/server/log";
import { json } from "@/lib/billing/server/user";
import { livemode, stripe, stripeConfigured } from "@/lib/billing/server/stripe";

export const dynamic = "force-dynamic";

const money = (list: { amount: number; currency: string }[] | undefined) => (list ?? []).map((b) => `${(b.amount / 100).toFixed(2)} ${b.currency.toUpperCase()}`);
const day = (unix: number | null | undefined) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : null);

export async function POST(req: Request) {
  if (!billingDbConfigured() || !stripeConfigured()) return json({ error: "not_configured" }, 503);
  const key = req.headers.get("x-p7-cron") ?? "";
  if (!/^[0-9a-f]{64}$/.test(key)) return json({ error: "forbidden" }, 403);
  try {
    if (!(await serviceRpc<boolean>("cron_key_ok", { k: key }))) return json({ error: "forbidden" }, 403);
  } catch {
    return json({ error: "unavailable" }, 503);
  }
  const s = stripe();
  const out: Record<string, unknown> = { live: livemode() };
  try {
    const bal = await s.balance.retrieve();
    out.balance = { available: money(bal.available), pending: money(bal.pending) };
  } catch (e) {
    out.balance = { error: errText(e).slice(0, 160) };
  }
  try {
    const p = await s.payouts.list({ limit: 10 });
    out.payouts = p.data.map((x) => ({
      amount: `${(x.amount / 100).toFixed(2)} ${x.currency.toUpperCase()}`,
      status: x.status,
      created: day(x.created),
      arrival: day(x.arrival_date),
      method: x.method,
      failure: x.failure_message ?? x.failure_code ?? null,
    }));
  } catch (e) {
    out.payouts = { error: errText(e).slice(0, 160) };
  }
  try {
    const t = await s.balanceTransactions.list({ limit: 10 });
    out.transactions = t.data.map((x) => ({
      type: x.type,
      amount: (x.amount / 100).toFixed(2),
      fee: (x.fee / 100).toFixed(2),
      net: (x.net / 100).toFixed(2),
      currency: x.currency.toUpperCase(),
      status: x.status,
      created: day(x.created),
      available_on: day(x.available_on),
    }));
  } catch (e) {
    out.transactions = { error: errText(e).slice(0, 160) };
  }
  try {
    const a = await s.accounts.retrieveCurrent();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ext = (a.external_accounts?.data ?? []).map((b: any) => ({ type: b.object, bank: b.bank_name ?? b.brand ?? null, last4: b.last4, currency: b.currency, status: b.status ?? null, default: !!b.default_for_currency }));
    out.account = {
      country: a.country,
      default_currency: a.default_currency,
      charges_enabled: a.charges_enabled,
      payouts_enabled: a.payouts_enabled,
      details_submitted: a.details_submitted,
      payout_schedule: a.settings?.payouts?.schedule ?? null,
      currently_due: a.requirements?.currently_due ?? [],
      past_due: a.requirements?.past_due ?? [],
      disabled_reason: a.requirements?.disabled_reason ?? null,
      bank_accounts: ext,
    };
  } catch (e) {
    out.account = { error: errText(e).slice(0, 160) };
  }
  return json(out);
}
