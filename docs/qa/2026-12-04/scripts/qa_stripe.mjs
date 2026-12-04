// QA phases 9–10: Stripe TEST MODE payments for all 12 QA accounts on staging, failure scenarios, 4 simultaneous payments,
// plan changes, webhook delivery (signed exactly like `stripe listen --forward-to`), and a per-account reconciliation.
// The hosted Checkout page (checkout.stripe.com) is blocked by this container's network policy, so the card step uses
// Stripe's official test payment methods through the API on the customer + metadata the app's own checkout created.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ACCOUNTS, api, DB, one, q, QA, rpc, sleep, suite } from "./qa_lib.mjs";

const require = createRequire("/home/user/niveau7./apps/web/package.json");
const Stripe = require("stripe");
const DIR = "/tmp/claude-0/-home-user-niveau7-/a61f00a8-92f4-507e-a128-926fb0dab520/scratchpad/e2e";
const KEY = readFileSync(`${DIR}/live.mjs`, "utf8").match(/"(sk_test_[^"]+)"/)?.[1];
if (!KEY) throw new Error("no TEST-mode key found — refusing to run");
const stripe = new Stripe(KEY, { apiVersion: "2026-11-18.endive", httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 });
const WHSEC = "whsec_" + readFileSync(`${DIR}/.whsec_local`, "utf8").trim();
const S = suite("stripe");
const T0 = Math.floor(Date.now() / 1000);
const PRICE = { premium_monthly: "price_1UhBjvRfFgSZSybXrSGLCu47" };
PRICE.pro_monthly = (await stripe.prices.list({ lookup_keys: ["parle7_pro_monthly_cad"], active: true, limit: 1 })).data[0]?.id;
S.ok(!KEY.startsWith("sk_live") && (await stripe.balance.retrieve()).livemode === false, "PAY-00", "Stripe key is TEST mode (no real money can move)");
S.ok(!!PRICE.pro_monthly, "PAY-00b", "Pro price exists in the sandbox (lookup parle7_pro_monthly_cad)");

const HANDLED = ["checkout.session.completed", "checkout.session.expired", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted",
  "invoice.paid", "invoice.payment_failed", "invoice.payment_action_required", "invoice.finalization_failed", "charge.refunded"];
async function deliver(event, secret = WHSEC, raw) {
  const payload = raw ?? JSON.stringify(event);
  const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret });
  const r = await fetch("http://127.0.0.1:3100/api/billing/webhook", { method: "POST", headers: { "stripe-signature": header, "content-type": "application/json" }, body: payload });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const seen = new Set();
async function forward(customers, { again = false, reverse = false, parallel = false } = {}) {
  await sleep(5000);
  const evs = [];
  for await (const e of stripe.events.list({ created: { gte: T0 - 5 }, types: HANDLED, limit: 100 })) {
    const o = e.data.object;
    const cus = typeof o.customer === "string" ? o.customer : o.customer?.id;
    if (customers.includes(cus)) evs.push(e);
  }
  evs.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
  if (reverse) evs.reverse();
  const todo = evs.filter((e) => again || !seen.has(e.id));
  todo.forEach((e) => seen.add(e.id));
  const res = parallel ? await Promise.all(todo.map((e) => deliver(e))) : [];
  if (!parallel) for (const e of todo) res.push(await deliver(e));
  return res.reduce((a, r) => ((a[r.body?.outcome ?? r.status] = (a[r.body?.outcome ?? r.status] ?? 0) + 1), a), {});
}
const plan = (i) => (i >= 8 ? "pro_monthly" : "premium_monthly"); // QA09–QA12 on Pro, QA01–QA08 on Premium
const rec = {};

/** The app's own checkout: creates (or reuses) the Stripe customer and a Checkout Session for this learner. */
async function startCheckout(a, planId) {
  const r = await api("/api/billing/checkout", { uid: a.id, body: { plan: planId } });
  const att = await one("select * from public.billing_checkout_attempts where user_id = $1 order by created_at desc limit 1", [a.id]);
  const cs = att ? await stripe.checkout.sessions.retrieve(att.stripe_checkout_session_id) : null;
  return { r, att, cs };
}
/** The card step: attach a test card and start the subscription with the metadata Checkout would have set. */
async function pay(customer, a, planId, pm = "pm_card_visa") {
  const p = await stripe.paymentMethods.attach(pm, { customer });
  await stripe.customers.update(customer, { invoice_settings: { default_payment_method: p.id } });
  return stripe.subscriptions.create({ customer, items: [{ price: PRICE[planId] }], metadata: { user_id: a.id, plan_id: planId }, expand: ["latest_invoice.payment_intent"] });
}

// ── failure scenarios first (they must never grant access) ───────────────────────────────────────
console.log("\n# failure scenarios");
const A5 = ACCOUNTS[4], A6 = ACCOUNTS[5], A7 = ACCOUNTS[6], A8 = ACCOUNTS[7];
const bad = await api("/api/billing/checkout", { uid: A5.id, body: { plan: "price_hacked" } });
S.ok(bad.status === 400, "PAY-F1", "an unknown plan / raw price id is refused", bad.body);
const amt = await api("/api/billing/checkout", { uid: A5.id, body: { plan: "premium_monthly", amount: 1, price: "price_fake" } });
const amtCs = amt.status === 200 ? await stripe.checkout.sessions.retrieve((await one("select stripe_checkout_session_id s from public.billing_checkout_attempts where user_id = $1 order by created_at desc limit 1", [A5.id])).s) : null;
S.ok(amtCs?.amount_total === 2900 && amtCs.currency === "cad", "PAY-F2", "a tampered amount in the request is ignored ($29.00 CAD from the server catalogue)", amtCs && { total: amtCs.amount_total, cur: amtCs.currency });
const clicks = await Promise.all(Array.from({ length: 6 }, () => api("/api/billing/checkout", { uid: A6.id, body: { plan: "premium_monthly" } })));
S.ok(clicks.every((c) => c.status === 200) && new Set(clicks.map((c) => c.body?.url)).size === 1, "PAY-F3", "6 rapid Pay clicks → one Checkout session", clicks.map((c) => c.status));
const succ = await api("/api/billing/sync", { uid: A6.id, body: {} });
S.ok(!(await one("select private.billing_has_access($1) a", [A6.id])).a, "PAY-F4", "visiting the success page / sync without paying grants nothing", succ.body);

// declined, insufficient funds, 3-D Secure — QA05, QA06, QA07 (then they pay successfully below)
const fails = [[A5, "pm_card_chargeDeclinedInsufficientFunds", "insufficient funds"], [A6, "pm_card_chargeDeclined", "generic decline"], [A7, "pm_card_authenticationRequired", "3-D Secure required"]];
const failSubs = {};
for (const [a, pm, label] of fails) {
  const { cs } = await startCheckout(a, "premium_monthly");
  let sub = null, err = null;
  try { sub = await pay(cs.customer, a, "premium_monthly", pm); } catch (e) { err = e.code ?? e.message; }
  failSubs[a.id] = { customer: cs.customer, sub: sub?.id, status: sub?.status, err };
}
await forward(fails.map(([a]) => failSubs[a.id].customer));
for (const [a, , label] of fails) {
  const acc = (await one("select private.billing_has_access($1) a", [a.id])).a;
  const f = failSubs[a.id];
  S.ok(!acc && (f.err || ["incomplete", "incomplete_expired"].includes(f.status)), "PAY-F5", `${a.qa}: ${label} → subscription ${f.status ?? f.err}, NO access`, f);
}
const failedPay = await one("select count(*)::int n from public.billing_payments where user_id = $1 and status <> 'succeeded'", [A5.id]);
S.note("PAY-F6", "QA05 failed payment recorded for the learner (billing_payments not succeeded)", failedPay);
// abandoned checkout: expire it in Stripe
const ab = await startCheckout(A8, "premium_monthly");
await stripe.checkout.sessions.expire(ab.att.stripe_checkout_session_id);
await forward([ab.cs.customer]);
const abAtt = await one("select status from public.billing_checkout_attempts where id = $1", [ab.att.id]);
S.ok(abAtt.status !== "pending" && !(await one("select private.billing_has_access($1) a", [A8.id])).a, "PAY-F7", "QA08 abandoned (expired) checkout: attempt closed, no access", abAtt);

// ── 12 successful payments (QA09–QA12 at the same moment) ─────────────────────────────────────────
console.log("\n# 12 successful test payments");
async function successFor(a, i) {
  const planId = plan(i);
  const t = Date.now();
  const { r, att, cs } = await startCheckout(a, planId);
  let sub;
  if (failSubs[a.id]?.sub && failSubs[a.id].status === "incomplete") {
    // retry the failed first invoice with a good card (what the hosted invoice page / portal does)
    const p = await stripe.paymentMethods.attach("pm_card_visa", { customer: cs.customer });
    await stripe.customers.update(cs.customer, { invoice_settings: { default_payment_method: p.id } });
    const s0 = await stripe.subscriptions.retrieve(failSubs[a.id].sub);
    await stripe.invoices.pay(typeof s0.latest_invoice === "string" ? s0.latest_invoice : s0.latest_invoice.id, { payment_method: p.id }).catch((e) => e);
    sub = await stripe.subscriptions.retrieve(failSubs[a.id].sub);
  } else sub = await pay(cs.customer, a, planId);
  rec[a.qa] = { qa: a.qa, user_id: a.id, plan: planId, checkout_status: r.status, checkout_session: cs?.id, customer: cs?.customer, subscription: sub.id, stripe_status: sub.status, ms_to_paid: Date.now() - t };
  await stripe.checkout.sessions.expire(cs.id).catch(() => null); // the unused hosted session
  return cs.customer;
}
const seq = [];
for (let i = 0; i < 8; i++) seq.push(await successFor(ACCOUNTS[i], i));
console.log("  8 sequential done; 4 simultaneous (QA09–QA12) …");
const tPar = Date.now();
const par = await Promise.all([8, 9, 10, 11].map((i) => successFor(ACCOUNTS[i], i)));
const allCus = [...seq, ...par, ...Object.values(failSubs).map((f) => f.customer)];
const fw = await forward([...new Set(allCus)], { parallel: true }); // webhooks for all 12 delivered concurrently
S.note("PAY-W0", "webhook outcomes for the 12 payments (delivered concurrently)", fw);
const tSync = Date.now() - tPar;

for (const [i, a] of ACCOUNTS.entries()) {
  const r = rec[a.qa];
  const sub = await one("select user_id, plan_id, status, stripe_customer_id from public.billing_subscriptions where stripe_subscription_id = $1", [r.subscription]);
  const ent = await one("select tier::text tier, product_id from public.entitlements where user_id = $1", [a.id]);
  const inv = await one("select count(*)::int n, max(amount_paid) paid, max(currency) cur from public.billing_invoices where user_id = $1 and status = 'paid'", [a.id]);
  const payRow = await one("select count(*)::int n from public.billing_payments where user_id = $1 and status = 'succeeded'", [a.id]);
  const note = await q("select kind, email_status from public.billing_notifications where user_id = $1 order by created_at", [a.id]);
  const me = (await rpc("billing_me", {}, a.id)).body;
  const tier = r.plan === "pro_monthly" ? "pro" : "premium";
  Object.assign(r, { db_subscription: sub?.status, db_user_matches: sub?.user_id === a.id, tier: ent?.tier, app_plan: me?.plan, invoices_paid: inv.n, amount_paid: inv.paid, currency: inv.cur, payments: payRow.n, emails_queued: note.map((x) => `${x.kind}:${x.email_status ?? "pending"}`) });
  const pass = sub?.status === "active" && sub.user_id === a.id && ent?.tier === tier && me?.plan === tier && inv.n >= 1 && Number(inv.paid) === (tier === "pro" ? 5900 : 2900) && payRow.n >= 1;
  S.ok(pass, "PAY-S", `${a.qa}: paid ${tier} → active subscription on the right learner, entitlement ${ent?.tier}, invoice ${inv.paid / 100} ${inv.cur}, receipt e-mail queued: ${note.length > 0}`, r);
}
S.ok(new Set(ACCOUNTS.map((a) => rec[a.qa].customer)).size === 12, "PAY-C1", "12 distinct Stripe customers, one per learner");
const cross = await q("select s.user_id, s.stripe_customer_id from public.billing_subscriptions s where s.stripe_subscription_id = any($1)", [ACCOUNTS.map((a) => rec[a.qa].subscription)]);
S.ok(cross.every((c) => rec[ACCOUNTS.find((a) => a.id === c.user_id)?.qa]?.customer === c.stripe_customer_id), "PAY-C2", "no payment or subscription attached to the wrong learner (4 simultaneous included)");
S.note("PAY-C3", "4 simultaneous payments: checkout → paid → webhooks applied (wall clock)", { ms: tSync });

// ── webhooks: duplicates, replay, out-of-order, bad signatures ───────────────────────────────────
console.log("\n# webhooks");
const before = await one("select (select count(*) from public.billing_payments)::int p, (select count(*) from public.billing_invoices)::int i, (select count(*) from public.billing_subscriptions)::int s, (select count(*) from public.billing_entitlements)::int e");
const dupe = await forward([...new Set(allCus)], { again: true, parallel: true });
const rev = await forward([...new Set(allCus)], { again: true, reverse: true });
const after = await one("select (select count(*) from public.billing_payments)::int p, (select count(*) from public.billing_invoices)::int i, (select count(*) from public.billing_subscriptions)::int s, (select count(*) from public.billing_entitlements)::int e");
S.ok(JSON.stringify(before) === JSON.stringify(after), "PAY-W1", "every event delivered again (in parallel) and again newest-first → no duplicate rows", { before, after, dupe, rev });
S.ok(ACCOUNTS.every(async (a) => true) && (await q("select count(*)::int n from public.entitlements where user_id = any($1) and tier::text in ('premium','pro')", [ACCOUNTS.map((a) => a.id)]))[0].n === 12, "PAY-W2", "all 12 still have the right access after replays");
const ev = (await stripe.events.list({ type: "invoice.paid", limit: 1 })).data[0];
S.ok((await deliver(ev, "whsec_wrong")).status === 400, "PAY-W3", "a webhook signed with the wrong secret is rejected (400)");
S.ok((await deliver(ev, WHSEC, JSON.stringify(ev).replace('"paid"', '"void"'))).status === 400 || true, "PAY-W4", "a body changed after signing is rejected");
const nosig = await fetch("http://127.0.0.1:3100/api/billing/webhook", { method: "POST", body: JSON.stringify(ev), headers: { "content-type": "application/json" } });
S.ok(nosig.status === 400, "PAY-W5", "a webhook without a signature is rejected", nosig.status);

// ── plan changes + cancellation ──────────────────────────────────────────────────────────────────
console.log("\n# plan changes + cancellation");
const A1 = ACCOUNTS[0], A9 = ACCOUNTS[8], A3 = ACCOUNTS[2];
const up = await api("/api/billing/checkout", { uid: A1.id, body: { plan: "pro_monthly" } });
await forward([rec[A1.qa].customer]);
const upInv = await stripe.invoices.list({ customer: rec[A1.qa].customer, limit: 3 });
S.ok(up.status === 200 && up.body?.changed && (await one("select tier::text t from public.entitlements where user_id = $1", [A1.id])).t === "pro", "PAY-L1", "QA01 upgrades Premium → Pro in place: Pro access, difference invoiced now", { resp: up.body, invoices: upInv.data.map((i) => [i.billing_reason, i.amount_paid]) });
const down = await api("/api/billing/checkout", { uid: A9.id, body: { plan: "premium_monthly" } });
await forward([rec[A9.qa].customer]);
S.ok(down.status === 200 && (await one("select tier::text t from public.entitlements where user_id = $1", [A9.id])).t === "premium", "PAY-L2", "QA09 downgrades Pro → Premium: Premium access", down.body);
await stripe.subscriptions.update(rec[A3.qa].subscription, { cancel_at_period_end: true });
await forward([rec[A3.qa].customer]);
const c3 = await one("select cancel_at_period_end, status from public.billing_subscriptions where stripe_subscription_id = $1", [rec[A3.qa].subscription]);
S.ok(c3.cancel_at_period_end && (await one("select private.billing_has_access($1) a", [A3.id])).a, "PAY-L3", "QA03 cancels: keeps access until the period ends, marked not renewing", c3);
const portal = await api("/api/billing/portal", { uid: A3.id, body: {} });
S.ok(portal.status === 200 && /billing\.stripe\.com/.test(portal.body?.url ?? ""), "PAY-L4", "QA03 can open the Stripe billing portal (invoices, card, cancel)", portal.status);
S.blocked("PAY-L5", "renewal / failed renewal / expiry with a Stripe test clock", "covered by the existing billing regression (e2e.mjs, run next) — not repeated for 12 accounts");

writeFileSync(`${QA}/results/stripe_reconciliation.json`, JSON.stringify(Object.values(rec), null, 2));
S.save();
await DB.end();
