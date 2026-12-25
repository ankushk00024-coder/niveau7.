# Parlé 7 · Transactional e-mail (Brevo)

Sender: **Parlé 7 <hello@parle7.com>** (override with `EMAIL_FROM` / `EMAIL_FROM_NAME`). Replies go to the same address.
Every e-mail is in the learner's app language (EN/FR), branded (logo from `/email/logo.png`), with a plain-text part.

## Triggers

| Event (Stripe → `billing_notifications.kind`) | E-mail |
|---|---|
| Invoice paid (`invoice_paid`, total > 0) · one-time checkout paid (`payment_succeeded`) | **Payment received** — amount, invoice number, next renewal, link to the Stripe receipt |
| Subscription becomes active for the first time (`subscription_active`, previous empty/incomplete/trialing) | **Welcome to Premium** |
| Card declined (`payment_failed`) | **Your card was declined** — update payment method (Premium stays on during the 7-day grace) |
| Bank verification / 3-D Secure (`payment_action_required`) | **Please confirm your payment** — link to Stripe's hosted invoice page |
| Cancellation scheduled (`subscription_cancel_scheduled`) | **Cancellation confirmed** — access-until date, how to resume |
| Subscription ended (`subscription_canceled`) | **Premium has ended** — progress kept, free features listed |
| Refund (`refund`) | **Refund sent** — amount, reference, 5–10 business days, what to send us if it doesn't arrive, whether the plan ended |
| Sign-in (sign-in page or Google/magic-link callback) | **New sign-in to Parlé 7** — time, device (browser + OS), approximate location from Vercel geo headers |

Not e-mailed: past_due/unpaid status changes (the declined-card e-mail covers them), recovered payments (they get a receipt),
disputes, $0 invoices. Stripe test-mode events say "[Test] … no real money moved".

## How it works

- Billing: the Stripe webhook's SQL steps already write one deduplicated row per business event to `billing_notifications`
  (`unique(kind, ref)`). After each webhook response (`after()`), `dispatchBillingEmails` claims rows
  (`email_outbox_claim`, `FOR UPDATE SKIP LOCKED`, max 5 attempts, rows newer than 7 days), renders, sends via Brevo and
  marks them (`email_outbox_done`). The daily repair job (`/api/billing/reconcile`) runs the dispatcher too, so a Brevo
  outage only delays an e-mail. Rows from before e-mail existed were marked skipped.
- Sign-in: the app calls `POST /api/email/sign-in` with the learner's JWT once per fresh sign-in. `email_sign_in_claim`
  (learner's own JWT) allows one per 10 minutes, none for suspended accounts, and returns the account's own e-mail — the
  request can't choose a recipient. Logged in `email_log` (device only, no location stored).
- Only the server's secret key can claim or complete rows; logs redact e-mails and keys.

## Environment

| Variable | Where | Notes |
|---|---|---|
| `BREVO_API_KEY` | Vercel, sensitive, server only | Transactional API key |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | optional | default hello@parle7.com / Parlé 7 |
| `EMAIL_SANDBOX=1` | optional | Brevo validates but delivers nothing (`X-Sib-Sandbox: drop`) |
| `APP_URL` | optional | link base, default https://www.parle7.com |

`GET /api/email/status` reports (booleans only) whether the key works, the sender is active / the domain authenticated,
and whether a sandbox send is accepted. **Before real sending:** authenticate `parle7.com` in Brevo (DKIM + DMARC DNS
records) or verify hello@parle7.com as a sender — otherwise Brevo rejects or spam-folders the messages.

## Monthly allowance
The package is 5,000 e-mails a month. The last 1,000 are kept for sign-in codes and payment e-mails. Reminders share the rest equally over
the days until renewal (`lib/email/budget.ts`) and stop for the day once that number of e-mails of any kind has gone out. Check it with
`GET /api/email/status` (Vault cron key) → `budget`. `POST` on the same address authenticates the sender's domain in Brevo.

## Who gets a reminder e-mail (at most one a day per person)
1. A streak that can still be saved: every day, first in line. A streak that already ended: notification only.
2. Practised today or yesterday, notifications off: "turn on notifications + home screen", every 2 days.
3. Away 2 days or more: come-back e-mail on days 2, 4, 7, 9, 12, 14 and 30, with the same phone steps; a full day moves it by up to 2 days.

Every reminder has a signed "Stop these e-mails" link (`/api/email/stop`) and the one-click unsubscribe headers Gmail and Yahoo ask for.
Codes and payment e-mails never have it and always go.
