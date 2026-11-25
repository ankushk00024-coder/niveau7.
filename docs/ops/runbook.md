# On-call runbook

Alerts come from the `ops_alerts` rules (`apps/web/lib/ops/alerts.ts`): DLQ depth > 0, oldest job > 5 min
(critical > 15 min), 24 h failure rate > 5 %. The admin console (Overview banner, /admin/launch) and the public
/status page read the same rules.

## 1. Queue backlog (oldest job > 5 min)
1. /admin/queues → which queue? Check `in_flight` vs `depth`.
2. Workers alive? Vercel Cron hits `/api/jobs/run` every minute; check the last run in logs.
3. Provider slow? /admin/agent-runs filtered by status `timeout` → if one provider dominates, the Model Gateway
   fallback should already be routing; if not, flip the provider flag to the fallback.
4. Tell learners: /status updates automatically (degraded / outage). Post in the support inbox macro if > 30 min.

## 2. Provider outage (LLM / speech)
1. Gateway fallbacks: grader → secondary model; speech → typed-transcript mode (learners can always type).
2. If scoring is down > 15 min: pause `score_writing` / `score_speaking` consumers so jobs wait in the queue
   instead of failing into the DLQ; submissions stay `queued` and are scored on recovery.
3. Speaking: set `realtime_voice` off in /admin/flags (turn-based is the safe default).

## 3. Dead-letter queue replay
1. /admin/queues → open the DLQ → read `error` on each message.
2. Fix the cause first (bad prompt version, schema change, provider key).
3. Select messages → Retry. Replays are idempotent (attempt id is the key).
4. Messages that fail again after the fix: leave a note in the incident doc and contact affected learners.

## 4. Payments
- Stripe/RevenueCat webhooks failing: entitlements lag. RevenueCat/Stripe retry for 72 h; replay from the
  dashboard after the fix. Learners keep access during the grace period.

## 5. Data requests
- Export: learners self-serve (Me → Your data). Deletion: self-serve; the `account_delete` job hard-deletes
  rows, storage objects and provider data within 30 days. Log every manual request in the privacy register.

## Contacts
- Primary on-call, secondary on-call, privacy officer: fill in before launch.
