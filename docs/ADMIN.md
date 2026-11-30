# Parlé 7 · Admin Control Center

Staff console at `/admin`, connected to the live Supabase database and the existing Stripe billing. Everything below is
implemented and tested; limitations are listed at the end.

## Roles

| Role | Can do |
|---|---|
| **Super admin** | Everything: users, learning activity, payments, analytics + CSV export, grant/revoke complimentary Premium (incl. lifetime), suspend/restore/deactivate, **permanent deletion**, manage staff roles, full audit log, settings |
| **Admin** | Users, activity, payments, analytics + export, grant (no lifetime) / revoke complimentary Premium, suspend/restore/deactivate. Sees only their own audit rows. No deletion, no role management |
| **Support** | View users, profiles, learning activity and subscription status. No payments, analytics, Premium or account actions |
| Content editor / examiner | Unchanged: content & AI tools only |

Permissions live in one SQL function (`private.role_perms`). Every admin read and write is a `SECURITY DEFINER`
function that calls `private.admin_require(<perm>)` with the caller's own JWT, so hiding a button is never the only guard.
Staff can't act on their own account or on someone with an equal or higher role; the last super admin can't be removed.

### First super admin (server-side only)

Sign in to Parlé 7 once with the owner's e-mail, then run in the Supabase SQL editor (or via the MCP/CLI as `postgres`):

```sql
select private.provision_super_admin('owner@example.com');
```

The function isn't callable from the browser (the `private` schema has no grants). It writes an `admin.provision` audit row.
After that, super admins manage roles from **Administrators**.

## What's tracked (and what isn't)

- **Learning time**: `useActiveTime` ticks every 15 s only while the tab is visible and the learner interacted in the last
  2 minutes (or audio/speech is playing). Each tick calls `activity_beat(module, 15)`; the server clamps seconds to wall-clock
  time since the last beat, drops beats closer than 8 s, and merges beats into `learning_sessions` (same module, gap < 3 min).
  Days are bucketed in the learner's time zone. More than 14 h in a day raises an "unusual activity" notification.
- **Practice results**: `practice_record` stores kind (practice / exam / diagnostic), module, skill, NCLC score, correct/total and
  duration for finished writing, speaking, listening/reading sets, practice exams, level tests, opinion drills, repeat-mistake
  reviews, pronunciation, story tasks and duels. **Never the learner's answers or the questions.**
- **Levels**: `learner_levels_sync` mirrors the learner model to `level_estimates` + `level_history` (starting level = first point).
- **Login frequency**: `app_open` (at most one row per 30 min; `sign_in` vs `open`).
- Nothing else: no keystrokes, screens, recordings or messages.

## Premium

- **Grant** (Premium access page or a profile): exact e-mail of an existing account → shows the match → duration
  (7/15 days, 1/3/6/12 months, lifetime for super admins) → optional start date → reason. Stored as a
  `billing_entitlements` row with `entitlement_type = 'manual'`, `granted_by`, `grant_reason`. No Stripe object, payment or
  invoice is created. Unknown e-mails are refused; accounts are never created.
- **Revoke**: only `manual` grants (`not_complimentary` otherwise). A paid Stripe subscription is never touched.
- Access = any active grant (paid or complimentary) or a B2B/guarantee summary (`private.billing_has_access`). The summary row
  now says `source = 'manual'` for complimentary access and is downgraded when the grant ends or is revoked.
- Stripe stays the source of truth for paid subscriptions (webhooks unchanged). Profiles link to the Stripe customer and
  subscription (test or live dashboard) for staff with finance access.

## Suspension, deactivation, deletion

- **Suspend** (24 h, 3/7/15/30 days, custom, indefinite) or **deactivate** (until restored): row in `account_suspensions`
  with reason (shown to the learner), internal notes, start/end, who and when. On start the learner's Supabase sessions and
  refresh tokens are deleted, then `/api/admin/account` (`sync_ban`) sets a Supabase Auth ban that matches the block
  (hours until the end, or indefinite), so new sign-ins fail too.
- **Enforcement on the backend**: `account_blocked()` stops heartbeats, practice records, level sync, AI quota (writing,
  speaking, examiner, pronunciation), translations, free tries, squad joins, profile and goal updates (restrictive RLS +
  triggers). The app shows a "Your account is paused" screen with the reason and end date. Temporary blocks end by themselves
  (time window in SQL + ban duration in Auth).
- **Restore** lifts the block with a reason and clears the ban.
- **Delete permanently** (super admin): reason → typed e-mail + acknowledgement → `admin_delete_prepare` (refused while a
  paid subscription is active/trialing/past-due) writes the audit row (e-mail kept only as a SHA-256 hash) and redacts the
  e-mail in earlier audit rows → the server bans the identity, deletes stored files under `<user id>/` in the `audio`,
  `certificates` and `exports` buckets, then deletes the auth user. Profile and learner data cascade; payment, invoice, refund,
  dispute and subscription rows are kept with `user_id = null` (tax records).

## Audit log

`admin_audit_logs` is append-only: no grants for clients, and a trigger rejects every UPDATE/DELETE/TRUNCATE except the
e-mail redaction step of a deletion. Each row: admin id/e-mail/role, action, target id/e-mail, before/after JSON, reason,
reference, IP + user agent from the request. Sensitive actions are rate limited per admin per minute.

## Notifications

`admin_notifications` is filled by triggers: registrations, new subscriptions, cancellations, failed payments, suspensions,
complimentary grants, unusual activity. Each admin picks the kinds they receive (Settings) and has their own read state.
"Expiring in 7 days" is computed live from subscriptions and grants.

## Environment

| Variable | Where | Used for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel (all) | Browser client; admin reads/writes run as the signed-in staff member |
| `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) | Vercel, server only | `/api/admin/account`: Auth ban sync, file deletion, auth user deletion (already set for billing) |

No new secrets are needed. The secret key is only used after the caller's permission was checked in the database.

## Tests

- `supabase/tests/admin_test.sql`: 63 checks (anon/learner/support/admin/super admin permissions, data isolation, heartbeat
  clamps, practice dedupe, Premium grant/revoke incl. paid-grant protection, suspension enforcement + auto-expiry, restore,
  deletion guards + redaction, role rules, append-only audit, notifications). Runs in one transaction and rolls back.
- Unit: `lib/admin/admin.test.ts`, `lib/admin/modules.test.ts` (ranges, formatting, daily reports, streaks, engagement rules,
  CSV quoting), plus the existing suites.
- Browser (live database): every admin page, profile tabs, global search, grant/revoke/suspend/restore, deletion
  confirmations, audit entries, mobile widths; axe audit clean on all admin pages.

## Known limitations

- Learning data starts on 1 Dec 2026 (when tracking shipped); earlier practice lived only in each browser.
- Parlé 7 has no fixed lesson catalogue, so "lessons completed / total" is shown as practice completed per module and level
  progress per skill.
- "Most used features" counts modules (pages), not individual buttons.
- A suspended learner's current access token can stay valid for up to its 1-hour lifetime for direct API calls to tables that
  have no block check; every app screen, AI/translation route and write path checks the block immediately.
- Login frequency counts app opens recorded by Parlé 7 (Supabase's own auth audit log is not enabled on this project).
