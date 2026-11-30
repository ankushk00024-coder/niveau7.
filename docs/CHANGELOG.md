# Changelog

## Module 1 — front end (PRD M0 + M1 UI)
- Animated marketing landing page (hero Seven Meter, interactive weakest-link readiness, method bento, Examiner Twin demo, how it works, principles, TEF/TCF, FAQ, CTA, footer with RCIC disclaimer).
- Sign-in: Google, Apple, email OTP (6-digit) with magic-link copy; signup/sign-in modes; success animation.
- Learner shell (sidebar on desktop, bottom tabs on mobile): Home with empty Seven Meter, Train, Plan, Squad, Me (profile, L1, consents, audio retention, delete recordings).
- Staff console: Overview KPIs, Agent runs (filters, search, detail drawer), Queues (live depth, DLQ retry), 403 for non-staff.
- EN/FR everywhere; mock data source ready to swap for Supabase.

## Module 2 — Onboarding, goals, Strategist tools v1 (PRD M2)
- Domain logic: TEF/TCF → NCLC tables, wrong-column (/699) warning, CRS-French impact (spouse cap, +50/+25), exam rules (retake gaps, 2-year validity, TCF re-marking suspension). 98 unit tests covering every table edge.
- Onboarding: welcome → goal → exam (or "help me choose") → targets prefilled by goal → exam date / not booked → hours per week → practice anchor → first language + app language → consents → CRS "aha" (Express Entry only). Draft saved across refreshes; edit later from Home/Plan.
- New sign-ups go to onboarding; returning users skip it. Sign-in `next` parameter restricted to same-site paths.
- CRS Impact Panel (in-app, saves to goal) and public /crs-calculator with consent-based lead capture.
- Score Translator with live NCLC chips, weakest link, expiry and earliest retake dates, TEF column helper.
- Home and Plan show the active goal; Plan lists strategy tools; exam day highlighted on the calendar.
- Admin: /admin/draws create / edit / delete with validation; learners see the 3 latest French-category cut-offs.
- Events tracked: onboarding_step, crs_aha_viewed, score_translated, lead_captured.

## Module 3 — Writing X-Ray, Grader Panel, Coach, Examiner Portal (PRD M3)
- Writing blueprints for TEF (A, B) and TCF (T1–T3), rubric skeletons, 20 original seed prompts + diagnostic task.
- Preview scoring pipeline (labelled simulated): 3 graders with variation → judge median → calibrator v0 (CI ±(0.5 + disagreement/2), "uncertain" range when disagreement > 1) → coach (one Top Fix, strength first, ≤ 3 drills, minimal rewrite ≤ 25% change). Detects ~14 common learner error families with exact spans.
- Writing X-Ray: task hub with history, editor with exam timing, live word ring, autosaved drafts, under-length confirmation; animated scoring pipeline; result page with score ± band, criteria, tap-to-explain highlights, rewrite diff, coach summary, drills, grader transparency, "Beta estimate" label.
- Gap Radar writing diagnostic → Bayesian level estimate (§10.2) → Seven Meter on Home; error genome counts captured.
- Examiner Portal: blind queue and marking with rubric anchors, keyboard shortcuts, autosave, timer, submit-and-next.
- Admin: Content Studio generation (self-critique + similarity rejection) and review queue; gold set (assign, adjudicate, add sample, CSV export, beta progress); rubric editor with versioning and weight validation; evals dashboard (gates, scatter, per-L1 bias).
- Metrics library (QWK, within-1, MAE, ECE, per-group bias) and `pnpm -F web evals --suite writing` CLI.
- 122 unit tests; end-to-end browser checks for learner and staff flows.

## Module 4 — Examiner Twin (speaking) + Confidence Mode (PRD M4)
- Speaking blueprints TEF EO A/B and TCF EO T1–T3 (prep timer for T2), speaking rubrics, 8 original scenarios, 6 illustrated personas × 3 accents (voices table).
- Preview examiner engine: per-format behaviour (answers only what is asked; sceptical friend that concedes only to good arguments; guided interview with follow-ups; opinion probes), pressure 1–5 controls patience, objection strength and interruptions; replies ≤ 60 words; clean end on time. Behaviour evals in unit tests.
- Voice loop in the browser: mic permission + consent, live waveform, auto-VAD or push-to-talk (Space), Web Speech fr-CA transcript with typed fallback, examiner voice via speech synthesis matched to accent/style, mute, per-turn replay; recordings kept on-device and purged by retention days.
- Signal layer: speech/articulation rate, pauses, long-pause ratio, filled pauses, mean length of run, type-token ratio, richer-vocabulary share.
- Speaking scoring (labelled simulated): 5 criteria incl. fluency, CI/uncertain range, up to 3 tap-to-replay moments (from start − 500 ms), Top Fix with spoken model, "Say it better" (your clip vs model voice), fluency stats, transcript, drills.
- Confidence Mode: pressure 1–2, warm persona, no timer, redo last answer, private no-score with "score it anyway", suggested after 2 abandoned sessions.
- Gap Radar speaking diagnostic feeding the Seven Meter; Home walks learners through writing → speaking.
- Admin: speaking latency dashboard (p50/p95, STT/LLM/TTS split, 2.5 s target) and voices table; gold set gains a speaking tab fed by opted-in sessions.
- 139 unit tests; browser suite with a fake microphone covering typed, voice, confidence, prep, diagnostic, admin and mobile flows.

## Module 5 — Planner, learner model, engagement, Payments v1 (PRD M5)
- Learner model: BKT mastery over 60 micro-skills (§10.1), Bayesian level history (§10.2), log-curve forecaster with weeks-to-7 per skill (§10.5), FSRS cards for every Error Genome type.
- Planner: allocation ∝ gap² × urgency (≥ 15% floor, weakest skill largest), 2 rest weekdays, daily caps, exam day in horizon; re-plans after each scored task. Orchestrator picks Continue (in-progress → open mission → due genome → weakest drill).
- Home rewrite: Seven Meter hero, weakest link, Continue card, today's missions, streak and genome cards. Plan rewrite: editable hours/exam date/rest days, forecast cards, mission calendar with day detail.
- Mastery Streak: a day counts at ≥ 15 effort minutes with ≥ 8 on the weakest skill; 2 rest days a week (planned or automatic); days before first practice never count as missed.
- Error Genome reviews (FSRS grades, typed answer checking) and Argument Armour drills (written or spoken, connector checks).
- Payments v1 (preview, no card data): free tier 3 scored attempts per ISO week (diagnostics + private Confidence Mode exempt), Sprint monthly and 12-week Exam Pack, paywall on the 4th attempt, restore purchases, billing page with renew/cancel, public pricing page.
- Scorer gains agreement rules (être verbs, feminine nouns, subjunctive forms, "malgré que").
- 199 unit tests; browser suite covering missions, genome, armour, streak, re-plan, paywall → checkout, billing and mobile widths.

## Module 6 — Reading & Listening (IRT), Canada Ear, full Gap Radar, Boss Mocks, Readiness, Ghost Run, Exam Fit, Booking (PRD M6)
- Item bank: 16 listening clips (Québec, Acadie, Franco-Ontarian, West Africa, France) and 12 reading texts, 72 original questions across NCLC 4–10, each with evidence, glossary and QA metadata. Admin /admin/items: coverage vs the 300 + 300 launch target, QA queue with automatic checks, Content Studio MCQ (preview template generator + similarity rejection), human recording upload per clip.
- Rasch IRT: EAP ability with a prior at the learner’s current level, maximum-information adaptive selection with exposure penalties, JMLE refit anchored to the level scale (items with n ≥ 30), pilot simulator and calibration scatter. Recovery test r ≥ 0.9.
- Canada Ear: accent ladder (unlock at 70%), 0.9× / 1.0× / 1.1× speed, café-noise overlay, exam mode (one listen) vs practice (replay, instant feedback), transcript after answering with tappable vocabulary.
- Reading Speed Lab: practice or timed (90 s/question), time per question, words per minute, Coach strategy tips by question type.
- Full Gap Radar hub: reading 8 + listening 8 adaptive items (+2 only if SD > 0.8) + writing + speaking, estimate ± SD per skill, weeks to target, “You’re X% of the way to 7”, radar chart.
- Boss Mocks: TEF or TCF, full (4 sections) or output-only; examiner persona as the boss; timed sections with transitions; writing/speaking run in the real editor/examiner with exam timing; peak-end debrief (best moment → one fix → next step); results update estimates with lower measurement SD; free learners need 2 scored attempts left.
- Readiness (§10.3) on Home and Plan: %, band, main blocker, forecast date to 80%.
- Ghost Run: redo any past writing, speaking or MCQ set; side-by-side deltas on 3–5 metrics and texts.
- Exam Fit Test (profile + TEF/TCF tastes → recommendation with reasons, sets goals.exam) and Booking Strategist (sitting window, retake fallback, validity, hours needed when the deadline is too close). Both with the informational disclaimer.
- Planner now schedules listening sets (ladder accent), reading sets (timed in the final 3 weeks) and mocks.
- 233 unit tests; browser suite (74 checks) covering diagnostics, Canada Ear, timed reading, Ghost Run, a full mock with section transitions, Exam Fit, Booking, admin bank/IRT and mobile widths.

## Module 7 — Squads, Motivation agent + push, Draw-Day events, Clip & Share (PRD M7)
- Squad matching job: same exam, exam dates within ±14 days, same level band, balanced squads of 4–6; otherwise “solo for now” (with the reason). Squad tab: shared Seven Meter (average of members who opt in), each member’s weakest-link bar, weekly squad mock challenge, members who practised today, opt-in level sharing, leave / block / report.
- Squad chat (realtime in production; polling in the preview) with the Community Moderator: abusive messages and personal contact details are hidden, pasted real exam content is held for review, reports hide the message and reach the staff queue. Kind sample replies in the preview.
- Push infrastructure: notification preferences, browser permission + `devices` registration, inbox with unread bell, system notification when allowed. Rules: quiet hours 21:30–08:00 local, at most 1 nudge a day, none after practice today, paused after 2 ignored nudges until the learner comes back.
- Motivation agent: Thompson-sampling bandit (§10.6) over 7 arms × 12 context buckets, 10% exploration floor, fractional rewards from a 24 h reward job (0.3 opened + 0.7 practice); reviewed en/fr copy with a tone linter (no loss framing, urgency or guilt).
- Draw-Day events: adding a French-category draw in /admin/draws notifies eligible Express Entry learners — Home banner, cut-off vs your CRS (and with NCLC 7 × 4), a 15-minute timed challenge mission kept across re-plans, and a fresh-start bonus rest day.
- Clip & Share: share card PNG after a speaking result (score, task, the learner’s best error-free sentence, @niveau7), explicit opt-in, optional first name, download or native share; waveform video marked for phase 2.
- Weekly reset: Monday summary (effort, qualified days, days active, meter movement, this week’s focus and share).
- A/B experiment “squad vs solo” (stable hash assignment, exposure event) and admin Community page: moderation queue + playground, bandit posteriors per bucket, nudge log, reward job, simulator, experiment config.
- 261 unit tests (bandit convergence, tone linter, quiet hours by timezone, caps and pauses, matching, moderation, weekly summary, bonus rest, experiments, share sentence, draw trigger); browser suite with 53 checks.

## Module 8 — Canada Life, Shadow Studio, L1 Coach, realtime voice flag (PRD M8)
- Canada Life season 1: 8 episodes across Moncton, Montréal, Ottawa and Sudbury. Episodes 1–4 are fully written; 5–8 are outlines. They sit behind the `story_s1` flag. Each live episode is an episode-graph JSON (scene / choice / task / end). It embeds 2–3 real exam tasks: listening clips, writing via the X-Ray editor, and speaking via Examiner Twin with story personas. Each one ends on a cliffhanger plus a next-episode teaser.
- Story Director runtime with character memory: choices remember facts and change bonds, and later lines follow memory (`when`). Lines support `{{name}}` and `{{mem.key}}`. Unlocks come from completed missions (the previous episode plus 2 missions), never payment.
- Story hub: animated season map, episode cards and a Continue button. Player: intro, scenes with EN toggle, choices, in-story tasks with "Skip task", memory panel, cliffhanger, finish screen with the teaser. Tracks episode_started and episode_completed.
- /admin/story: episode list, BFS graph view, node inspector, live JSON editor and validator. The validator checks refs, reachability, loops, 2–3 tasks per path, templates and the teaser. Admins can save a draft (versioned), go live only when validation is clean, and toggle the flag.
- Shadow Studio: studio sentences, completed-story lines and exam clips. Learners hear a model voice (0.8–1×), then record (only with voice consent) or type. Results: word alignment (ok / changed / missed), an accuracy ring, the 2 weakest sounds (nasal vowels, /ʁ/, liaison, u vs ou, closed é) with tips and the words to practise, pace and wpm, retry, and a sound profile. Labelled as a preview: acoustic phoneme scoring arrives with the speech provider.
- L1 Coach: hand-written glossaries (14 grammar terms + 5 sound tips) for hi, pa, ur, tl, zh, ar, fa, es and pt, with RTL support. The L1 tip appears in Shadow Studio and L1 grammar terms appear under the Top Fix in writing and speaking results. Entries are badged "draft · native review pending" until approved in /admin/l1. The LLM quality eval is honestly shown as "not run" until the Model Gateway exists.
- Realtime voice provider behind the `realtime_voice` flag: sessions record their provider and latency logs carry it. /admin/flags has the flag switches and a realtime A/B panel (p50/p90 by arm, plus a labelled simulation).
- Planner schedules Shadowing (8 min) and Story episode (15 min) missions; Train has Canada Life and Shadow Studio tiles.
- 281 unit tests (20 new); browser suite m8: 44 checks, no console errors.

## Module 9 — Certificates, Results Loop, Calibrator v1/v2, Results Wall, Human Review (PRD M9)
- Certificate upload (`/app/results/new`), about 2 minutes:
  - Learners drop in a photo or PDF, which is kept private (preview: IndexedDB on the device).
  - Scan-assisted prefill reads the PDF's own text layer (Flate or plain streams). It picks up exam, test date and the four scores, and prefers the TEF "ancien score" column.
  - Photos and scans are honestly reported as unreadable, so the learner types the scores. Nothing is guessed, and every prefilled field is flagged for the learner to check.
  - Live NCLC chips use the official tables; a TEF 0–699 score triggers a wrong-column warning, and future dates are blocked.
  - The learner chooses research consent, Results Wall opt-in and a thank-you (1 free month or a donation; the reward mode is set by an admin).
- Results Loop: each certificate is paired with the latest prediction per skill from the 14 days before the test. The learner sees "How close were we?". Tracks `certificate_uploaded` and `prediction_error`.
- `/app/results`: certificates with verification status, predicted vs actual, wall and research toggles, reward status and rejection reason.
- `/admin/certificates`: verification queue with document preview, raw scores → NCLC → prediction, prefill and upload-time info, Verify & apply reward, Reject with a reason, and reward settings. The free month extends or opens a Sprint entitlement.
- Calibrator (`lib/ml/calibrator.ts`):
  - v0 is the identity. v1 is weighted PAVA isotonic regression on gold marks. v2 adds verified certificate pairs and per-L1 offsets (n ≥ 20 and |bias| > 0.3).
  - The CI comes from the residual SD per level bin (±1.28 SD).
  - Metrics are cross-validated (5-fold, or leave-one-out for small n) and include the readiness ECE.
  - Promotion is blocked unless every gate passes; this includes a minimum of 30 pairs, and simulated data can never be promoted.
- `/admin/models`:
  - Fit v1 / v2 / simulated pilot, then candidate → shadow → active, with retire.
  - Shows the gates table, identity-vs-calibrated comparison, within-1, bias and offset by L1, and the isotonic curve chart.
  - The shadow log records active vs shadow on every new score. The scoring pipeline applies the active calibrator and logs the shadow one (`raw_overall` kept).
- Public `/accuracy` report: within ±1 by skill vs examiners (n, MAE, model), predictions vs real results, readiness ECE, by first language, an honest limitations section and a small-n "beta" label. It is generated from `/admin/models`.
- Public `/results` Results Wall: verified, opted-in, anonymised stories ("Speaking 5.8 → 7 in 9 weeks · Hindi speaker · TEF"), with an empty state that shows an example card labelled as an example.
- Human Examiner Review marketplace:
  - Learners book a review of a finished Boss Mock at the admin-set price (preview checkout, no card data) and choose gold-set consent.
  - The review is auto-assigned to the least-loaded examiner; `/admin/reviews` handles reassignment, price, turnaround and open/closed.
  - The examiner marks blind in `/examiner/reviews/[id]` with rubric criteria and comments.
  - The learner sees the examiner's marks beside the AI result, with an agreement badge. With consent, the samples join the gold set.
- Nav "Accuracy" link, footer links to the Accuracy report and Results Wall, Me → Your results / Examiner reviews, Boss Mock → "Get a certified examiner's view". The admin sidebar now scrolls.
- 296 unit tests (15 new). Browser suite m9 passes with no console errors.

## Module 10 — B2B Console, Duels, Theme Radar, billing completion, hardening, launch (PRD M10)
- **B2B console (`/b2b`, role b2b_admin):** white-label org (name, brand colour with automatic text contrast + warning below 4.5:1, logo), seats with usage bar, magic-link invites (create/copy/revoke, seat limit), cohort dashboard (Seven Meter per client, readiness ring, activity, weakest skill, “need attention” / “ready” filters), client detail, printable white-label PDF progress report, draft seat invoices (Stripe Billing in production). Every field respects the learner’s consent scope (levels · readiness · activity · writing samples; samples off by default) — enforced again by RLS on `org_id` in production.
- **Learner side:** `/join/[token]` invite page with consent toggles before joining; Me → “Your consultant” to change scopes or leave.
- **Examiner Duels (`/app/duels`):** weekly prompt per level league (Bronze → Diamond), spoken (consent) or typed answer, AI score + peer votes with the peer share ramped to a hard 30% cap, anonymous pairwise judging (never your own answer), 4-week seasons with promotion/relegation zones (ranked by average points per round), report → moderation queue; preview opponents are labelled sample learners.
- **Theme Radar (`/app/theme-radar`):** structured post-exam report (exam, date, task type, topic area, difficulty); free text screened live and server-side — a note that quotes the exam sets the whole report aside and is not stored. Weekly decayed weights (half-life 4 weeks + Laplace prior) bias Content Studio generation (80% radar, 20% uniform floor); `/admin/arena` shows weights, trends, task types, bias toggle and duel moderation.
- **Billing completion:** pass guarantee (Exam Pack + ≥ 80% plan completion + ≥ 2 Boss Mocks + verified official result below target → 12 free weeks, one claim) with a progress card on the billing page; regional pricing (CAD / INR, purchasing-power placeholders) on pricing, paywall and billing.
- **Hardening:** data export (ZIP: data.json + recordings + certificates, never the session token) and delete-account (typed confirmation; hard delete ≤ 30 days); in-app “Help & feedback” → `/admin/feedback` support inbox; DLQ/backlog/failure-rate alert rules on the admin overview, `/admin/launch` and the public `/status` page; in-browser load test of 100 concurrent scoring submissions + `scripts/loadtest.k6.js` for production; axe-core WCAG A/AA audit — 0 violations on 33 screens after fixes; architecture rule tests (screens never import Supabase or the mock, no secrets in client code, page export contract, Web-standard route handlers).
- **Launch:** `/admin/launch` Appendix E checklist with honest statuses (done / pending / blocked on production accounts); public `/privacy` (Law 25, privacy-officer section), `/terms`, `/ai-disclosure` (EN/FR, marked draft for legal review); docs: on-call runbook, Law 25 PIA checklist, vendors & DPAs, RLS/storage test plan, accessibility audit, store listing + phone screenshots.
- 316 unit tests (20 new). Browser suite m10 passes with no console errors.

## Supabase backend (SB1–SB4)
- 9 migrations applied to the live project: 63 tables with RLS (160 policies), column-level grants on profiles, certificate
  verification guard, consent-scoped B2B cohort RPC, 5 private/public storage buckets with folder-owner policies, pgmq queues + DLQs,
  nightly account purge (pg_cron), feature flags and settings, staff-only `infra_report()`.
- Security/performance advisors: function EXECUTE hardened, one permissive policy per role and action.
- RLS test suite (45 checks) passes live and rolls back.
- Seed generated from the front-end content modules (60 micro-skills, 4 rubrics, 10 blueprints, 28 stimuli, 107 items, 8 episodes).
- App: real sign-in (email code + magic link, Google via PKCE, /auth/callback), profile, consents, goals, draws, leads, analytics
  events, support inbox and account deletion on Supabase; other features keep working on the per-user mock.
- /admin/backend: live tables/RLS/policies/accounts/buckets, copy-ready Google OAuth values. docs/SUPABASE.md guide.
- Honest hosting copy: preview data is in US East; Canadian region before commercial launch.

## Onboarding v2 + plain language (team meetings 24–25 Nov 2026)
- Onboarding: one-line welcome ("your level · when to book · shortest way to PR"), goals ordered Express Entry → Work permit
  extension (new) → Citizenship with the rest as chips, exam **month** picker, shorter questions, no English CLB input,
  quick **level check** (A1 → B2, stops when it gets too hard, "I'm starting from zero" option), "Preparing your plan" screen.
- Level check seeds starting estimates so beginners start at their real level; the full level test stays available.
- Home: goal card at the top — target, exam month, hours done this week vs goal.
- Plain names everywhere a learner looks (Level test, Repeat mistakes, Practice exam, Beat your score, Pronunciation…);
  compact Practice page; shorter intro copy; in-app disclaimer no longer opens another tab.
- Plan: realistic time-to-target forecasts (fixes "speaking: 3 weeks to 7").
- Speaking: voice-first, typing only as a fallback. Listening: natural voices per speaker, no pitch-shifted "male" voice.
- Pricing: ₹2,500 a month, ₹6,499 for 12 weeks. Migration 0010 (WORK_PERMIT goal, `placement` source, INR prices). 325 tests.

## AI scoring and examiner (Google Gemini)
- Model Gateway: `/api/ai/writing`, `/api/ai/speaking`, `/api/ai/examiner`, `/api/ai/status` — Web-standard route handlers,
  Supabase-JWT auth, per-learner daily quota (`ai_quota_take`, migration 0011), model fallback chain with cooldown.
- Writing: real AI grading on the four TEF/TCF criteria, exact-quote highlights, one top fix, minimal rewrite, summary in the
  learner's first language. Rule scorer kept as second grader; range widens when they disagree.
- Speaking: the AI examiner reacts to what the learner said while the exam engine keeps the task format; AI feedback from the
  transcript with "say it better" and tap-to-replay moments; fluency from timing, pronunciation not claimed.
- Scoring runs in the background; if the AI is busy for 60 s the clearly labelled preview score is used.
- /admin/backend shows AI status; AI disclosure page and vendor list updated. 330 tests.

## Sound-based pronunciation (Lingolix)
- Pronunciation feature: recordings are scored from the audio, syllable by syllable (accuracy, completeness, expected vs heard IPA);
  the sound profile (nasal vowels, French R, liaison, u/ou, é) now reflects real sound scores. Works without browser speech
  recognition. Falls back to transcript scoring when typed or unavailable.
- `/api/speech/pronunciation` (JWT, 15/day quota, ≤ 2 MB / 60 s, audio never stored), migration 0012, AI disclosure + vendors updated.

## Team changes (26 Nov meeting)
- Landing headline: "Your shortest path to NCLC 7. Your path to Canadian PR."
- Onboarding: no exam-date question (asked at the top of the dashboard instead), no CRS points step; "Build my path" goes
  straight to the dashboard.
- Quick level check: 6 questions, a 7th only for strong learners (> 4 right), never more than 7; shows A1/A2/B1/B2.
- Dashboard: "Your current stage: A2 · NCLC 7 in about N weeks at your weekly hours".
- Level-matched practice: new A1/A2 listening and reading items, easier writing prompts, speaking scenarios and pronunciation
  sentences; every feature picks content at the learner's level (never more than one level above); gentler examiner for beginners.
- Pronunciation: strict sound-based scoring — reading the wrong sentence scores ~0%, words never look better than their syllables.


## Brand — Parlé 7 (29 Nov)
- Renamed Niveau 7 → Parlé 7. Official logo traced to SVG (icon, wordmark, reversed), favicon set from the brand favicon.
- Brand tokens (French Blue, Signal Red, Ink Navy, white) and Quicksand across the whole app; accessible red split for small text.
- Landing rebuilt minimal: very bold "The shortest path to Canadian PR. / The shortest path to your NCLC 7.", one red CTA, three steps, footer.
  Removed marquee, weakest-link demo, method bento, examiner showcase, principles, exams, FAQ and final CTA.
- Removed AI-template decoration app-wide: 97 blur blobs, aurora, grain, grid lines, gradients/glows, italic accent phrases. Share card uses the brand.
- Sign-in panel simplified (headline + red bar, no fake meter). UI/UX Pro Max + frontend-design skills committed in `.claude/skills/`.

## Payments — Stripe Premium (29 Nov)
- One plan, Premium $29 CAD/month (auto-renewing). Free forever: writing, listening, score tools; one 60-minute free try of each
  Premium feature, then the Premium screen. Premium AI routes refuse free users server-side (402).
- Stripe Checkout (card, Apple Pay, Link), customer portal (card, invoices, cancel at period end), invoices with hosted links,
  Stripe Tax wired but off until registrations exist.
- Webhook with signature check, once-only event claims, objects re-fetched from Stripe, atomic SQL provisioning, refunds,
  disputes, failed-payment grace (7 days), reconciliation cron, notification outbox for future emails.
- New tables: billing_customers, billing_checkout_attempts, billing_subscriptions, billing_invoices, billing_payments,
  billing_refunds, billing_disputes, billing_entitlements, stripe_events, billing_notifications, feature_trials (all RLS).
- Tests: 80 SQL checks, 16 concurrency checks, unit tests, 55-check sandbox end-to-end run.

## 30 Nov — accuracy, profile, notifications, smoother sign-in
- Returning learners go straight to the dashboard (landing/sign-in no longer flash); Google returns that land on the home page
  finish signing in behind a loader.
- Dashboard: big streak, honest NCLC 7 progress bar (0% for new accounts), live weekly time, no fake "weakest", readiness only
  from measured skills. Plan: progress bars from real data, no strategy tools.
- Profile redesigned: exam + month + CRS calculator, required details, push switch, delete account at the bottom.
- Notifications: fresh welcome inbox, grouped by day, badge clears once read.

## 1 Dec 2026 — translations, invite squads, smoother sign-in
- Sign-in stays put: the Vercel address forwards to www.parle7.com so one sign-in covers the site; a network hiccup no longer signs
  you out. Google + email only (Apple removed).
- No "Me" tab: the profile opens from your account card / avatar. Notifications are read in place and never navigate away.
- "Translate to English" under every practice question (listening, reading, writing, speaking + examiner lines, opinion practice,
  repeat mistakes, pronunciation, story questions). 5 free translations, unlimited with Premium; then a clear Premium page.
- Premium page explains why you're there (feature, free hour over, translations used up) and shows $29 CAD/month + what's included.
- Squads: create one with Premium, copy the invite link, up to 8 people; live leaderboard of level, best skill, minutes today/this
  week and streak. Free learners see a labelled example squad. Join page at /squad/<token> with sign-in hand-off.
- Tests: 394 unit (translate helpers, leaderboard ranking, billing route map), SQL checks for translate quota and squad RLS,
  browser suites m2–m10 + dec1 (43 checks) green, axe clean on the new screens.

## 1 Dec 2026 — Admin Control Center
- New staff console at /admin: platform overview (users, DAU/WAU/MAU, Premium vs free, revenue + MRR with test-mode labelling,
  conversion, cancellations, learning hours, exams, retention) with date filters and charts; Users table (search, 9 filters, sort,
  pagination); full user profile (personal, learning activity with calendar + timeline, daily report, examinations, behaviour with a
  transparent engagement level, progress, subscription incl. Stripe links, account actions); Learning analytics (modules, completions,
  streaks, weekly retention cohorts, CSV export); Examinations; Subscriptions; Premium access by e-mail; Notifications; Administrators
  (roles + permission matrix); Audit logs (filters, details); Settings; admin profile; global user search.
- Real tracking: server-clamped activity heartbeats per module, finished-practice scores, level history, app opens.
- Complimentary Premium grant/revoke (separate from Stripe), suspension/deactivation with backend enforcement and Auth bans,
  restore, permanent deletion with retention of financial records, append-only audit log, admin notifications.
- Tests: SQL admin suite (63), unit (admin maths), live-database browser runs (46 checks), axe clean on all admin pages.
