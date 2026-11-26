# Supabase backend

Project ref `hzlwwryahcwkvwvbqbba` · region **us-east-1** (preview; move to `ca-central-1` before commercial launch) · Postgres 17.
Live status for staff: **/admin/backend**.

## What's in the database
| Migration | Contents |
|---|---|
| `0001_foundations_identity` | enums, `profiles` (column-level grants), `entitlements`, role helpers, sign-up trigger, goals, devices, notification prefs, leads, events, support inbox, account deletion |
| `0002_content` | micro-skills, rubrics, task blueprints, stimuli, items (pgvector embedding), draws, settings, feature flags |
| `0003_attempts_scoring` | attempts, scores (`raw_nclc` kept for refits), feedback, error events/genome, gold set + marks, model versions, calibrator shadow log, agent runs |
| `0004_learner_model` | BKT skill states, level estimates/history, plans, missions, practice days, mocks, MCQ sets, item responses, guarantee claims |
| `0005_speaking_community_story` | speaking sessions/turns/latency, squads + chat + blocks + reports, notifications, bandit state, story, shadowing, glossary reviews |
| `0006_trust_b2b_arena` | certificates (verification guard trigger), result pairs, accuracy reports, human reviews, Results Wall view, orgs/members/invites/invoices with consent-scoped `org_clients()`, duels, theme reports |
| `0007_storage_queues_ops` | 5 storage buckets + folder-owner policies, 14 pgmq queues (7 + DLQs), nightly purge cron, default flags/settings, `infra_report()` |
| `0008_harden_function_grants` | EXECUTE revoked from PUBLIC/anon on every SECURITY DEFINER function except the two intended public RPCs |
| `0009_policy_tuning` | one permissive policy per role and action (performance advisor clean) |
| `0010_onboarding_v2` | WORK_PERMIT goal, `placement` estimate source, INR prices |
| `0011_ai_quota` | `ai_usage` + `ai_quota_take()` — per-learner daily AI quota used by `/api/ai/*` |
| `0012_pronunciation_quota` | `pronunciation` quota kind (15/day) for `/api/speech/pronunciation` |

63 tables, all with RLS. `supabase/seed.sql` (generated: `pnpm -F web seed:gen`) loads the original practice content — 60 micro-skills,
4 rubrics, 10 blueprints, 28 stimuli, 107 items, 8 story episodes. Sample draw cut-offs are **not** seeded (real draws come from /admin/draws).

**Tests:** `supabase/tests/rls_test.sql` — 45 checks (cross-user isolation, role escalation, paid-plan self-grant, certificate
verification, squad privacy, storage folders, B2B consent scopes, invites, deletion). Runs in a transaction and rolls back.

**Advisors:** security — only intentional notices remain (`get_invite`, `theme_weights` callable by anon; signed-in helper RPCs that
check the caller internally). Turn on *Leaked password protection* in Auth settings. Performance — only "unused index" notices (empty DB).

## What the app uses today
`lib/data/index.ts` switches to `lib/data/supabase.ts` when the two public env vars are set. On Supabase now: auth (email code + magic
link, Google), profile + consents, entitlement, goals, draws, leads, analytics events, support messages, account deletion, backend report.
Everything else still runs on the in-browser mock keyed to the real user id; modules move over one at a time (scoring needs the
Model Gateway / Edge Functions first).

## Switch on Google sign-in (≈5 minutes)
Keys go into Supabase only — never into chat, code or Vercel.

1. **Google Cloud Console → APIs & Services → OAuth consent screen.** External; app name *Niveau 7*; your support email;
   authorised domain `niveau7-eight.vercel.app`; scopes `openid`, `email`, `profile`. Publish when ready (in *Testing* only test users can sign in).
2. **Credentials → Create credentials → OAuth client ID → Web application.**
   - Authorised JavaScript origins: `https://niveau7-eight.vercel.app` and `http://localhost:3000`
   - Authorised redirect URI: `https://hzlwwryahcwkvwvbqbba.supabase.co/auth/v1/callback`
3. **Supabase → Authentication → Sign In / Providers → Google:** enable, paste Client ID + Client secret, save.
4. **Supabase → Authentication → URL Configuration:** Site URL `https://niveau7-eight.vercel.app`;
   Redirect URLs `https://niveau7-eight.vercel.app/**` and `http://localhost:3000/**`.
5. **Supabase → Authentication → Emails → Magic Link** (recommended): add `{{ .Token }}` to the body so the email carries the 6-digit
   code, and keep the email OTP length at 6. The built-in sender is rate-limited — connect Resend SMTP before launch.

## Making someone staff
After they sign in once: `select public.admin_set_role('<user-uuid>', 'admin');` as an admin, or in the SQL editor
`update public.profiles set role = 'admin' where id = '<user-uuid>';`. Roles: learner · examiner · content_editor · b2b_admin · admin.
