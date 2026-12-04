# Parlé 7 — End-to-end QA, payments, performance and reliability audit

**Date:** 4 December 2026 · **Build audited:** `main` @ 4dc179c (production deploy `dpl_Bj29SktFNknuVpDWSr7WNvBdqHZ1`)
**Evidence:** `docs/qa/2026-12-04/results/*` (raw results), `screenshots/`, `scripts/` (re-runnable harness)

---

## A. Executive summary

**Overall:** the core of Parlé 7 is solid. Payments, access control, learning records, the streak engine and admin permissions all
behaved correctly under every scenario we could execute, including duplicates, replays, simultaneous users and simultaneous payments.
No data leaked between accounts, no payment was attached to the wrong learner, and no failed or abandoned payment granted access.

**What must be fixed before growth / a commercial launch**

| # | Issue | Why it matters |
|---|---|---|
| **P1** | **Streak reminders will stop working at ~80–100 active learners** (BUG-01) | The reminder job looks up each learner's time zone in `pg_timezone_names` (≈ 315 ms per lookup in production). Today it already averages **1.5 s** per run with a handful of users; on staging, 1,000 learners took **35.6 s** (with a 27 ms lookup). In production that passes the job's 25 s HTTP limit at roughly 80–100 learners with streaks, and reminders silently stop. The same lookup slows `streak_me` (97 ms avg, 550 ms max), `practice_record` (114 ms avg, 1.4 s max) and the review/free-use checks. |
| **P1 (unverified)** | **Payment e-mails have never been sent in production** | The receipt / subscription e-mails are generated correctly (outbox rows on all 12 QA payments), but production has 0 sent payment e-mails: the only 3 rows pre-date the e-mail system and were skipped on purpose. Delivery to an inbox is **unverified** until one test payment is made to a controlled inbox. |
| **P2** | **No security headers** (BUG-03) | No `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` or CSP. Signed-in pages (checkout, delete account) can be framed → clickjacking. |
| **P2** | **Production runs on Vercel Hobby** (OPS-01) | Vercel's Hobby plan is for non-commercial use and keeps runtime logs for **1 hour only** (we couldn't read yesterday's logs). Move to Pro before charging customers. |

**Status by area**

| Area | Status |
|---|---|
| Payment system (Stripe, test mode) | **Pass.** 12/12 accounts paid; webhooks, replays, out-of-order, plan changes, cancellation, 4 simultaneous payments all correct. Hosted card page not testable from here (network policy). |
| Streak system | **Pass** (logic). 15-day simulation, freezes, resets, midnight, DST, Kolkata day boundary, 30 simultaneous submissions, 40 random calendars server = app. **Scalability defect in reminders (P1).** |
| E-mail & notifications | **Partly verified.** Reminder job runs every 15 min with 0 failures; 16 reminder e-mails accepted by Brevo in production, no duplicates. Inbox delivery and payment e-mails **unverified**. |
| Performance | **Good at current scale.** 12 concurrent learners: 724–771 req/s, 0 errors, every p95 < 75 ms on staging. Production hot spots are the time-zone lookups (P1). |
| Security | **Good.** 45 RLS checks + 64 admin permission checks pass; no IDOR; no self-upgrade; no secrets in the browser bundle; parameterised SQL. **Missing headers (P2).** |
| UI | **Good.** 118/124 page × size checks pass on Chromium (desktop, tablet, phone, 320 px). One broken route without a branded 404, one contrast issue. Firefox/WebKit not available here. |

**Release recommendation: READY AFTER FIXING SPECIFIC ISSUES** — see section J.

---

## 1. Environment (what was tested where)

| Environment | Used for | Notes |
|---|---|---|
| **Staging (local, non-production)** | 12 QA accounts, all writes, streak multi-day simulation, Stripe payments, concurrency/load, admin actions, security probes | Postgres 16 with **all 30 migrations** applied (same SQL as production), a Supabase-compatible stand-in for auth/RPC (`scripts/shim.mjs`), the **production build** of the app (`next start`), and the **real Stripe sandbox** (test-mode key verified: `livemode=false`). Stripe webhooks were delivered to the staging app signed exactly like `stripe listen --forward-to`. |
| **Production (read-only)** | Cron/job history, e-mail outbox, Stripe webhook health, DB query performance, advisors, runtime errors | Supabase project `hzlwwryahcwkvwvbqbba` (SELECT only), Vercel runtime errors/logs, Stripe sandbox event list. **No production data was created, changed or deleted.** |
| **Production DB + local app (browser UI)** | UI sweep with the existing test learner `e2e.learner@niveau7.test` | The container cannot reach parle7.com directly, so the same code was served locally against the production database; only page views (no writes beyond normal activity heartbeats of the test account). |

**Not available from this environment** (see section I): the hosted Stripe Checkout page, parle7.com itself, a QA e-mail inbox, Firefox/WebKit, real phones for push.

---

## 2. Feature inventory (summary)

| Area | Routes / functions | Backend | Tested by |
|---|---|---|---|
| Sign-in (Google + e-mail magic link/OTP), stay-signed-in cookie | `/sign-in`, `/auth/callback`, `/api/auth/keep`, `/api/auth/restore` | Supabase Auth | AUTH-01…10 (route guards); real sign-in **blocked** (no inbox) |
| Onboarding + level check | `/onboarding` | profiles, goals, level_estimates | unit tests (488) |
| Dashboard / Home, Plan, Practice | `/app`, `/app/plan`, `/app/train` | billing_me, streak_me, levels | DSH-01…03, UI sweep |
| French from zero (course) | `/app/basics/*` | practice_results (module basics), basics_progress | LRN-01…04 |
| Vocabulary | `/app/vocab/*` | vocab_cards, vocab_sync/get | LRN-09…11, load |
| Writing, Speaking, Pronunciation | `/app/write`, `/app/speak`, `/app/shadow` | AI routes (Gemini, Lingolix) + quotas | AUTH-01, quota checks; AI output **not** tested (no keys here) |
| Listening / Reading sets | `/app/listen`, `/app/read`, `/app/sets/*` | practice_results, levels | LRN-05, earlier e2e (one text at a time, Chrome speech) |
| Full mock (Pro), PDF packs (Pro) | `/app/mock`, `/app/pdfs`, `/api/ai/mock-items` | ai_quota (mock), pdf_packs, storage | SQL suites (pdf 13), ADM-01 |
| Streak + reminders | `/app/streak`, `/api/streak/remind` (pg_cron) | streaks trigger, streak_reminders | STK-01…20, RMD-01…06, prod cron logs |
| Reviews | pop-up, `/admin/ratings` | app_reviews | reviews suite (12), SEC-06 |
| Billing (Premium $29 / Pro $59) | `/app/plans`, `/pricing`, `/api/billing/*` | Stripe + billing_* tables | PAY-*, billing regression (55), billing SQL (80) |
| Squads, Duels, Story, Results, Notifications, Profile | `/app/squad` … `/app/me` | various | UI sweep; SQL/RLS suites |
| Admin Control Center | `/admin/*` | admin_* RPCs, audit log | admin suite (64), ADM-02…10 |

---

## B. Feature testing matrix

Counts are executed checks (each one an assertion with evidence). "Blocked" = could not be executed here (section I).

| Feature | Test cases | Passed | Failed | Blocked | Not tested | Result |
|---|---:|---:|---:|---:|---:|---|
| Accounts (12 QA learners) | 6 | 5 | 0 | 0 | 1 (info) | Pass |
| Authentication / route guards | 23 | 22 | 0 | 1 (real sign-in) | 0 | Pass (1 P4 note) |
| Authorization / RLS / IDOR (SQL suite + QA) | 45 + 12 | 57 | 0 | 0 | 0 | Pass |
| Learning records & progress | 12 | 12 | 0 | 0 | 0 | Pass |
| Dashboard consistency | 3 | 3 | 0 | 0 | 0 | Pass |
| Streak engine (multi-day, tz, DST, races, parity) | 20 + 7 (SQL) | 27 | 0 | 0 | 0 | Pass |
| Streak reminders (claim job) | 6 | 5 | 0 | 0 | 1 (delivery) | Pass logic · **P1 scalability** |
| Stripe: 12 payments + failures + webhooks + plan changes | 37 | 33 | 0 | 1 | 3 (info) | Pass |
| Billing regression (renewal, refunds, disputes, replay) | 55 + 80 (SQL) | 135 | 0 | 2 (sandbox approval) | 0 | Pass |
| Plans / free daily use / PDF packs / admin product | 11 + 13 + 4 | 28 | 0 | 0 | 0 | Pass |
| Admin Control Center | 64 (SQL) + 10 | 73 | 1 | 0 | 0 | Pass · BUG-05 (mock count) |
| Concurrency / load (12 users) | 7 | 7 | 0 | 0 | 0 | Pass (1 P3 note) |
| Security probes | 14 | 9 | 0 | 0 | 5 (info) | Pass · **P2 headers** |
| UI sweep (27 app + 6 public pages × 2–4 sizes) | 125 | 118 | 6 | 0 | 1 (info) | BUG-06, BUG-07 |
| Unit tests (repo) | 488 | 488 | 0 | 0 | 0 | Pass |

---

## C. Twelve-account testing report (staging)

All 12 accounts were created through the same sign-up trigger as production (new `auth.users` row → profile, free entitlement); each had its own id,
e-mail (`qaNN.parle7@test.n7`, non-deliverable test domain), session token and time zone. Real sign-up (magic link / Google) is **blocked** — see section I.

| Account | Purpose | Registered | E-mail verified | Auth checks | Learning | Progress sync | Streak | Payment | Stripe sync | Confirmation e-mail | Dashboard |
|---|---|---|---|---|---|---|---|---|---|---|---|
| QA01 | Registration / onboarding | ✅ | ⛔ blocked | ✅ | ✅ | ✅ | ✅ | ✅ Premium → **upgraded to Pro** | ✅ | queued ✅ / delivery ⛔ | ✅ |
| QA02 | Profile / dashboard | ✅ | ⛔ | ✅ (admin RPCs refused, can't self-upgrade/role) | ✅ | ✅ | ✅ | ✅ Premium + 7-day comp Pro (admin) | ✅ | queued / ⛔ | ✅ |
| QA03 | Beginner course | ✅ | ⛔ | ✅ | ✅ 5 lessons, repeat, 5× double-submit stored once | ✅ | ✅ =1 | ✅ Premium → **cancel at period end** | ✅ | queued / ⛔ | ✅ |
| QA04 | Intermediate | ✅ | ⛔ | ✅ | ✅ level 5.5 | ✅ | ✅ | ✅ Premium | ✅ | queued / ⛔ | ✅ (XSS review stored as text) |
| QA05 | Advanced | ✅ | ⛔ | ✅ | ✅ level 9 | ✅ | ✅ | ❌ insufficient funds (no access) → ✅ Premium | ✅ | queued / ⛔ | ✅ (suspend/lift by admin) |
| QA06 | Quizzes / exams | ✅ | ⛔ | ✅ | ✅ invalid values dropped, spoofing blocked | ✅ | ✅ | ❌ generic decline (no access) → ✅ Premium | ✅ | queued / ⛔ | ✅ |
| QA07 | Daily streak | ✅ | ⛔ | ✅ | ✅ | ✅ | ✅ 15-day simulation | ❌ 3-D Secure required (no access) → ✅ retry paid | ✅ | 5 queued / ⛔ | ✅ |
| QA08 | Repeated sessions / sync | ✅ | ⛔ | ✅ | ✅ vocab newer-wins | ✅ | ✅ | ❌ abandoned checkout (no access) → ✅ Premium | ✅ | queued / ⛔ | ✅ |
| QA09 | Subscription | ✅ | ⛔ | ✅ | ✅ | ✅ | ✅ | ✅ Pro (simultaneous) → **downgraded to Premium** | ✅ | queued / ⛔ | ✅ |
| QA10 | Multi-session / DST | ✅ | ⛔ | ✅ | ✅ | ✅ | ✅ DST + 40 random calendars | ✅ Pro (simultaneous) | ✅ | queued / ⛔ | ✅ |
| QA11 | Time zone + reminders | ✅ | ⛔ | ✅ | ✅ | ✅ | ✅ Kolkata boundary; reminder at chosen time, once | ✅ Pro (simultaneous) | ✅ | queued / ⛔ | ✅ |
| QA12 | Concurrency | ✅ | ⛔ | ✅ | ✅ | ✅ | ✅ | ✅ Pro (simultaneous) | ✅ | queued / ⛔ | ✅ |

---

## D. Stripe testing report

* **Mode:** Stripe **TEST mode** verified (`balance.livemode = false`); no live keys used; no real cards.
* **Successful test payments: 12/12.** QA01–QA08 Premium **CA$29.00**, QA09–QA12 Pro **CA$59.00**. Each: app checkout created the customer + session
  (`/api/billing/checkout`), card step with Stripe's official test payment method `pm_card_visa`, webhooks delivered, then verified in the database:
  active subscription **on the right learner**, entitlement tier, `billing_me` plan, paid invoice amount/currency, payment row, receipt e-mails queued.
  Full per-account reconciliation (customer, session, subscription ids, statuses): `results/stripe_reconciliation.json`.
* **Failed-payment scenarios (8):** insufficient funds, generic decline, 3-D Secure required, abandoned/expired checkout, unknown plan, tampered amount
  (server ignored `amount: 1` → still $29.00), 6 rapid Pay clicks (one session), visiting success/sync without paying. **None granted access.**
* **Concurrent payments:** QA09–QA12 paid at the same moment, and all 36 resulting webhooks were delivered **in parallel**: 4/4 correct, no cross-account
  association, 12 distinct customers. End-to-end (checkout → paid → webhooks applied): 11.9 s wall clock for the batch.
* **Webhooks:** every event re-delivered in parallel and again newest-first → **no duplicate rows**, access unchanged; wrong secret, edited body and missing
  signature → 400.
* **Lifecycle:** upgrade Premium → Pro in place (difference invoiced), downgrade Pro → Premium, cancel at period end (access kept), billing portal opens.
  Renewal with a **Stripe test clock**, failed renewal, refunds, disputes: billing regression **55/55** (`results/billing_regression.txt`).
* **Production webhook health:** 0 events pending delivery in the sandbox over the last 7 days (600 checked). The live endpoint correctly **ignores**
  events for customers it doesn't know (141 — mostly these staging QA customers, because one sandbox feeds both).
* **Blocked:** the hosted Checkout card form (checkout.stripe.com is blocked by this container's network policy); partial refund and immediate cancellation
  (this sandbox requires a human approval for those API actions).

## E. Performance report

**12 concurrent learners on staging** (production build + Postgres with production SQL; local hardware, so absolute numbers are indicative):

| Operation | Calls | Avg (ms) | p50 | p95 | p99 | Max | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| Dashboard: billing_me | 6,033 | 43.2 | 40.7 | 72.3 | 88.2 | 157 | 0 |
| Page: /pricing | 1,430 | 32.8 | 29.9 | 65.7 | 83.8 | 131 | 0 |
| Page: /app, /app/read, /app/vocab | ~4,600 | 25.4 | 23.2 | 54 | 71 | 115 | 0 |
| Dashboard: streak_me | 6,033 | 30.1 | 28.2 | 52.6 | 66.8 | 155 | 0 |
| Write: practice_record | 6,033 | 25.2 | 24.6 | 49.2 | 61.9 | 112 | 0 |
| Write: vocab_sync | 2,008 | 15.5 | 13.4 | 32.8 | 44.5 | 105 | 0 |
| Write: activity_beat | 6,033 | 13.8 | 12.2 | 30.0 | 41.7 | 110 | 0 |

* Throughput **771 req/s**, **0 errors** (46,300 requests in 60 s). Integrity re-run (20 s): every activity stored exactly once, none on another account.
* **Production database (pg_stat_statements):** slowest = `streak_reminders_claim` **1,526 ms avg** (max 2.3 s), `review_emails_claim` 566 ms,
  `review_state` 151 ms, `practice_record` 114 ms (max 1.4 s), `streak_me` 96 ms (max 550 ms). Root cause for all: `private.tz_of()` scans
  `pg_timezone_names` (EXPLAIN ANALYZE: **315 ms** per lookup in production). → BUG-01.
* **Scale test:** reminder job with **1,000** learners = **35.6 s** on staging.
* **Front end** (production build): desktop load 71–183 ms; phone on slow 4G + 4× CPU: 860–1,050 ms, LCP ≈ 0.5 s on public pages. App routes ship
  ≈ 355–440 kB first-load JS (build output).
* Supabase advisor: 4 unindexed foreign keys, 42 unused indexes (info).

## F. Streak and notification report

* **Multi-day simulation (QA07, America/Toronto, 15 days):** new = 0; day 1 = 1 (3 activities → still 1); days 2–4 → 4; day 5 dashboard shows 4 and
  "at risk"; missed day 5 covered by the freeze; day 6 → 5; reaching 7 earns a freeze; missing days 10–11 with one freeze loses the 8-day streak
  (longest kept = 8); 23:59:30 and 00:00:30 local are two days; a late record for an earlier day changes nothing; **30 simultaneous submissions → +1**.
* **Time zones:** Kolkata 18:00Z/19:00Z on the same UTC day = two local days; DST spring-forward and fall-back nights counted correctly (Vancouver).
* **Server vs app:** the database streak equals the app's own rules on the 15-day history and on **40/40 random calendars**.
* **Anti-manipulation:** activity time is set by the server (a client-sent date or another user id is ignored); learners can't write to `streaks`.
* **Reminder job (logic):** picks QA11 in Kolkata at the chosen time, not QA07 in Toronto (before 06:00 local), never twice a day, never after practising,
  refuses reminder times outside 06:00–22:00.
* **Production evidence:** `streak-reminders` cron ran **96 times in 24 h, 0 failures**; all pg_net calls in the retention window returned **200**;
  **16 reminder e-mails accepted by Brevo**, **0 duplicates** (user/day/kind); nightly `purge-deleted-accounts` succeeded.
* **Not verified:** inbox delivery (no QA inbox), Web Push on real devices (0 push subscriptions exercised), payment e-mails in production (0 ever sent).

---

## G. Bug and issue register

| Bug ID | Issue | Severity | Affected feature | Reproduction | Root cause | Recommended fix |
|---|---|---|---|---|---|---|
| BUG-01 | Reminder job and several learner calls are slow and grow linearly with users; reminders will time out at ~80–100 learners | **P1** | Streak reminders, review e-mails, dashboard streak, practice saving, free-use checks | Prod: `pg_stat_statements` → `streak_reminders_claim` 1.5 s avg. Staging: 1,000 streak users → claim 35.6 s | `private.tz_of()` validates the profile time zone with `exists (select … from pg_timezone_names …)` on every call (~315 ms in prod) | Validate the time zone **once on write** (trigger/check on `profiles.timezone`) and make `tz_of` a plain column read; or keep a small `private.tz_names` table filled once. Re-run `qa_streak.mjs` + the 1,000-user scale test. |
| BUG-02 | Payment e-mails have never been delivered in production (0 sent) | **P1 – verification gap** | Receipts, subscription e-mails | Prod: `billing_notifications` → 3 rows, all `skipped` (pre-launch backfill) | No real (test-mode) payment since Brevo went live | Make one test-mode payment with a controlled inbox account and confirm the receipt arrives (subject, links, FR/EN). |
| BUG-03 | No security headers on any page | **P2** | Whole site | `curl -I /app` → no XFO, nosniff, Referrer-Policy, Permissions-Policy, CSP | Not configured in `next.config` | Add `headers()` with `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (microphone=self), then a CSP in report-only. |
| OPS-01 | Production on Vercel **Hobby** plan | **P2** | Operations / compliance | Vercel API: "hobby plan does not retain runtime logs" (1 h) | Plan choice | Move to Vercel Pro (commercial use, longer logs, alerts) before taking real payments. |
| BUG-04 | `practice_record` silently ignores records beyond 400 per learner per 24 h and still answers 200 | P3 | Progress, streak | Send 500 records in a minute → 400 stored, client sees success | Anti-abuse cap returns `void` | Return a distinct status (e.g. `rate_limited`) and log it; keep the cap. |
| BUG-05 | Admin "Full mocks finished" counts each mock 3× (listening + reading sections + final) and averages section scores | P3 | `/admin/product` | One mock writes 3 `module='mock', kind='exam'` rows (core ADM-01) | Mock sections record with module `mock` | Count only refs `mock:%` (the final record) in `admin_product`, or record sections under `listening`/`reading`. |
| BUG-06 | `/app/tools` returns the unbranded Next.js 404; the app has no `not-found` page | P3 | Navigation / wrong links | Open `/app/tools` (all sizes) | No index page under `app/app/tools`, no `app/not-found.tsx` | Add `app/not-found.tsx` (branded, link home) and either a Tools index or a redirect to `/app/tools/crs`. |
| BUG-07 | CRS calculator: green "eligible" line contrast 3.68:1 (needs 4.5:1) | P3 | Public CRS calculator | axe `color-contrast` on `/crs-calculator` | `text-mint` on `bg-mint/15` over navy | Use a lighter mint text (e.g. `#7ee2b8`) or larger/bold text. |
| BUG-08 | `supabase/tests/billing_test.sql` has 2 outdated assertions (single free try; Premium opens the mock) and fails near local midnight | P3 | Test suite | Run the suite between 00:00–01:00 Toronto, or after the 3 Dec plan change | Tests not updated for "one free use per day" and Pro-only mock | Update both assertions (the corrected copy passed 80/80) and pin the test learner's time zone. |
| BUG-09 | `/api/email/sign-in` answers before checking sign-in when e-mail isn't configured | P4 | Sign-in alert e-mail | Anonymous POST on an env without Brevo → 200 `email_not_configured` | Config check placed before `requireUser` | Move the config check after authentication. |
| BUG-10 | Reloading the app while offline shows the browser's offline page | P4 | PWA / home-screen app | Go offline → reload `/app` | Service worker handles push only, no app-shell cache | Cache the app shell + an offline screen in `public/sw.js`. |
| BUG-11 | Some small labels are still ALL CAPS (brand rule: none) | P4 | Design consistency | `/crs-calculator` ("WHAT NCLC 7 COULD ADD"), question type labels in sets | Older components | Switch to sentence case. |
| OPS-02 | One Stripe sandbox feeds staging and production webhooks | P4 | Monitoring noise | Prod logs: `event_not_ours` warnings for QA customers | Shared sandbox | Use a separate sandbox (or webhook endpoint) for staging. |
| DB-01 | 4 unindexed foreign keys, 42 unused indexes | P4 | Database | Supabase performance advisor | — | Index `billing_notifications.user_id` etc.; review unused indexes after launch traffic. |

No P0 issues were found: no security breach, no payment corruption, no data loss.

## H. Evidence

* `results/core.json` — accounts, auth/authz, learning, dashboard (49 pass, 1 fail = BUG-05)
* `results/streak.json` — streak + reminders (25 pass)
* `results/stripe.json`, `results/stripe_reconciliation.json` — 12 payments (33 pass)
* `results/billing_regression.txt` — 55/55; `results/sql_suites.txt` — RLS 45/45, admin 64/64, reviews, streak, plans, PDF packs, admin product
* `results/load_60s_perf.json` (performance), `results/load.json` (integrity run), `results/frontend_perf.json`
* `results/admin_security.json`, `results/ui.json` (125 checks), `screenshots/` (only pages with issues), `results/unit_tests.txt` (488/488)
* Production queries (read-only) quoted in sections D–F; scripts to reproduce everything in `scripts/` (secrets are read from local files, never stored).

## I. Untested and blocked items

| Item | Why not tested | Reviewed in code? | Needed to complete |
|---|---|---|---|
| Real registration, magic link, 6-digit code, Google sign-in, e-mail verification | No controlled QA inbox; Google needs a real browser account. (Passwords don't exist — sign-in is passwordless, so password reset is N/A.) | Yes (guards tested: AUTH-01…10) | A QA inbox (e.g. a Mailosaur/Testmail domain) + a Google test account |
| Hosted Stripe Checkout card form | `checkout.stripe.com` blocked by this container's network policy | Session contents verified (amount, currency, metadata) | Run `qa_stripe.mjs` card step in a browser with Stripe test cards, or allow the host |
| E-mail inbox delivery (receipts, reminders, sign-in alert) | No inbox; payment e-mails never sent in prod | Templates unit-tested; outbox rows verified | One test payment + reminder to a controlled inbox |
| Web Push on devices | Needs real phones / home-screen app | VAPID/push code unit-tested | Two real devices (Android + iPhone home-screen app) |
| Firefox, WebKit/Safari | Only Chromium is installed; installing browsers isn't allowed here | — | Run `qa_ui.js` with Playwright Firefox/WebKit |
| Load on production infrastructure | Not authorised (no production load testing) | Staging + prod query stats | A Supabase staging project sized like production + k6 (`scripts/loadtest.k6.js`) |
| parle7.com directly | Blocked by the container's network policy | Same build served locally against the prod DB | — |
| Partial refund, immediate cancellation | This Stripe sandbox requires a human approval for these actions | SQL suite covers the effects | Approve in the Stripe dashboard, re-run `e2e.mjs` |
| AI features (Gemini writing/speaking feedback, AI mock questions, translations) | No AI key in this environment | Guards, quotas and QA filter (`cleanBatch`) unit-tested | One Pro test account on production |
| Audio playback (browser voices) | Headless Chromium has no voices | Fallback logic tested with a simulated Chrome engine | Manual check in desktop Chrome |
| Admin permanent account deletion | Destructive; not run anywhere on production data | SQL suite (64) covers permissions | Staging run with the service key |

## J. Final release recommendation

**READY AFTER FIXING SPECIFIC ISSUES.**

The things that would hurt customers most are correct: nobody gets paid access without a verified payment, every payment lands on the right
account (also with simultaneous buyers and replayed webhooks), progress and streaks are stored once and per learner, and admin power is enforced and
audited. Before charging real customers or growing past ~50 active learners:

1. **Fix BUG-01** (time-zone lookup) — otherwise streak reminders stop working as you grow, and dashboards slow down.
2. **Verify payment e-mails** with one test-mode payment to a controlled inbox (BUG-02).
3. **Add security headers** (BUG-03).
4. **Move Vercel to Pro** (OPS-01).

Then fix the P3 items (BUG-04…08) in the normal flow.

### Test data left behind
* Staging only: 12 QA accounts, their records and 1,000 temporary scale-test users (deleted). Nothing was written to production by this audit except the
  usual page-view heartbeats of the existing test learner.
* Stripe **sandbox**: ~25 test customers and subscriptions from this audit (test mode, no money).

---

## Addendum — real sign-in on production + UI polish (4 Dec, second pass)

**Accounts:** 12 production test accounts `qa01–qa12.parle7@niveau7.test` (free learners, reminders off). Real Supabase Auth
(GoTrue) and PostgREST with real JWTs; browser journeys on a production build of the current code pointed at the production backend.

| Suite | Checks | Pass | Fail | Result file |
|---|---|---|---|---|
| Real auth + RLS (API) | 42 | 42 | 0 | `results/real_auth.json` |
| Browser journeys × 12 accounts (6 desktop, 6 iPhone 13) | 96 | 96 | 0 | `results/real_journey.json` |
| UI sweep after polish (desktop 1440, laptop 1280×720, phone; axe WCAG A/AA) | 100 | 97 | 3 expected* | `results/ui_after_polish.json` |

\* The 3 are the deliberate unknown-address check: it now answers 404 with the branded page (axe clean).

**Real auth:** 12 parallel sign-ins in ~0.8 s; correct JWT claims; same message for wrong password and unknown e-mail; refresh rotation;
second device independent; RLS blocks cross-account reads/writes on 11 tables; no self-upgrade to Pro, no role change, no streak edit;
admin RPCs refused; anonymous blocked; Pro PDF storage blocked; activity saved through the real API; global sign-out revokes the refresh
token; local sign-out keeps the other device signed in.

**Journeys (each account):** signed-in visitor skips the sign-in page → 9-step onboarding (every 3rd account takes the real level check,
one starts from zero) → dashboard → a full vocabulary lesson → progress kept after reload → sign out from the UI → protected page sends
to sign-in → no JS errors or 5xx. 12 journeys, 4 at a time: 125 s.

**Fixed in this pass**

| Ref | Fix |
|---|---|
| BUG-01 (P1) | `private.tz_of` no longer scans `pg_timezone_names`; validates with `private.tz_valid` (migration `20261204000500_tz_fast`, applied). Production: all 24 profiles 1,067 ms → 9 ms, identical results; streak SQL tests pass. |
| BUG-03 (P2) | Security headers on every response: nosniff, Referrer-Policy, X-Frame-Options SAMEORIGIN, HSTS, Permissions-Policy (microphone=self). |
| BUG-06 | Branded `not-found` page; `/app/tools` → `/app/tools/crs`. |
| BUG-07 | CRS "eligible" line contrast raised (light mint on the dark card). |
| BUG-09 | `/api/email/sign-in` authenticates before revealing whether e-mail is configured. |
| BUG-11 | No ALL-CAPS labels left in learner screens (language codes EN/FR stay caps). |
| UI-01 (new) | Desktop sidebar was ~25 links in 7 groups and scrolled at 1440×900. Now: 4 main tabs, "Jump back in" (last 4 features used), "All practice", streak + notifications bell, Plans, account menu (profile, billing, help, language, sign out). 14 links; fits 1280×720 without scrolling. Screenshots: `sidebar-before-1440.png`, `side-new-1440.png`, `side-menu-1440.png`. |
| UI-02 (new) | Greeting showed the e-mail handle as a name ("Bienvenue, qa01.parle7."). Now only a first word that reads like a name is used; otherwise "Bienvenue !" / "Good morning." |
| UI-03 (new) | A finished vocabulary theme was a dead end (only "Back"). Now offers "Practise these words" and "Next theme: …". |
| UI-04 (new) | Desktop had no notifications bell; added beside the streak. |

**Still open:** BUG-02 (payment e-mails in production; needs Brevo key on Vercel), OPS-01 (Vercel Hobby), BUG-04, BUG-05, BUG-08, BUG-10,
OPS-02, DB-01. The QA scripts read the test-account password salt from `QA_SALT` (not stored in the repo).
