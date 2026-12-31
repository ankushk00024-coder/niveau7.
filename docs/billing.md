# Billing — Stripe Payments, Billing, Invoicing, Tax

Parlé 7 sells **Premium** ($29 CAD a month, $59 for 3 months, $99 for a year) and **Pro** ($59 a month, $177 for 3 months, $708 for a year).
All prices live in `lib/billing/catalog.ts` (`MONTHLY_PRICE`, `TERM_PRICE`, `SOLD_TERMS`); a changed amount gets a new Stripe price by itself and
people already subscribed keep theirs. 6 months is no longer sold.
Free learners keep **writing practice, listening practice and the score tools** forever, plus **one free try (60 min)
of every Premium feature**. Everything else is Premium.

## Flow

```
learner ── POST /api/billing/checkout {plan} ──► server (auth via Supabase JWT)
                                                 │ billing_checkout_begin  (one live attempt per learner, claim)
                                                 │ trusted catalogue → Stripe Price (amount/currency/interval verified)
                                                 │ Stripe Customer (idempotent per learner)
                                                 │ Checkout Session (idempotency key = attempt + claim no.)
learner ◄────────────── { url } ─────────────────┘
learner pays on checkout.stripe.com (card, Apple Pay, Link) — auto-renewing subscription
Stripe ── POST /api/billing/webhook (signed) ──► verify signature on the raw body
                                                 │ billing_event_claim  (unique stripe_event_id: once only)
                                                 │ re-read the object from Stripe (never trust the event body)
                                                 │ billing_apply_*      (one transaction, row/advisory locks)
                                                 │   → billing_subscriptions / invoices / payments / refunds / disputes
                                                 │   → billing_entitlements (grant) → entitlements (summary row)
                                                 │ billing_event_finish (processed | failed | ignored)
learner returns to /app/billing?checkout=success → POST /api/billing/sync (server re-reads Stripe) → polls billing_me()
```

The success page **never grants access**. Access comes only from Stripe's own state, applied by the server.

## Access policy (one place: `private.billing_sync_subscription_grant`)

| Stripe subscription status | Premium until |
|---|---|
| `active`, `trialing` | current period end + 24 h buffer (renewal in flight) |
| `past_due` (renewal failed, Stripe Smart Retries running) | current period end + **7 days grace** |
| `canceled` | when it ended (scheduled cancellations end at period end) |
| `incomplete`, `incomplete_expired`, `unpaid`, `paused` | no access |
| full refund of the latest payment / lost dispute | revoked until a newer invoice is paid (an older payment refunded in full changes nothing) |
| partial refund, open dispute | unchanged |

Grace days, buffer and free-try minutes live in `private.billing_config`.

## Reliability

- **Idempotency:** Stripe calls use keys tied to the learner (customer) and to the checkout attempt + claim number.
  Webhook events are claimed once (`stripe_events.stripe_event_id` UNIQUE): duplicates → `duplicate`, a concurrent
  delivery → `busy` (409, Stripe retries), a failed one can be retried.
- **Ordering:** handlers re-fetch from Stripe; subscriptions keep `synced_at` so an older snapshot never overwrites a
  newer one; paid/void invoices are terminal; successful payments never regress.
- **Concurrency:** unique Stripe ids everywhere; advisory locks per learner and per subscription (no global lock).
- **Recovery:** `GET /api/billing/reconcile` (Vercel Cron, daily 07:17 UTC, `Authorization: Bearer $CRON_SECRET`)
  retries failed/stuck events, replays the last 72 h of events and re-syncs every live subscription. It never charges.
- **Outbox:** `billing_notifications` gets one deduplicated row per business event (invoice paid, payment failed,
  action required, cancel scheduled, refund, dispute…) for the future email service. Nothing sends email yet.

## Security

- Server functions (`billing_*` with `p_secret`) execute only as the Supabase **service role** (the server's
  `SUPABASE_SECRET_KEY`); learners can call only `billing_me`, `feature_trial_take`, `feature_access` as themselves.
- RLS: learners read their own billing rows; no client can write any billing table or the `entitlements` summary.
- Webhook: signature verified with SubtleCrypto (5-min tolerance) before parsing; live-mode events on a test key are ignored.
- The browser sends only a plan id; amounts and Stripe Price ids come from `lib/billing/catalog.ts` and Stripe.
- Premium AI routes (`/api/ai/speaking|examiner`, `/api/speech/pronunciation`) check `feature_access` → 402 otherwise.
- Logs are JSON with correlation ids only; keys, webhook secrets and emails are redacted (`lib/billing/server/log.ts`).

## Environment (Vercel → Settings → Environment Variables)

| Name | Type | Where it comes from |
|---|---|---|
| `STRIPE_SECRET_KEY` | Sensitive | Stripe → Developers → API keys (test: `sk_test_…`; live only after go-live approval) |
| `STRIPE_WEBHOOK_SECRET` | Sensitive | Stripe → Webhooks → endpoint `/api/billing/webhook` → Signing secret |
| `SUPABASE_SECRET_KEY` | Sensitive | Supabase → Settings → API Keys → Secret key (`sb_secret_…`) |
| `CRON_SECRET` | Sensitive | any random string ≥ 32 characters |
| `STRIPE_PRICE_PREMIUM_MONTHLY` | Plain | price id printed by `scripts/stripe-setup.mjs` |
| `STRIPE_PORTAL_CONFIGURATION` | Plain | portal configuration id printed by the setup script |
| `STRIPE_TAX_ENABLED` | Plain | `false` until tax registrations are added (see Tax) |

## Stripe setup (test now, live later)

```
STRIPE_SECRET_KEY=sk_… node apps/web/scripts/stripe-setup.mjs --webhook-url https://<host>/api/billing/webhook --secret-out <file>
```

Creates (or re-uses) the product, the $29 CAD monthly price (tax-exclusive), the customer-portal configuration
(card update, invoices, address, cancel at period end, no plan switching) and the webhook endpoint with the 20 events
below, pinned to API version `2026-11-18.endive`.

Events: `checkout.session.completed|async_payment_succeeded|async_payment_failed|expired`,
`customer.subscription.created|updated|deleted|paused|resumed`,
`invoice.paid|payment_failed|payment_action_required|finalization_failed|voided|marked_uncollectible`,
`charge.refunded`, `refund.updated`, `refund.failed` (the daily repair job adds missing events to the live endpoint by itself), `charge.dispute.created|updated|closed`.
`payment_intent.*` are intentionally not subscribed: invoice and checkout events already cover every payment, so no
payment is processed twice.

Dashboard settings to confirm before going live: payment methods (Cards and Apple Pay on — already on in the sandbox),
Smart Retries + "if all retries fail → cancel subscription" (Billing → Revenue recovery), customer emails for receipts
and failed payments if wanted before our own emails exist, public business details (name, support email, terms and
privacy URLs).

## Tax (Stripe Tax)

**Decision (29 Nov): Parlé 7 does not collect sales tax for now; prices are final ($29). ** Code is ready (`automatic_tax` on Checkout, billing address collected, tax-exclusive price, tax stored per invoice).
**Collection is OFF** (`STRIPE_TAX_ENABLED=false`) because no GST/HST/QST registration has been confirmed. To turn on:
add the head-office address and each real registration in Stripe → Tax, then set `STRIPE_TAX_ENABLED=true`.
Never enter a registration number that hasn't been issued.

## Tests

- `supabase/tests/billing_test.sql` — 80 checks (lifecycle, grace, cancellation, refunds, disputes, idempotency,
  ordering, identity safety, RLS, trials, server-only gate). Run on a scratch DB with all migrations.
- `supabase/tests/billing_concurrency.sh` — 16 checks with real parallel sessions (12 simultaneous purchases,
  15 clicks, same event ×10, same invoice ×10, renewal vs cancellation race).
- `apps/web/lib/billing/billing.test.ts` — mappers, catalogue, free/premium map, signature verification, log redaction.
- Sandbox end-to-end (real Stripe test mode + real SQL): checkout, 10 concurrent checkouts, subscription, renewal
  (test clock), declined renewal → past_due → recovery, 3-D Secure, dispute lost, cancellation, duplicates,
  newest-first replay, forged/tampered signatures, portal, sync, reconcile, AI premium guard.

## Going live (real money)

**What happened on 4 Dec 2026:** production was still using the Stripe *sandbox* key. Checkout showed "Parle 7 sandbox
(WON'T BE CHARGED)", no money moved, and the webhook still granted Premium. Since then the production site refuses to open
checkout or the portal with a sandbox key (`paymentsOpen()` in `lib/billing/server/stripe.ts`; learners see "Payments are
being switched on"). Preview builds may still use the sandbox; `STRIPE_ALLOW_TEST_MODE=true` is the explicit override.

Live and sandbox settings sit side by side; the key decides the mode (`sk_live_`/`rk_live_` = live):

| Setting | Sandbox | Live |
|---|---|---|
| Secret key | `STRIPE_SECRET_KEY` (sk_test_…) | `STRIPE_SECRET_KEY` (sk_live_… / rk_live_…) |
| Webhook signing secret | `STRIPE_WEBHOOK_SECRET` or `_TEST` | `STRIPE_WEBHOOK_SECRET_LIVE` |
| Price ids (optional) | `STRIPE_PRICE_*_MONTHLY` | `STRIPE_PRICE_*_MONTHLY_LIVE`, else found by lookup key, else created on first checkout |
| Portal configuration (optional) | `STRIPE_PORTAL_CONFIGURATION` | `STRIPE_PORTAL_CONFIGURATION_LIVE`, else the `app=parle7` one, else created once |

The webhook tries every configured secret, so sandbox and live endpoints can both point at `/api/billing/webhook`; events
from the mode not in use are acknowledged and ignored. Customers, subscriptions and payments are stored per mode (`livemode`).

Steps:
1. Stripe → **Action required → View task**: business details, identity, bank account for payouts. Live charges need this.
2. Live mode → Developers → Webhooks → endpoint `https://www.parle7.com/api/billing/webhook`, API version `2026-11-18.endive`,
   events as in `scripts/stripe-setup.mjs` (`EVENTS`) — or run `STRIPE_SECRET_KEY=<live> node scripts/stripe-setup.mjs
   --webhook-url https://www.parle7.com/api/billing/webhook --secret-out <file>`, which also creates the live price and portal.
   Put the signing secret in Vercel as `STRIPE_WEBHOOK_SECRET_LIVE` (Production, Sensitive).
3. Vercel → `STRIPE_SECRET_KEY` (Production) = the live secret key. Redeploy.
4. Buy Premium once with a real card on www.parle7.com, check the payment in Stripe (live) and Premium in the app, then refund
   it from Stripe if you like.

## Refunds from the admin panel (/admin/refunds)

Super admins only (`subs.refund`). `POST /api/admin/refunds` → `admin_refund_start` (as the staff member: permission, amount ≤ what is left, no
dispute; reserves the amount, writes `billing_refund_requests` + the audit log) → `sendRefund` (`stripe.refunds.create`, idempotency key = request id)
→ `billing_apply_refund`, the same step the webhook uses. Whole latest payment = subscription cancelled now; otherwise auto-pay is turned off only if
ticked. A clear refusal frees the amount; no clear answer keeps the request and the same id can be sent again. A refund that fails later
(`refund.failed`) counts as revenue again and notifies staff. Revenue everywhere = paid − refunded, partly refunded payments included.
The live Stripe key needs write access to Refunds; the money comes out of the Stripe balance.
Tests: `supabase/tests/refunds_test.sql` (39), `lib/billing/server/refund.test.ts`, `lib/admin/refund.test.ts`.
