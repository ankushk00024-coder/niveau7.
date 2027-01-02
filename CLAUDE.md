# Parlé 7 (formerly Niveau 7) — working notes for Claude Code

## Source of truth
docs/PRD.md (the PRD). Build one module at a time. Front end (M1–M10) done; **Supabase is live** (project `hzlwwryahcwkvwvbqbba`, see docs/SUPABASE.md) — auth + core data on Supabase, other features on the mock until migrated.

## Commands
pnpm i · pnpm dev (web on :3000) · pnpm build · pnpm typecheck · pnpm -F web test · pnpm -F web evals --suite writing · pnpm -F web seed:gen (→ supabase/seed.sql)

## Layout
- `apps/web` — Next.js 15 (App Router), Tailwind v4, `motion` for animation, lucide icons.
  - **Two root layouts** (docs/SEO.md): `app/(site)/…` = English public pages + the whole app (`lang="en-CA"`); `app/(fr)/fr/…` = French
    public pages (`lang="fr-CA"`); `app/global-not-found.tsx` for unmatched URLs. Paths below under `app/` live in `app/(site)/`.
  - Public pages: bodies in `components/marketing/pages/*`, thin EN + FR route files wrapped in `components/seo/PublicPage`; registry
    `lib/routes.ts`, metadata `lib/seo.ts` + `lib/seo-pages.ts`, JSON-LD `lib/schema.ts`, guides `lib/content/guides.ts`, llms.txt `lib/content/llms.ts`
  - `app/(marketing)/page.tsx` — landing page
  - `app/sign-in` — email OTP / magic link + Google + Apple
  - `app/app/*` — learner shell: Home, Train, Plan, Squad, Me
  - `app/admin/*` — Admin Control Center (docs/ADMIN.md): Overview, Users (+ `users/[id]` profile with 8 tabs), Learning analytics,
    Examinations, Subscriptions, Premium access, Notifications, Administrators, Audit logs, Settings, Profile; content & AI tools
    (old overview → `/admin/ops`). `components/admin/control/*` (context/RequirePerm, ui kit, SVG charts, action dialogs, UserProfile),
    `lib/admin/*` (types, module map, activity/engagement maths, formatting, CSV, server helpers), `lib/data/admin-supabase.ts`,
    `app/api/admin/account` (ban sync + permanent deletion with the secret key), `components/app/AccountBlocked.tsx`
  - `lib/data/source.ts` — the `DataSource` interface every screen uses
  - `lib/data/mock.ts` — in-browser mock (localStorage). Swap for Supabase in `lib/data/index.ts`
  - `lib/types.ts` — front-end mirror of PRD §7 tables
  - `lib/i18n.tsx` — EN/FR, `t({ en, fr })` inline strings
  - `lib/core/readiness.ts` — PRD §10.2–10.3 maths for previews
  - `lib/core/nclc.ts`, `crs.ts`, `rules.ts` — PRD §10.7 conversion tables, CRS-French impact, exam rules (tested in `core.test.ts`)
  - `lib/goals.ts` — goal defaults, labels, exam options; `lib/useGoal.ts` — active-goal hook
  - `app/onboarding` — 9–10 step onboarding (CRS "aha" step only for Express Entry)
  - `app/(marketing)/crs-calculator` — public calculator + lead capture
  - `app/app/tools/*` — CRS Impact Panel, Score Translator; `app/admin/draws` — draws CRUD
  - `lib/writing/` — blueprints, rubric skeletons, seed prompts (`content.ts`), PREVIEW scorer (`scorer.ts`),
    word diff, gold-set seed texts. `lib/ml/` — QWK/within-1/MAE/ECE/bias + gates, §10.2 level update
  - `lib/data/mock-writing.ts` — attempts (simulated realtime: queued → processing → scored), level
    estimates, content queue + Content Studio sim, rubrics, gold set, evals. `lib/useAttempt.ts` polls.
  - `app/app/write`, `app/app/attempts/[id]`, `app/app/diagnostic/writing` — Writing X-Ray + Gap Radar (writing)
  - `app/examiner` — blind gold-set marking; `app/admin/{content,gold,rubrics,evals}` — staff tools
  - `scripts/evals.ts` — evals CLI
  - `lib/speaking/` — blueprints/rubrics/personas/voices/scenarios (`content.ts`), PREVIEW examiner engine
    (`examiner.ts`), PREVIEW speaking scorer (`scorer.ts`), IndexedDB recordings (`audio-store.ts`),
    browser TTS (`tts.ts`), mic/VAD/Web Speech hook (`useRecorder.ts`). `lib/ml/speech.ts` — signal layer.
  - `lib/data/mock-speaking.ts` — sessions, turns (simulated latency), redo, complete/abandon, latency logs
  - `app/app/speak/*`, `app/app/diagnostic/speaking` — Examiner Twin + Confidence Mode; `app/admin/speaking`
  - `components/speaking/` — Avatar (illustrated), Waveform, SpeakingFlow (setup/prep), Conversation, result
  - `lib/ml/{bkt,forecast,fsrs}.ts` — BKT §10.1, log-curve forecaster §10.5, FSRS (ts-fsrs) wrappers
  - `lib/core/microskills.ts` — 60 micro-skills, criterion/error → micro-skill maps
  - `lib/plan/planner.ts` (allocation ∝ gap²×urgency, rest days, mock cadence) + `orchestrator.ts` (next activity)
  - `lib/engage/` — streak rules, Error Genome drills, Argument Armour drills + scorer
  - `lib/data/mock-plan.ts` — plan, missions, ledger, genome cards, skill states, level history, billing
  - `components/plan/MissionCard.tsx`, `components/billing/Paywall.tsx`
  - `app/app/{plan,streak,genome,armour,billing}`, `app/(marketing)/pricing`
  - `lib/ml/irt.ts` — Rasch IRT (EAP θ, max-information selection, JMLE refit n ≥ 30, pilot simulator)
  - `lib/mcq/` — seed item bank (`bank.ts`, original texts, levels 4–10, 5 accents), adaptive set engine +
    Coach tips (`engine.ts`), Content Studio MCQ preview generator + QA checks (`generator.ts`)
  - `lib/core/readiness.ts` (+ readinessDetail, weeks-to-80%), `booking.ts`, `examfit.ts`
  - `lib/listening/player.ts` — Canada Ear clip player (browser voices by accent, speed, café noise, human audio)
  - `lib/data/mock-mcq.ts` — sets, item bank/QA/IRT, Boss Mocks, readiness, Gap Radar status
  - `components/mcq/*` (SetRunner, SetResult, ClipPlayer, Transcript), `components/readiness/ReadinessCard`
  - `app/app/{listen,read,sets/[id],diagnostic,mock,ghost}`, `app/app/tools/{exam-fit,booking}`, `app/admin/items`
  - `lib/ml/bandit.ts` — §10.6 Thompson sampling (Beta per arm × bucket, 10% floor, fractional rewards)
  - `lib/engage/nudges.ts` — Motivation copy (en/fr) + tone linter, quiet hours, 1/day cap, pause after 2 ignored
  - `lib/engage/weekly.ts` — Monday weekly-reset summary; `lib/social/matching.ts` — squad matching (exam, ±14 d, band, 4–6);
    `lib/social/moderation.ts` — Community Moderator rules; `lib/share/sentence.ts`; `lib/experiments.ts`; `lib/core/draws.ts`
  - `lib/data/mock-social.ts` — squads + chat, notifications/devices, bandit_state + reward job, draw-day events, weekly reset
  - `components/engage/*` (Notifications bell + MotivationRunner, NotificationSettings, DrawDayBanner, WeeklyReset),
    `components/squad/Leaderboard.tsx` + `lib/social/leaderboard.ts`, `app/squad/[token]` (invite landing), `lib/data/mock-community.ts`
    (squad + translation preview, `squadSnapshot`), `lib/ai/{translate,translate-server}.ts`, `app/app/premium` (offer by reason),
    `components/share/ShareCard.tsx`; `app/app/{squad,notifications,draw/[id]}`, `app/admin/community`
  - `lib/story/{season1,director}.ts` — Canada Life S1 episode graphs + Story Director (memory, validation, unlocks);
    `lib/shadow/phonemes.ts` — Shadow Studio sound tagging, word alignment, scoring; `lib/coach/glossaries.ts` — 9 L1
    glossaries; `lib/flags.ts` — feature flags; `lib/speaking/voice-provider.ts` — turn-based vs realtime provider
  - `lib/data/mock-story.ts` — episodes, progress, memory, editor saves, shadow results, glossary reviews, flags
  - `app/app/{story,story/[id],shadow}`, `components/story/*`, `components/coach/L1Hint.tsx`, `app/admin/{story,l1,flags}`
  - `lib/ml/calibrator.ts` — §10.4 calibrator v0/v1 (isotonic PAVA)/v2 (+ certificates, per-L1 offsets), CV metrics,
    gates, promotion blockers, simulated pilot; `lib/trust/{results,ocr,cert-store}.ts` — Results Loop + wall story,
    certificate text-layer prefill, certificate files (IndexedDB); `lib/data/calib-runtime.ts` — active/shadow calibrator step
  - `lib/data/mock-trust.ts` — certificates, verification + rewards, result pairs, model_versions, accuracy reports, wall, human reviews
  - `app/app/{results,results/new,reviews,reviews/[id]}`, `app/(marketing)/{accuracy,results}`, `app/admin/{certificates,models,reviews}`,
    `app/examiner/reviews/[id]`, `components/trust/bits.tsx`
  - `lib/b2b/cohort.ts` (consent redaction, cohort roll-up, seats, invites, invoices, brand contrast), `lib/duels/{league,content}.ts`
    (leagues, 4-week seasons, peer weight ≤ 30%, pairing), `lib/themes/radar.ts` (verbatim screen, decayed weights, biased pick),
    `lib/billing/guarantee.ts` (pass guarantee, CAD/INR), `lib/privacy/export.ts` (store-only ZIP), `lib/ops/alerts.ts` (alert rules, status)
  - `lib/data/{mock-b2b,mock-arena,mock-ops}.ts` — orgs/invites/clients/invoices; duels + theme reports; pricing, guarantee,
    export/delete, feedback, load test, launch checklist
  - `app/b2b/*` (B2BShell, cohort, clients/[id](+report), settings, billing), `app/join/[token]`, `app/app/{duels,theme-radar}`,
    `app/admin/{arena,feedback,launch}`, `app/(marketing)/{privacy,terms,ai-disclosure,status}`, `components/{b2b,support,privacy}/*`
  - `lib/ops/rules.test.ts` — architecture rules as tests; `scripts/loadtest.k6.js`; launch docs in `docs/{ops,privacy,security,a11y,store}`
  - `supabase/migrations/*` (0001–0009, applied live), `supabase/seed.sql` (generated from TS content), `supabase/tests/rls_test.sql` (45 checks)
  - `lib/supabase/client.ts` — browser client (public URL + publishable key only); `lib/data/supabase.ts` — hybrid DataSource
    (auth, profile, entitlement, goals, draws, leads, events, support, deletion, `infra_report`), rest delegates to the mock
    keyed to the real user id; `app/auth/callback` — OAuth/magic-link return; `app/admin/backend` — live backend portal + Google guide
  - `lib/placement/check.ts` — onboarding quick level check (6 questions A1→B1, 7th B2 only after > 4 right; result A1/A2/B1/B2);
    `components/onboarding/LevelCheck.tsx`; `data.applyPlacement` seeds wide-SD starting estimates (source `placement`)
  - `lib/ai/gemini.ts` — Model Gateway (server only): Gemini REST, model fallback chain + cooldown, JSON schema output;
    `lib/ai/auth.ts` — route guard (Supabase JWT check + `ai_quota_take` daily quota); `lib/ai/{writing,speaking}.ts` — shared
    result types + pure merge into Writing/SpeakingResult (AI grader 2/3 + rule grader 1/3); `lib/ai/writing-prompt.ts`
  - `app/api/ai/{writing,speaking,examiner,status}/route.ts` — AI grader/coach, examiner phrasing (engine picks the move, AI phrases it)
  - `lib/speech/acoustic.ts` — Lingolix per-syllable pronunciation → Pronunciation (Shadow) results (normalise + merge, tested);
    `app/api/speech/pronunciation/route.ts` — multipart audio proxy (JWT + `pronunciation` quota 15/day)
  - `lib/core/level.ts` — level matching (overallLevel, orderByLevel, pickIndexForLevel ≤ +1 NCLC, pressureForLevel); `data.getLearnerLevel`
  - `components/app/ExamMonthPrompt.tsx` — exam month asked at the top of the dashboard (snooze 7 days)
  - `lib/course/{content,engine}.ts` — "French from zero" (7 units × 4 lessons + 20-question checkpoint, exercises intro/choose/listen/
    match/build/type/speak, forgiving checks); `components/course/*` (CoursePath, LessonPlayer, Exercises, BasicsCard, sound);
    `app/app/basics/{page,[lesson],guide/[unit]}`; `lib/data/mock-basics.ts`
  - `lib/course/road.ts` — path "road" maths (curved segments, filled count, draw-in plan); `lib/core/beginner.ts` — beginner practice
    profile + A1 cap; `lib/data/course-store.ts` — device course copy, `n7.zeroStart`, `deviceProfile`; `components/course/BeginnerNote.tsx`
  - `components/review/ReviewPrompt.tsx` — rating pop-up (stars + suggestion; `openReview()` from the profile, `/app?review=1` from the e-mail);
    `app/admin/{ratings,beginners}` — Reviews & suggestions, French-from-zero progress; migration 20261203000100_reviews + `supabase/tests/reviews_test.sql`
  - `lib/engage/duo-streak.ts` — Duolingo-style daily streak (freezes, milestones, view, reminder copy); `components/streak/*`
    (Flame, WeekRow, calendar, Freezes, StreakReminders); `lib/push/webpush.ts` (VAPID + aes128gcm with Web Crypto) + `server/vapid.ts`;
    `app/api/push/key`, `app/api/streak/remind` (pg_cron → push + Brevo); `public/sw.js`
  - Vocabulary: `lib/vocab/{content,engine}.ts` (16 picture decks A1→B1, sessions learn/practice/review, FSRS grading, tested),
    `components/vocab/*`, `app/app/vocab/{page,[deck],session}`, `lib/data/mock-vocab.ts`; server `vocab_cards` + `vocab_sync/vocab_get` (migration 20261204000200)
  - Two plans: `lib/billing/plans-copy.ts`, `components/billing/{PlanCards,PlanCompare,PlanFaq}.tsx`, `app/app/plans`, `app/(marketing)/pricing`;
    migration 20261204000100 (`plan_rank`, `billing_tier`, daily free use, Pro-only features) + `supabase/tests/plans_test.sql` (12)
  - Pro: `lib/mock/full.ts` (TEF/TCF full lengths + timings, AI batch prompt/schema/QA `cleanBatch`, tested), `app/api/ai/mock-items` (quota `mock`, Pro only),
    `attachMockAi` in `lib/data/mock-mcq.ts`; PDF packs `app/app/pdfs`, `app/admin/pdfs`, `lib/data/mock-pdfs.ts`, private bucket `pdf-packs`
    (migration 20261204000300 + `supabase/tests/pdf_packs_test.sql`, 13 checks)
  - `app/globals.css` — design tokens (PRD §13 navy/red/teal/light, extended)
  - Billing (Stripe, see docs/billing.md): `lib/billing/{catalog,features,normalize,types,useBilling}.ts` (trusted $29 CAD plan, free vs
    Premium route map, pure Stripe → snapshot mappers, client hook); `lib/billing/server/{stripe,db,service,user,log}.ts` (pinned
    API 2026-11-18.endive, service-role RPCs, checkout/portal/webhook/sync/reconcile); `app/api/billing/{checkout,portal,webhook,sync,reconcile}`;
    `components/billing/{FeatureGate,Paywall}.tsx`; migrations 20261129000100–0500; `supabase/tests/billing_test.sql` (80) +
    `billing_concurrency.sh` (16); `scripts/stripe-setup.mjs` (product/price/portal/webhook, re-runnable)

## Rules
- Screens never call Supabase directly — only `data.*` from `lib/data`.
- Every UI string in EN + FR. Copy tone: honest, warm, no guilt.
- Respect `prefers-reduced-motion` (MotionConfig + CSS guard already in place).

## Built so far
- Module 1 (front end for PRD M0 + M1): landing page, auth screens, learner shell with empty states,
  profile/consents (GET/PATCH /me shape), admin agent-runs + queues with DLQ retry, 403 gate.
- Module 2 (PRD M2): onboarding → goal, CRS Impact Panel, Score Translator, public CRS calculator with
  lead capture, /admin/draws. 98 unit tests on conversion tables, CRS maths and exam rules.
- Module 3 (PRD M3): Writing X-Ray end to end (editor → scoring pipeline → result with CI, uncertain range,
  highlights, Top Fix, rewrite diff, drills), writing diagnostic feeding the Seven Meter, Examiner Portal,
  Content Studio review queue, gold-set admin, rubric editor, evals dashboard + CLI. 122 tests.
- Module 4 (PRD M4): Examiner Twin — 5 speaking formats, 6 illustrated personas × 3 accents, pressure 1–5,
  mic recording + VAD/push-to-talk + Web Speech transcript (typed fallback), browser TTS voice, signal
  layer, speaking scoring with tap-to-replay moments and "Say it better", Confidence Mode (no timer, redo,
  private no-score, suggested after 2 abandons), speaking diagnostic, latency + voices admin, speaking
  gold samples, audio retention purge. 139 tests.
- Module 5 (PRD M5): learner model (BKT, Bayesian level history, forecaster, FSRS genome cards), Planner +
  Orchestrator (missions, Continue, re-plan), Home + Plan rewrites, Mastery Streak (quality-gated, 2 rest
  days), Error Genome reviews, Argument Armour, Payments v1 (free 3 scored/week, Sprint/Exam Pack preview
  checkout, paywall, billing page, pricing page). 199 tests.
- Module 6 (PRD M6): item bank (37 listening + 35 reading original questions) with QA + Content Studio for MCQ,
  Rasch IRT (EAP, adaptive selection, JMLE refit), Canada Ear (accent ladder, speed, noise, one-play exam
  mode, tappable transcript), Reading Speed Lab (timed, wpm, Coach tips), full Gap Radar hub (SD ≤ 0.8
  stopping rule), Boss Mocks (TEF/TCF, full or output-only, timed sections, peak-end debrief), Readiness
  (Home/Plan, band, blocker, date to 80%), Ghost Run, Exam Fit Test, Booking Strategist. 233 tests.
- Module 7 (PRD M7): squad matching + Squad tab (shared Seven Meter, weekly mock challenge, moderated chat,
  report/block/leave, opt-in visibility), push prefs + device registration, Motivation agent (Thompson bandit,
  tone-linted en/fr copy, quiet hours, 1/day, pause after 2 ignored, 24 h reward job), Draw-Day events
  (banner, CRS explainer, 15-min challenge, bonus rest day), Clip & Share PNG card, weekly reset, squad-vs-solo
  experiment, admin Community page. 261 tests.
- Module 8 (PRD M8): Canada Life S1 (8 episodes, 1–4 live behind `story_s1`, graph JSON, Story Director memory,
  2–3 embedded exam tasks, cliffhanger + teaser, mission-based unlocks), /admin/story editor + validator, Shadow
  Studio (5 sound families, worst 2 with L1 tips, pace/wpm, retry), L1 Coach glossaries for 9 languages with review
  in /admin/l1, `realtime_voice` flag + A/B panel in /admin/flags. 281 tests.
- Module 9 (PRD M9): certificate upload (text-layer prefill, NCLC chips, consent, reward choice) + verification queue,
  Results Loop (14-day prediction pairs), Calibrator v1/v2 with CV gates, shadow mode and gated promotion (/admin/models),
  public /accuracy report, opt-in Results Wall (/results), Human Examiner Review marketplace (book → blind marking →
  side-by-side, gold-set consent). 296 tests.
- Module 10 (PRD M10): B2B console (white-label org, seats, magic-link invites, consent-scoped cohort dashboard, PDF progress
  report, draft invoices) + learner join/consent, Examiner Duels (leagues, 4-week seasons, AI + peer votes ≤ 30%, moderation),
  Theme Radar (themes/formats only, verbatim screen, decayed weights biasing Content Studio), pass guarantee + CAD/INR pricing,
  data export/delete, support inbox, alerts + /status, load test, axe audit (0 violations, 33 screens), legal pages, launch
  checklist + docs. 316 tests.

- Supabase (SB1–SB4): 9 migrations live (63 tables, all RLS, 160 policies, 5 buckets, 14 queues, purge cron), RLS suite 45/45,
  advisors clean except intentional notices, content seeded, auth + core data wired, /admin/backend portal, Google OAuth guide.

- Onboarding v2 (meeting notes 24–25 Nov): short copy, goals ordered Express Entry → Work permit → Citizenship (others as chips),
  exam month instead of date, no English CLB input, no outbound links in-app, quick level check + "preparing your plan" screen,
  Home goal card (target · exam month · hours this week), plain feature names, compact Practice page, voice-first speaking,
  natural listening voices, realistic forecaster, ₹2,500/month. 325 tests.

- AI (Gemini): Model Gateway routes, per-user daily quota (migration 0011), AI writing + speaking feedback with first-language
  summaries, AI-phrased examiner turns, background scoring with 60 s preview fallback, AI status on /admin/backend.
- Speech (Lingolix): sound-based per-syllable pronunciation scoring in the Pronunciation feature, IPA tap-to-see, quota 0012. 334 tests.

- Payments (29 Nov): Stripe Premium $29 CAD/month end to end — checkout, webhooks, subscriptions, invoices, refunds, disputes,
  portal, reconciliation cron, free vs Premium gating with one free try, paywall/pricing/billing pages, terms + privacy. 375 tests.

- Team changes 26 Nov: NCLC 7 / Canadian PR headline, onboarding without exam date or CRS step (9 steps, straight to the dashboard),
  6–7 question level check, current CEFR stage + weeks to NCLC 7 on the dashboard, A1/A2 content + level-matched pickers in
  writing/speaking/pronunciation/listening/reading, strict pronunciation scoring. 343 tests.

## Decisions log
- 2026-11-23: Learner UI built as a responsive Next.js web app first (PRD ADR-1 says Expo). Components
  are plain React + Tailwind so they can be ported to Expo/NativeWind later if needed.
- 2026-11-23: All data behind `DataSource`; mock until Supabase is connected.
- 2026-11-23: Draw cut-offs in the mock are placeholder sample rows; real values come from /admin/draws.
- 2026-11-23: `goals.french_estimate` added (front end) to keep the learner's self-reported French level
  until the Gap Radar exists. Add the column in the M2 migration.
- 2026-11-24: Until the Model Gateway exists, writing is scored by a deterministic rule-based PREVIEW
  scorer (`lib/writing/scorer.ts`, model_version `preview-rules-v0`) with the same pipeline shape
  (3 graders → judge median → calibrator v0 → coach). The UI labels it "Preview scoring (simulated)".
  It never fabricates first-language text; `summary_l1` stays null until the real Coach agent runs.
- 2026-11-24: Blind marking hides both the AI score and the writer's L1. Samples with examiner gaps > 1
  level are excluded from evals until adjudicated.

- 2026-11-24: Speaking preview runs fully in the browser: examiner = deterministic rule engine with the PRD
  output contract; voice = browser speechSynthesis; STT = Web Speech API where available, else the learner
  confirms the transcript by typing; recordings in IndexedDB (purged by retention days). Pronunciation
  scoring is not simulated — it arrives with the speech provider. Typed practice needs no voice consent;
  the mic is never offered without it.

- 2026-11-24: Payments are PREVIEW only: checkout sets the entitlement locally and collects no card data.
  CAD prices are placeholders until the store/Stripe products exist. Diagnostics and private Confidence
  Mode never count against the free allowance.
- 2026-11-24: The planner only schedules mission types whose module exists (listening/reading/mock in M6,
  shadowing/story in M8) — see AVAILABLE_TYPES in mock-plan.ts.

- 2026-11-24: θ → NCLC v0 linear map NCLC = 7 + 1.25·θ (b from level_target the same way) until mocks
  calibrate it. Item b is refit (JMLE, anchored) only once an item has ≥ 30 responses.
- 2026-11-24: Gap Radar MCQ parts are 8 items; if SD > 0.8 after 8, up to 2 more items are asked (PRD AC:
  SD ≤ 0.8). First writing/speaking diagnostic combines σ₀ = 1.0 with the measurement.
- 2026-11-24: Mock listening/reading sections use 12 items with proportional time until the bank reaches
  exam length (labelled in the UI). Mocks need 2 scored attempts of allowance for free users.
  Mock results update estimates with measurement SD × 0.75.
- 2026-11-24: Listening/reading practice is free and unlimited (no AI cost). Preview audio = browser
  French voices by accent; human recordings can be uploaded per stimulus in /admin/items.
- 2026-11-24: Booking Strategist results delay and seat lead time are learner inputs (defaults 4 and 3
  weeks) — we don’t claim centre-specific numbers.

- 2026-11-24: Preview squadmates are SAMPLE learners generated around the learner’s exam window (labelled in
  the UI); real matching runs as the `squad_match` job over real candidates. Matching delay simulated (3.5 s).
- 2026-11-24: Nudges run when the app opens (stand-in for the `motivation_send` job) and are always in the inbox;
  a system notification is shown only after the learner grants permission (devices row). Real push = Expo +
  Web Push via a service worker. The 24 h reward job is approximated from the daily effort ledger.
- 2026-11-24: A learner who has practised today gets no nudge. Draw-day pushes obey the same caps.
- 2026-11-24: Squad-vs-solo assignment = FNV-1a hash of user id (mirrors PostHog flag `squad_vs_solo`).

- 2026-11-25: Story scenes are hand-written (no LLM at runtime yet); the Story Director agent will add in-character
  replies later. Story speaking/writing tasks reuse Examiner Twin and X-Ray and count against the free allowance
  like any scored task — "Skip task" is always available so the story never blocks.
- 2026-11-25: Shadow Studio scores from the recogniser transcript (word alignment + sound tagging), not acoustics,
  and says so. When anything is missed it always shows the 2 weakest sounds (PRD AC).
- 2026-11-25: L1 glossary text is hand-written and labelled "draft · native review pending" until a reviewer approves
  it in /admin/l1. Flags live in localStorage (`n7.flags`) until PostHog flags are wired.

- 2026-11-25: Certificate prefill reads only the document's own text layer until the Model Gateway's vision model
  exists; photos/scans are never guessed — the learner types the scores. Every prefilled field must be confirmed.
- 2026-11-25: Calibrator metrics are cross-validated (5-fold; leave-one-out under 10 pairs). Promotion needs every
  evaluable gate to pass plus n ≥ 30 pairs; per-L1 offsets only for groups with n ≥ 20. Simulated pilots are shadow-only.
- 2026-11-25: The scoring pipeline keeps `raw_overall` (judge consensus) so gold samples and refits use raw scores,
  never already-calibrated ones. v0 (identity) stays active until a real candidate passes the gates.
- 2026-11-25: Rewards and review payments are PREVIEW (no money moves, no card data). The review price ($39 CAD) and
  donation ($10, partner charity to be chosen) are placeholder admin settings.
- 2026-11-25: Results Wall shows only verified, opted-in certificates; no names. Its empty state shows one card
  clearly labelled "Example".

- 2026-11-25: B2B consent scopes default to levels/readiness/activity on, writing samples off; recordings, messages,
  payments and first language are never shared. Preview sample clients/duel opponents/theme reports are labelled.
- 2026-11-25: Duel score = (1 − w)·AI + w·peer, w = 0.3·min(1, votes/10); tables rank by average points per round.
- 2026-11-25: A Theme Radar note that looks like a verbatim question rejects the whole report and the note is not stored.
- 2026-11-25: Regional prices (CAD/INR), seat price ($15) and the guarantee extension (12 weeks) are placeholders.
- 2026-11-25: Launch items that need production accounts (Supabase RLS suite/PITR, Stripe/RevenueCat live, PostHog)
  are shown as "blocked" on /admin/launch rather than marked done.

- 2026-11-25: Supabase project is in us-east-1 for the preview; UI/privacy copy says so. Move to ca-central-1 before commercial launch.
- 2026-11-25: Hybrid data layer — features not yet migrated stay in localStorage keyed to the Supabase user id; a different user on
  the same browser clears `n7.mock.*`. Paid tier comes from DB `entitlements`; until Stripe webhooks exist the PREVIEW checkout applies.
- 2026-11-25: Auth uses PKCE; email sends a magic link + 6-digit code (template needs `{{ .Token }}`). Apple stays off until an
  Apple developer account exists. Staff roles are granted only via `admin_set_role` / SQL — never self-assigned.

- 2026-11-26: Plain feature names in the learner UI (team decision): Gap Radar → Level test, Seven Meter → Your level,
  Error Genome → Repeat mistakes, Argument Armour → Opinion practice, Ghost Run → Beat your score, Boss Mock → Practice exam,
  Canada Ear/Reading Speed Lab → Listening/Reading practice, Shadow Studio → Pronunciation, Confidence Mode → Calm practice,
  Theme Radar → Exam topics. Code identifiers and routes keep their old names. Staff console keeps the internal names.
- 2026-11-26: Exams are booked by month: `goals.exam_date` stores the 1st of the month and the UI shows "May 2027".
- 2026-11-26: Forecaster prior = population study-hours curve (A2 ≈ 180 h, B1 ≈ 340 h, B2/NCLC 7 ≈ 600 h; exam practice counts
  1.5×; a skill moves with half the weekly hours plus twice its share). The old log prior made near-target skills look
  "3 weeks away". The learner's own fitted curve still wins once there are ≥ 3 history points.
- 2026-11-26: CRS maths assume an English test with CLB 5+ (users know IELTS bands, not CLB); the panel says so.
- 2026-11-26: Speaking is voice-first; typing is a fallback link. Browser voices: real male/female names only, novelty voices
  excluded, pitch never shifted (pitch-shifted voices caused the "cracking" male speaker).
- 2026-11-26: INR prices ₹2,500/month and ₹6,499 per 12 weeks (placeholders until Stripe products exist).

- 2026-11-26: Model Gateway = Google Gemini (key `GEMINI_API_KEY`, server-only, Vercel sensitive). Free-tier keys hit 503/429 on big
  models, so calls walk `GEMINI_MODELS` (default 3.8-flash → 3.5-flash → lite models) with a 4-min cooldown per failing model;
  examiner turns use lite models only (fast) with a 7 s client cap, else the engine's own line. APMix key (`AI_API_KEY`) is
  stored but unused (free plan has no models).
- 2026-11-26: AI scoring merges with the rule scorer (AI 2/3, rules 1/3); disagreement widens the range. Results say "AI scoring ·
  not yet examiner-checked" until the calibrator gates pass. Speaking AI reads the transcript only: fluency stays with the
  signal layer and pronunciation is never claimed. Only the 14 known error types feed the Error Genome; OTHER is highlight-only.
- 2026-11-26: AI routes require the learner's Supabase JWT and take `ai_quota_take` (20 writing / 20 speaking / 300 examiner per day).
  Before launch: move Gemini to a paid tier (free-tier data may be used by Google) and sign the DPA.

- 2026-11-26: Pronunciation feature scores recordings by sound via Lingolix (`LINGOLIX_API_KEY`, server-only; free tier = 15 audio
  minutes/month for the whole app → 15 checks per learner per day). Word status, accuracy and the sound profile come from the
  audio; transcript scoring stays the fallback (typed answers, quota/outage). Browsers without speech recognition no longer need
  to type. Lingolix scores standard French, not Québécois specifically. Speaking-practice answers are not sent (quota).
  Local testing note: the container needs NODE_USE_ENV_PROXY=1 for server-side fetch to non-Google hosts.

- 2026-11-27: Onboarding no longer asks the exam month or shows the CRS points screen; the month is asked at the top of the
  dashboard ("Not sure yet" snoozes a week) and the CRS panel lives in Tools. "Build my path" goes straight to /app.
- 2026-11-27: Level check = 6 questions (A1, A1, A2, A2, B1, B1); a 7th (B2) only after > 4 right; never more than 7.
  NCLC start by right answers: 0→1.5, 1→2, 2→3, 3→4, 4→5, 5→6, 6→6.5; with the 7th right → 7 (7.5 if all 7).
- 2026-11-27: Level matching: content is served closest to the learner's overall level (mean of skills, else the level check) and
  never more than 1 NCLC above it; strong learners get hard content. MCQ adapts via IRT from the same starting level.
- 2026-11-27: Pronunciation is strict: sentence score = Lingolix accuracy × completeness; a word can't score above its syllables;
  when the sentence score is < 35% no word exceeds 2× it; word chips follow the sound, not the recogniser.

- 2026-11-29: Rebrand to **Parlé 7** (brand identity sheet v1.0). Tokens: French Blue #002654 (`ink-900`), Signal Red #F91D27
  (`maple-400`, fills/large text only; small red text uses `maple` #D3121C for contrast), Ink Navy #0A1A50 (`ink`), white. Quicksand
  (Bold headlines/UI, Regular body) everywhere. Logo/wordmark are traced vectors in `lib/brand/artwork.ts` (`components/brand/Logo.tsx`);
  never retype the wordmark. Favicon from the brand favicon (`app/icon.svg`, `favicon.ico`, `apple-icon.png`).
- 2026-11-29: Anti-"AI look" rules (frontend-design + UI/UX Pro Max skills in `.claude/skills/`): no gradients, glows, blur blobs, grain,
  aurora or italic one-phrase accents; no ALL-CAPS eyebrows; no "→" on buttons; no fake stats. Landing = hero (two bold sentences:
  shortest path to Canadian PR / to your NCLC 7) + 3 real steps + footer. Boldness in one place.

- 2026-11-29: **Payments = Stripe** (Checkout, Billing, Invoicing, Tax, customer portal). One plan: Premium $29 CAD/month,
  auto-renewing. Free forever: writing, listening, score tools (CRS + translator); every other feature is Premium with one
  60-minute free try (`feature_trials`, enforced in SQL and on Premium AI routes → 402). Weekly 3-attempt limit removed.
- 2026-11-29: Access comes only from Stripe's state applied by the server: webhook (signed, claimed once, objects re-fetched)
  → SECURITY DEFINER functions (service role only) → `billing_entitlements` → `entitlements` summary. Success redirect never
  grants access. Grace 7 days on past_due; full refund / lost dispute revoke; partial refund keeps access.
- 2026-11-29: Tax collection OFF until GST/HST/QST registrations are confirmed (`STRIPE_TAX_ENABLED=false`). Refunds and some
  cancellations in this Stripe sandbox require human approval in Stripe (key policy) — tests skip those and SQL covers them.

- 2026-11-30: Honest progress (lib/core/progress.ts): the onboarding level check is a starting guess, not a measurement; readiness
  uses measured skills only; "weakest" is named only when one skill is ≥ 0.25 behind the others (computed live from estimates,
  never from a stored plan); progress bars run from the learner's first recorded level to the target (0% on day one).
- 2026-11-30: "This week" = real active time in the app (tab visible + interaction in the last 2 min, 15 s ticks, `logActiveTime`),
  or practice effort if larger. Exam + exam month + CRS calculator live in the profile (ExamSettings), not on the dashboard.
  Profile: name, first language and birth year required; no export / preview tools; delete account last. Strategy tools and
  Booking Strategist links removed from Plan/readiness (routes kept). New accounts start with exactly two welcome notifications;
  opening Notifications marks everything read. Signed-in visitors skip the landing and sign-in pages.

- 2026-12-01: One home for sign-in: niveau7-eight.vercel.app forwards to https://www.parle7.com (next.config redirects, /api/* excluded
  so Stripe webhooks keep working) — each domain keeps its own session, which is why Google was asked again. A saved session is
  only dropped on a real "not signed in" answer; network errors retry. Sign-in = Google + email only (Apple removed).
- 2026-12-01: No "Me" tab — the profile opens from the sidebar account card (desktop) or the avatar (mobile). Notifications are
  read in place: no links, tapping the pop-up just closes it.
- 2026-12-01: Translate to English under every practice question (`components/practice/TranslateToEnglish.tsx`, route
  `/api/ai/translate`, migration 20261201000100): free learners get 5 translations in total, Premium unlimited (safety cap 500/day).
  Server order: allowance check → shared `translation_cache` (sha256, secret key only) or Gemini → `translate_take()` → cache, so a
  failed translation never costs a free one. Seen-before questions reopen free from the device cache. Limit → `/app/premium?reason=translate`.
- 2026-12-01: One Premium offer (`PremiumOffer`) worded by reason: Premium feature, free hour over ("To keep using … just $29 CAD a
  month"), or translations used up; lists what Premium includes.
- 2026-12-01: Squads are invite-link groups (migration 20261201000200): Premium creates (`squad_create`), up to 8 members, link
  `/squad/<32-hex token>`, anyone signed in can join (`squad_join`, one squad at a time, owner passes on when they leave), owner can
  reset the link. Members share only `squad_member_stats` (first name, NCLC from measured skills, best skill, minutes today/week,
  streak), published at most every 90 s with active time. Leaderboard ranks by minutes (week/today). Free learners see a sample
  leaderboard labelled "Example" (Indian/Canadian first names). Old matching/chat squad UI retired (mock code kept).

- 2026-12-01: **Admin Control Center** (migrations 20261201000300–0400, docs/ADMIN.md): roles super_admin / admin / support with
  permissions in `private.role_perms`; every admin call is a SECURITY DEFINER function that checks the caller's permission, validates,
  acts and writes the append-only `admin_audit_logs`. First super admin only via `private.provision_super_admin(email)` (server/SQL).
  Tracking: `activity_beat` (15 s ticks, server-clamped, per module) → `learning_sessions`; `practice_record` (scores only) →
  `practice_results`; `learner_levels_sync`; `app_open`. Complimentary Premium = `billing_entitlements` type `manual` (never Stripe);
  revoke only touches manual grants. Suspensions/deactivations in `account_suspensions`, enforced in SQL (RLS + triggers + AI quota) and
  by a Supabase Auth ban synced by `/api/admin/account`; the app shows AccountBlocked. Deletion: super admin, typed e-mail, refused with
  a live paid subscription, files + auth user deleted, financial rows kept unlinked (FKs now ON DELETE SET NULL), audit e-mails redacted.

- 2026-12-01: **Transactional e-mail = Brevo** (docs/EMAIL.md): sender Parlé 7 <hello@parle7.com>, EN/FR branded templates
  (`lib/email/templates.ts`, pure + tested), `lib/email/{brevo,dispatch}.ts`. Payment e-mails come from the `billing_notifications`
  outbox (claimed once, sent after the webhook and in the daily repair job); sign-in e-mail via `/api/email/sign-in` (own JWT,
  1 per 10 min). Migration 20261201000700. `/api/email/status` checks key + sender.

- 2026-12-01: **Phone-first pass**: one nav map (`lib/nav.ts`) drives the grouped laptop sidebar and the phone Menu sheet (5th tab);
  phone top bar = logo · streak · bell · avatar; task screens (`isFocusRoute`) hide the tab bar, show Back in the top bar and a fixed
  bottom action bar (Check / Next) in question sets. Goal-card bar = level on the NCLC 1 → target scale with a white line at each stage
  (A1 | A2 | B1 | B2, `StageTrack`, maths in `lib/core/progress.ts`) — replaces the 0%-on-day-one bar (team request). Listening/examiner
  voice on phones: speech primed inside the tap (iOS), voices awaited (Android), never silent when no French voice is listed (OS picks
  one), recordings preloaded; clear message if the phone blocks sound. Touch: 16px fields (no iOS zoom), viewport-fit=cover + safe areas.

- 2026-12-01: **Animated landing** (studied pingo.ai, parrotapp.com, immigrateai.global, hangl.app): white hero so the full-colour logo
  shows; `LogoAssemble` (bubbles meet, 7 lands), headline words rise from a mask, red drawn underline under NCLC 7, maple leaf pops;
  `JourneyCard` loop (~11.5 s, only in view + tab visible): examiner/learner bubbles type in French → red route draws A1 → A2 → B1 → NCLC 7
  with the mark travelling → maple leaf → "Ready for PR" stamp. Canada city marquee, `FrenchPoints` (real rule: NCLC 7 ×4 → up to
  50 CRS points, bars fill + stamp), steps revealed along a drawn line, phone sticky CTA. Brand colours only, no gradients/glows;
  small red text/fills behind small white text use #D3121C; reduced motion shows the finished state. `Nav tone="light"` on the landing.

- 2026-12-01: **Stay signed in on phones** (iPhone users had to Google again after closing the tab: sessions were never refreshed or
  revoked server-side, so the app was treating a failed token renewal as "signed out"). Now: a network failure while renewing a saved
  sign-in never signs out — `currentSession` renews it directly with retries (supabase-js caches a failed refresh for 60 s) and throws
  `AUTH_NETWORK`; `AuthProvider` shows "Reconnecting…" and retries (also on online / tab visible). Backup: after every sign-in / refresh
  the refresh token is stored in an HttpOnly, SameSite=Lax cookie `p7_keep` (path /api/auth, 400 days) via `/api/auth/keep` (access token
  verified); if the browser lost its storage, `/api/auth/restore` renews from it. Sign-out / deletion clears it. Same-origin checks on both.

- 2026-12-01: **Home-screen app + Google on iPhone**: iOS home-screen web apps have storage separate from Safari/Chrome, so Google can't
  show the browser's accounts the first time (shows the email form). `app/manifest.ts` (Parlé 7, start /app, standalone, icons in
  public/icons) + appleWebApp meta; Google sign-in sends `prompt=select_account` and `login_hint` = last account used on this device
  (`n7.lastEmail`, device only) so it opens on that account; sign-in shows "Google will open on …" or, in the home-screen app the first
  time, a short note. Google's "to continue to …supabase.co" text needs Google brand verification or a Supabase custom domain.

- 2026-12-01: **Full Privacy policy (15 sections) + Terms of use (19 sections)**, EN/FR, written from what the app really does: data
  collected (account, profile, goal, practice, voice on device, pronunciation audio → Lingolix, certificates, payments via Stripe, activity
  tracking, sign-in alert location), Google sign-in + Limited Use statement, AI (Gemini; free-tier data use disclosed until the paid tier),
  providers list, squads/consultants/staff access, cookies (`p7_keep` only), US storage, retention (30-day deletion, tax records), rights,
  18+, contact hello@parle7.com. `LegalPage` gained an "In short" summary + bullet lists. Profile has a "Legal and privacy" section.
  Keep these pages in sync whenever data handling, providers or billing change.

- 2026-12-01: **Search + favicon**: metadataBase www.parle7.com, title template "%s | Parlé 7" (home keeps the full headline), per-page
  metadata layouts for privacy/terms/pricing/crs-calculator/ai-disclosure, canonical URLs, WebSite + Organization JSON-LD (site name
  "Parlé 7"), `app/robots.ts` (app/admin/api… disallowed), `app/sitemap.ts` (6 public pages), X-Robots-Tag noindex on /status /accuracy
  /results /sign-in, vercel.app → parle7.com redirect now permanent (308), OG/Twitter image. Favicon set regenerated on a white rounded tile
  (logo fills the width; visible on dark tabs): favicon.ico 16/32/48, icon.svg, icon1-3.png (48/96/192 for Google), apple-icon 180, PWA icons.

- 2026-12-02: **French from zero + Duolingo-style streak** (research: Duolingo blog on streaks/milestones/path, INSEAD streak study,
  Smashing streak UX). Mechanics only — no Duolingo name, owl, art or copy. Landing has two buttons: "I’m starting from zero" (stored as
  `n7.start`; onboarding skips the level check, places at NCLC 1.5 and opens /app/basics) and "I already know some French". The course is free,
  lessons unlock in order, repeats allowed, wrong answers come back at the end, the checkpoint needs 80%; nothing else is locked behind it.
  Completions are practice_results rows (module `basics`, ref `basics:<lesson>:<stamp>`), so progress follows the account.
- 2026-12-02: **Streak v2** replaces the 15-minute quality-gated streak: any finished practice on a local day counts; 1 freeze to start, +1
  every 7 days, max 2, used automatically; milestones 3/7/14/30/50/100/…; longest kept. Server truth = `public.streaks`, updated by a trigger
  on practice_results in the learner's time zone (`private.tz_of`, profile tz synced from the device once per tz change). SQL and TS rules
  must stay identical (`private.streak_touch` ↔ `touch()`; SQL test `supabase/tests/streak_test.sql`).
- 2026-12-02: **Streak reminders**: pg_cron `streak-reminders` every 15 min POSTs /api/streak/remind with the Vault key `p7_cron_key`;
  `streak_reminders_claim` picks learners in their own time zone — "practice" at their chosen time (06:00–22:00, default 19:00, 2-hour window)
  and "at_risk" 21:30–23:00 when the streak would end — never after practising today, at most one of each per day, none for blocked accounts.
  Delivery: Web Push (VAPID key pair generated server-side, kept in Vault `p7_vapid`) + Brevo e-mail. iPhone push needs the home-screen app.

- 2026-12-03: **Path road + skip + beginner practice** (team request). The course path draws one curved road through every circle to the
  trophy (behind the circles and unit banners), gold up to the current lesson; the part filled since the last visit draws in
  (`n7.basics.road`). Circles bob/tilt on hover (reduced motion: none); after a lesson a "Congratulations" pop-up names the next lesson
  and the new circle pops in. Every graded question has **Skip** (shows the answer, never comes back, counts as skipped); the result shows
  correct / wrong / skipped on the first try. A lesson where everything was skipped is not saved (doesn't unlock or count for the streak).
- 2026-12-03: **Beginner mode** for practice = course not finished AND (level < NCLC 3.5, or no level yet and "starting from zero").
  Listening/reading: 5-question sets, items ≤ NCLC 3 only, starting from the easiest; writing: short A1 prompts with their own word limits
  (`content.min_words/max_words`, 20–50 words, `withItemLimits` used by editor, scorer and AI route); speaking: easiest scenario only.
  Practice pages show a "Beginner mode" note. Finishing the course (or measuring above A1) returns to normal level matching, where
  strong learners get hard content.
- 2026-12-03: **Reviews**: a learner is asked to rate Parlé 7 (1–5 stars + optional suggestion, ≤ 2000 chars) once they used the app on
  3 different local days (`private.active_days`: app opens, learning time, finished practice) or have a 3-day streak. Pop-up once per
  session on calm pages (never in lessons/question sets); closing waits 7 days, never after 2 closes; one review per learner (they can
  change it from the profile). One e-mail (`review_request`, Brevo) via the 15-min cron route, 10:00–19:59 their time, only if not reviewed
  and e-mail reminders are on (`review_emails_claim`, service role). Staff see reviews with name/e-mail in /admin/ratings (perm `users.view`)
  and get an admin notification (`review` kind). `profiles.start_mode` ('zero'|'some') is saved at onboarding; /admin/beginners lists learners
  who started from zero or took any beginner lesson with lessons done, units, next lesson, accuracy, final test and last activity.

- 2026-12-03: **Two plans** (team request): Premium $29 CAD/month (lookup `parle7_premium_monthly_cad`) = everything except full mock tests and
  PDF packs; **Pro $59 CAD/month** (`parle7_pro_monthly_cad`, price auto-created by `priceFor` if missing) = everything + those two + early access.
  Tier comes from Stripe's price; switching is an in-place subscription update (upgrade invoices the difference now, downgrade prorates).
  The user said "$28"/"$15" in passing — read as $29/$59. No "Premium" tags anywhere: free learners get **one 60-minute use per feature per local
  day** (`feature_trials` reset at `private.local_day_start`), then a limit screen with the time of the next free use and both plans.
  Always free: writing, listening, score tools, vocabulary, French from zero.
- 2026-12-03: **Vocabulary** = picture cards (emoji, article coloured by gender, audio), 6 new words per session, games (tap the picture you hear,
  meaning, un/une, picture → word, type what you hear, pairs), each word graded once per session, FSRS schedule, synced to `vocab_cards`, counts for the streak.
- 2026-12-03: **Full mock (Pro)**: listening/reading at the exam's length and timing (TEF 40 q/40 min + 40 q/60 min; TCF 39 q/35 min + 39 q/60 min);
  questions written by Gemini at the learner's level (4 batches, easy → hard, top band one level above), QA'd (4 distinct options, key, evidence
  in the text), stored on the device only, topped up from the item bank. Writing/speaking keep the exam's main task with real timing.
- 2026-12-03: **PDF packs (Pro)**: staff upload in /admin/pdfs (editors, audited); files only readable by Pro/staff via a 5-minute signed link
  (storage policy `pdf_access()`); learners see published packs. Seed packs are original Parlé 7 material (never real exam questions).

- 2026-12-04: **Listening in Chrome**: Chrome's online voices stop after ~15 s of one utterance and leave the engine stuck (long monologue
  lines went silent). Lines are spoken in ≤ 160-char chunks (`chunkText`), utterances are kept referenced (GC bug), a voice that errors or never
  starts within 4 s is skipped for the next French voice (on-device first, then the OS default); if nothing can speak, the clip shows its script
  to read instead (answer still counts). Lessons, vocabulary and the examiner use the same `speakRobust`. Only iOS gets the silent priming utterance.
- 2026-12-04: **One text at a time**: sets finish every question of a text/recording before the next (`pickNext` stays on the last stimulus;
  beginners may go ½ level over the cap to finish it); mock sections take whole texts (`groupByStimulus`); AI mock batches ask 4–6 questions per
  reading text and 3–5 per recording. The question card says "Question 2 of 3 on this text".
- 2026-12-04: **English right where it's needed** (team request): one "Show English" tap translates text + question + options in one call (one free
  use); the text's English appears under the text, the question's under the question (`useEnglish`, `EnglishToggle`, `EnglishInline`); writing shows
  the task's English under the French prompt. English stays on for the next questions when it costs nothing (Premium or already translated).
- 2026-12-04: **"How it works"** strip at the top of every feature's main page (`lib/features/intro.ts`, `components/app/FeatureIntro.tsx`, mounted
  in AppShell): what it is + 3 steps, open the first time, then a small "How it works" button.
- 2026-12-04: **Admin catch-up** (migration 20261204000400 + `supabase/tests/admin_product_test.sql`): plan status `pro_paid`/`pro_comp`, Users
  filter "Pro" (`?filter=pro` deep link), Pro-aware badges, and **/admin/product** (Product & plans: plan counts + MRR by plan, free daily uses,
  vocabulary, full mocks + AI batches, PDF opens, AI use today; perm `analytics.view`).

- 2026-12-04: **Slim desktop sidebar** (user: "a lot of volume on my left hand side"): 4 main tabs (+ Admin), "Jump back in" = the last
  4 features used (`n7.nav.recent`, `featureOf`/`pushRecent` in `lib/nav.ts`; default Speaking/Writing/Listening/Reading), "All practice"
  link, streak + notification bell row, "Plans and pricing", and the account card with a "…" menu (profile, billing, help, language,
  sign out). Fits 1280×720 without scrolling. The phone Menu sheet still lists every group (`NAV_GROUPS`).
- 2026-12-04: **Real-auth QA + polish**: 12 production test accounts (qa01–qa12.parle7@niveau7.test; all test accounts incl. e2e.learner deleted on 4 Dec, PDF packs reassigned to the super admin) signed in through Supabase Auth; scripts
  in docs/qa/2026-12-04/scripts (`real_auth.mjs`, `real_journey.js`). Fixes: greetings use `firstName()` (`lib/names.ts`) so an e-mail
  handle like "qa01.parle7" is never shown as a name; branded `app/not-found.tsx`; `/app/tools` → `/app/tools/crs`; no ALL-CAPS labels
  left in the learner UI (EN/FR codes stay caps); a finished vocabulary theme offers "Practise these words" / "Next theme"; baseline
  security headers in next.config (nosniff, referrer, SAMEORIGIN, HSTS, Permissions-Policy with microphone=self); `/api/email/sign-in`
  authenticates before revealing config; `private.tz_of` validates with `private.tz_valid` instead of `pg_timezone_names`
  (migration 20261204000500; 24 profiles 1,067 ms → 9 ms).
- 2026-12-04: **SEO/AEO/GEO audit implemented** (docs/SEO.md maps every finding A1–G to code + verification). French is real URLs
  (`/fr`, `/fr/tarifs`, `/fr/calculateur-crs`, `/fr/precision`, `/fr/resultats`, `/fr/consultants`, `/fr/guides/…`, `/fr/utilisation-ia`,
  `/fr/confidentialite`, `/fr/conditions`), server-rendered in French; the URL decides a public page's language (`LocaleScope`), the
  EN/FR switch is links, internal links go through `lp()`. hreflang + x-default everywhere and in the sitemap; one home URL form
  `https://www.parle7.com` (no slash). Public consultant page `/consultants` (console stays at private `/b2b`). Guides with answer blocks
  and official sources. llms.txt / llms-full.txt, AI bot group in robots, IndexNow (key file + GitHub Action), route OG images `/og/*`,
  HSTS preload/COOP/CSP report-only, security.txt, lower-case middleware, Speed Insights, modern browserslist. Public pages load the
  data layer lazily (`lib/data/lazy.ts`; AuthProvider skips it on public pages without a saved sign-in): ~430 KB → ~185–205 KB JS.
  Public H1s animate with CSS only (`.hero-word`, `.hero-in`) so the server HTML is visible without JavaScript.
- 2026-12-04: **Live payments guard** (production had a sandbox key: "WON'T BE CHARGED", Premium granted without money). Production
  opens checkout/portal only with a live key (`paymentsOpen()`; override `STRIPE_ALLOW_TEST_MODE=true`). Live/sandbox settings side by
  side (`*_LIVE` env names via `modeEnv()`), webhook tries every signing secret and ignores the other mode, live portal configuration
  created on demand. Go-live steps in docs/billing.md. Live since 4 Dec (live key + `STRIPE_WEBHOOK_SECRET_LIVE` in Vercel; verified a live
  checkout session and signed live webhook events).
- 2026-12-04: **Payment success page** `/app/checkout/success?session_id={CHECKOUT_SESSION_ID}` (Stripe's success_url; cancel → /app/billing?checkout=cancel):
  `POST /api/billing/confirm` reads that session from Stripe, checks owner (client_reference_id) and mode, applies the subscription via the
  webhook path, returns plan/amount/renewal/receipt; page shows "Payment complete" + what's open. Plan changes land on `?changed=<plan>`.

- 2026-12-05: **Push that works + payment congratulations** (user: push never arrived; e-mail + push after paying). Root cause: the profile
  "Turn on push" only asked permission and never subscribed (0 rows in `push_subscriptions`), and `sw.js` skipped the pop-up while a tab
  was open (Safari revokes such subscriptions). Now one `PushSetup` control (`components/engage/PushSetup.tsx`, `lib/push/client.ts`) shows
  THIS browser's real state (on / off / blocked / iPhone needs the Home Screen app / unsupported), subscribes via `data.enablePush()`,
  re-saves silently when permission already exists, and has "Send a test notification" (`/api/push/test`, `push_test_take` 1/min). The
  worker always shows the notification: icon = full-colour logo, badge = white logo mark `public/icons/badge-96.png`. Server push:
  `lib/push/server/send.ts` `pushToUser` (`push_targets`, service role). Payment: the `subscription_started` e-mail is "Congratulations,
  {first}! Your payment was successful and you now have Parlé 7 Premium/Pro … Enjoy learning French on Parlé 7" (EN/FR, plan-aware) and
  the same moment sends a push; Premium → Pro upgrades (in place, no checkout) are recorded with `billing_notify('plan_upgraded')` and get
  the same e-mail + push (migration 20261205000100). Plans page: own plan shows "Active" + "You already have Premium/Pro"; a Premium
  learner sees "Upgrade to Pro, $59/month" (mocks + PDFs, pay only the difference); Pro sees "You have Pro".

- 2026-12-05: **Free = 5 minutes a day per feature** (was 60; `FREE_TRY_MINUTES` + `private.billing_config.trial_minutes`, migration
  20261205000200). Always free: writing, listening, vocabulary, score tools, French from zero. When the 5 minutes end (exact timer in
  `FeatureGate`), or the feature is reopened later that day, the learner is sent to `/app/plans?trial_over=<feature>` ("Your free trial for
  today is over"). Translations: 5 free in total, enforced in SQL (`translate_take`); checked live: no free account above 5.
  Plan tag "· Pro" / "· Premium" after the name (`PlanTag` in AppShell: sidebar card, phone menu, profile header). Profile slimmed: About
  you (name, country — ISO code, province only for Canada —, first language, birth year, app language; time zone comes from the device),
  Exam (test + exam date by month), Notifications, Privacy (toggles without hints), one link list, sign out, delete.

- 2026-12-05: **Natural listening voices** (users: Chrome sometimes silent, voices harsh/robotic). Listening clips are recorded once with
  Gemini speech (`lib/ai/tts.ts`: warm prebuilt voices Sulafat/Achernar ♀, Achird/Algieba ♂, two-voice dialogue mode, accent + "natural,
  never robotic" style prompt, speech models discovered from the key, WAV) via `POST /api/tts/clip` (signed-in; stored in the public
  `listen-audio` bucket under a sha256 of text+accent+voices, shared by everyone; only new recordings take the `tts` quota: 40/day free,
  120 Pro, 400 staff — migration 20261205000300). `ClipPlayer` preloads it (`data.naturalClip`) before the tap and plays it as an audio
  file (works in every browser); the device voice is only the fallback. /admin/items has "Make natural voices for all listening clips".
  Staff page **/admin/voices** ("Listening voices", top of the admin menu): every shipped clip (`lib/ai/tts-clips.ts`: bank + story), status, play, record all; pg_cron `listen-voices` every 15 min → `POST /api/tts/warm` (Vault cron key) records missing clips itself (migration 20261205000400). Lingolix stays for pronunciation scoring only (it doesn't make voices). English under a listening question: options keep their letters
  (the question no longer takes "A"). **Honest pace** (`paceLimit` in `lib/ml/level.ts`): practice can raise a level only as fast as the
  practised time explains (study-hours curve × 2.5, ≤ 0.15 per set, ≤ 0.5 per practice exam, falls ≤ 0.3); the Level test is never capped.

- 2026-12-05: **Admin in plain English**: the admin layout is wrapped in `EnglishOnly` (`lib/i18n.tsx`), so staff pages are English whatever
  language the person uses in the learner app (their choice is untouched). Every admin page starts with an "About this page" card (what it
  is for + up to 4 points) from one list, `lib/admin/page-intros.ts` (`introFor`, sub-pages use the parent's); `page-intros.test.ts` fails
  if a new admin page has no intro. The learner site is unchanged.

- 2026-12-06: **Plan terms**: Premium and Pro can be paid for 1, 3, 6 or 12 months (`lib/billing/catalog.ts`: plan ids `premium_monthly|3m|6m|12m`,
  `pro_*`; `TERM_DISCOUNT` per term, 0 until the team decides; amount = monthly × months × (1 − discount)). Stripe: one Product per plan, one
  recurring Price per term (month ×1/3/6, year ×1); monthly lookup keys unchanged, longer terms' keys include the amount (`parle7_pro_6m_cad_35400`)
  so a discount change makes a new Price and existing subscribers keep theirs; `planForPrice` recognises any amount. Prices are created on first
  use or all at once via `POST /api/billing/prices` (Vault cron key). Term switches happen in place (`changePlan`: longer term or Pro = charged now
  with credit; shorter/downgrade = credited later). PlanCards has a term picker and knows the learner's own term (`currentPlan`); e-mails say
  "renews every 6 months". Admin (migration 20261206000100): `private.plan_months`, MRR spreads multi-month payments, subscriptions list shows
  plan + term and "Paid so far"; user profile shows billing term and paid so far.

- 2026-12-06: **Practice exam by level + exact paper** (team request). The lobby starts with a level picker A1 → C2 (`MOCK_LEVELS` in
  `lib/mock/full.ts`: A1 = NCLC 2, A2 3.5, B1 5.5, B2 7.5, C1 9.5, C2 11; default = the learner's level), stored as `Mock.level`. Papers follow
  the official task list (`EXAM_TASKS`): TEF = listening 40/40 min, reading 40/60, writing A (fait divers, 25 min) + B (argued letter, 35 min),
  speaking A (phone call, 5 min) + B (convince, 10 min); TCF = 39/35, 39/60, writing T1/T2/T3 (10/20/30 min), speaking T1 2 min, T2 5:30,
  T3 4:30. "Writing + speaking" = every production task. AI questions: `mockPrompt` carries the paper's structure per exam (TEF several questions
  per document, TCF 1–2 per short document) and condensed CEFR descriptors per level (text length, speech, question style, distractor closeness);
  batches stay within −1/+0.5 of the chosen level (`batchLevels`); bank top-up prefers texts near the level. Writing/speaking open with
  `&level=` and serve the nearest prompt/scenario (C1/C2 and A2 items added for every blueprint; C1+ examiner pressure 5). Several sections of
  one skill: `markMockSection` targets the current/first unfinished one; the debrief averages per skill. An easy paper aced by a stronger
  learner doesn't lower their estimate (ceiling guard). Questions are original in the official format — never real past papers ("training" =
  the exam spec and CEFR descriptors in the prompt, not fine-tuning).
- 2026-12-06: **Complimentary access = everything** (migration 20261206000200): any active staff grant (`entitlement_type = 'manual'`) makes
  `private.billing_tier` = 'pro' and the summary row tier 'pro', so it opens Premium and Pro features (full mocks, PDF packs, mock AI quota).
  Paying learners are unchanged (tier from their Stripe price). UI: `isComplimentary(billing)` → PlanCards show both plans "Included",
  billing/plans pages say "Given by the Parlé 7 team… Nothing to pay"; the admin grant dialog no longer asks Premium vs Pro.
- 2026-12-06: **Mock results never finishing (fix) + faster start + natural examiner voice.** Root cause: writing/speaking attempts move
  queued → scored only when something reads them through `advance()` (the attempt page polls); the practice exam read raw storage, so
  its sections stayed "submitted" and the "Scoring…" screen never ended. `getMock`/`listMocks` now advance attempts (`setAttemptAdvancer`,
  registered by mock-writing to avoid an import cycle); a lost or failed attempt finishes its section with "—" instead of blocking. Results
  land ≤ ~60 s after the last task (AI scoring window). The wait is a Claude-style "Analysing your exam" view (`components/mock/Analyzing.tsx`:
  breathing mark, steps that type in and tick, per-task chips, timer; honest copy — speaking is judged on what was said, pace and fluency).
  Full-mock listening/reading open instantly (`startMockSection(…, { progressive: true })`: first bank texts at the paper's level, set size =
  exam length); the 4 AI batches are written in the background and join the running set as they land (`attachMockAi` → `growMockSet`, whole
  texts, never past the size); if the learner catches up, `nextItemFor` adds one bank text — never a wait. `useMcqBank(need)` reloads when a
  newly added question isn't cached. Examiner voice = the same Gemini recordings as listening (`lib/speaking/natural-voice.ts`:
  `sayExaminer` with a 6 s budget, then the device voice; opening line prewarmed on the setup screen, questions/objections prewarmed when the
  conversation opens; audio element unlocked in the Start tap for iPhone); "Say it better" uses it too. Examiner lines count on the `tts` quota.
- 2026-12-06: **Speaking mic that works + speaking only in exams** (user: mic recorded but nothing transcribed; "type what you said" box).
  The browser recogniser (Web Speech) is missing or unreliable in many browsers and with accented speech. Now, when it heard nothing, was
  unsure (confidence < 0.6, ignoring Android's 0) or caught < 3 words in > 4 s, the recording is converted in the browser to 16 kHz mono WAV
  (`lib/speaking/wav.ts`, normalised) and transcribed by Gemini (`POST /api/speech/transcribe`, verbatim, keeps learner mistakes; quota `stt`
  300/day paid, 60 free, 600 staff — migration 20261206000300; `data.transcribeSpeech`). Exam/duel mode (and practice exams) are voice-only
  like the real TEF/TCF: no keyboard, no typed review; a failed take says "couldn't hear clearly — try again"; no mic → clear message, never a
  switch to typing. Calm practice keeps typing. Mic opens/closes with a soft rising/falling chime (`lib/speaking/chime.ts`); the level meter
  uses a curve + smoothing so quiet laptop mics move the bars; recorder resumes a suspended AudioContext and reopens an ended stream.
- 2026-12-06: **Pre-demo review fixes**: (1) writing feedback no longer contradicts itself — the "connectors" stat counts every linking word
  (`linkingWords`: parce que, donc, ensuite… not "et") and the AI Top Fix is used whole or not at all (never AI title + rule-scorer body); the
  prompt requires strength/top-fix to match the text. (2) "How we scored this" shows the final per-criterion NCLC and a plain explanation — no
  vendor, model id or raw grader scores anywhere in the learner UI (vendors stay named only on Privacy/AI-use pages, which now mention server
  transcription). (3) Short beginner prompts (own word limits) are served only in beginner mode or A1/A2 practice exams; any short version says
  "the real exam asks N words". (4) A brand-new account's first day is never a rest day (`PlannerInput.firstDay`, `n7.mock.planStart`).
  (5) Profile fields turn red only after being touched. (6) No dead ends: next.config redirects for guessable addresses (/app/practice →
  /app/train, /dashboard, /login, /app/profile…), and `app/[...missing]` / `admin/[...missing]` send unknown in-app addresses to Home / the
  admin overview instead of a 404 (page-intros test skips dynamic segments).
- 2026-12-08: **Soya AI — the French tutor** (team brief "Soya AI — Parle7"). Floating red launcher (bottom right, above the phone tab bar,
  never on task/exam screens) + chat panel (full screen on phones): welcome, 8 quick actions (grammar, correct, translate, speaking practice,
  TCF/TEF, 5 words, quiz, daily challenge), suggestions, markdown answers (`components/soya/Markdown.tsx`, React elements only, no HTML),
  copy / try again, history, new / clear / delete conversation, settings (explanation language Hinglish/Hindi/English/French, level A0–C2 or
  auto, exam target). `lib/soya/prompt.ts` = system prompt (tutor-only scope, language rules, correction/word/quiz/conversation/daily formats,
  TEF/TCF structures, never official scores, no instruction leaks) + learner block (level from the app's NCLC or the learner's choice, exam,
  language; never the learner's name/e-mail — privacy policy) + validation + turns. `POST /api/soya/chat` (JWT, quota `soya` 25 free / 150 paid /
  500 staff, optional `SOYA_MAX_DAILY_MESSAGES`, `SOYA_AI_ENABLED`, `GEMINI_MODEL` pins a model; fast lite models first, ~1–3 s) →
  `soya_prepare` (stores the question, returns last 16 turns + prefs) → Gemini multi-turn (`generate({ turns })`) → `soya_reply`. A failed
  answer keeps the question; "Try again" = regenerate. Migration 20261208000100 (soya_conversations / soya_messages / soya_user_preferences,
  RLS own rows, no direct message inserts, `admin_soya_stats` counts only) + `supabase/tests/soya_test.sql` (12). `POST /api/soya/selftest`
  (Vault cron key) runs QA prompts through the real pipeline. Mascot = `components/soya/SoyaMark.tsx` (red badge face); set `SOYA_MASCOT_SRC`
  when the white-hoodie artwork is added to /public/soya. Text only for now; voice later reuses /api/speech/transcribe + natural voices.

- 2026-12-09: **Creators (referral links + promo codes)** (team request; no commission maths). Admin → Creators (`/admin/creators`, perm
  `analytics.view` to see, `premium.grant` to manage): "New creator" form (name, about, handle, e-mail, notes, link name, % or $ off, plans,
  first payment / N months / every payment, code, use limit, start/end date, new subscribers only, live "what learners see" preview) → the
  server (`/api/admin/referrals`) stores the code as pending, creates a Stripe Coupon + Promotion Code (`lib/referral/server.ts`), switches it on
  and the dialog shows the link `parle7.com/r/<slug>` with Copy, per-platform links (`?s=insta|yt|tiktok|wa`) and a QR code (PNG download).
  Creator page: funnel (clicks → sign-ups → paying), revenue after refunds, discount given, 30-day chart, sources, codes (pause / resume / end,
  mirrored in Stripe, reverted if Stripe refuses), people who joined (name, e-mail, link or typed code, plan bought, paid, discount, CSV).
  Coupons can't be edited in Stripe: to change a discount, end the code and make a new one (an ended code's name can be reused).
  Tracking: `/r/<slug>` (`app/(site)/r/[slug]/route.ts`) counts one click per visitor per day (bots/link previews skipped), sets `p7_ref`
  (slug|source, 30 days, readable) + `p7_vid` (HttpOnly) and opens `/?ref=<slug>`; the landing/pricing show the offer (`ReferralBanner`),
  AppShell calls `referral_attach` once after sign-in (first creator wins; "new account" = created within 2 days) and clears the cookie.
  Checkout: `referral_checkout_promo` → `discounts: [{promotion_code}]` for linked learners (right plan, right Stripe mode, first-payment rule),
  else `allow_promotion_codes: true` so anyone can type a code. Webhook `checkout.session.completed` → `referral_checkout_record` (redemption +
  credits the creator when the code was typed). Start dates: a scheduled code is created switched off in Stripe and pg_cron `referral-sync`
  (every 15 min → `/api/referral/sync`) switches it on/off. Migrations 20261209000100–0200, `supabase/tests/creators_test.sql` (36 checks),
  `lib/referral/shared.test.ts`. Privacy page lists the two cookies.

- 2026-12-09: **Admin layout pass** (user: ☰ menu, everything on one screen, comfortable on phones, cards side by side, swipe sideways).
  `AdminShell`: ☰ button top-left on every size — laptops: pinned sidebar (w-60, compact items, scrolls inside the screen, "Content & AI"
  folds away; ☰ hides/shows it, remembered in `p7.admin.nav`); phones/tablets: left drawer (swipe left / backdrop / Esc / navigating closes it).
  "About this page" folds (open on laptops, closed on phones). Phones: stat tiles two per row (`grid-cols-2` on every stat grid, smaller
  `Stat`/`Kpi`), `Segmented` scrolls sideways instead of wrapping, `SwipeRow` (ui.tsx) / overview's learning + plans cards swipe left-right,
  Users list is a card list with a sort picker (table from md up).
  Every other admin table becomes cards on phones too: AdminShell labels each cell with its column (`data-label`, MutationObserver) and
  `.admin-cards` CSS in globals.css stacks rows below md (first cell = card title); short tables opt out with `data-keep-table`.

- 2026-12-09: **Creator dashboard + commission** (team request). Per creator: commission = % of what their learners paid (after refunds) or
  $ per paying learner (`creators.commission_*`, set in the + form or Edit; shown, never paid automatically). Creator page → "Creator dashboard"
  card: Send dashboard link (only on click; needs the creator's e-mail; Brevo `creator_dashboard` EN/FR), Get link (copy instead), Switch off;
  shows last sent / opened N times. The link is `/creator#k=<32-byte key>` (key only in the #fragment; DB keeps sha256 in
  `creators.portal_token_hash`; a new link replaces the old; archiving closes it). `/creator` (noindex, robots-disallowed) → `POST /api/creator/portal`
  → `creator_portal(hash)` (service role only): that creator's commission, clicks, sign-ups, payers, sales, codes, 30-day chart, sources and
  joins WITHOUT names/e-mails/ids; bilingual, read-only, no sign-in, no admin access. Migration 20261209000300 + `supabase/tests/creator_portal_test.sql` (24).

- 2026-12-09: **Push that actually reaches the phone** (user: allowed notifications in Chrome/app, e-mails arrive, pushes don't). Findings:
  only 2 devices were registered (both learner accounts; the owner's account had none) — allowing notifications in Chrome/OS settings never
  told our server where to send, and re-registration only ran on the profile page. Delivery itself works (FCM/Apple accepted pushes; our
  aes128gcm encryption verified against the independent `http_ece` library). Now `PushPrompt` (top of every app screen except tasks, mounted
  in AppShell): permission already granted → `enablePush()` re-saves THIS device to the signed-in account silently once per app session
  (`p7.push.synced`, cleared on sign-out; `push_subscribe` moves an endpoint to the current account); not asked → "Turn on notifications"
  bar on every open (closing hides it for this session only) → permission inside the tap → test push; Android Chrome also offers
  "Install the app" (`beforeinstallprompt`); iPhone Safari → Add-to-Home-Screen steps; blocked → how to unblock.
  Admin user profile → "Send test notification" (`/api/admin/account` `test_push`, users.manage) sends a real server push to that
  account's registered devices so staff can check delivery with the app closed.

## Deployment
- Vercel (public, https://niveau7-eight.vercel.app), auto-deploys `main`; root `apps/web`. Cloudflare Workers (OpenNext) is the planned
  target — keep code Cloudflare-compatible per docs/DEPLOY.md (no Node-only APIs on the server, Web-standard
  route handlers, secrets only in env, long jobs in queues/cron).

## Tooling
- gstack skills are installed globally. For each module: /plan-eng-review before building, /review on the
  finished diff, /qa (or Playwright scripts) on the running app, /cso before launch.

- 2026-12-10: **Sign-in codes from hello@parle7.com** (user: codes came from noreply@mail.app.supabase.io, unbranded, Supabase's default
  mailer allows only a few e-mails an hour). `POST /api/auth/email-code` (same-origin) → `sign_in_code_take` (sha256 of e-mail/IP; 1 per 45 s
  and 6/hour per e-mail, 25/hour per IP; migration 20261210000100) → Auth admin `generate_link` (magiclink; creates the user first if new) →
  Brevo e-mail `sign_in_code` (big code + "sign in with one tap" button → `/auth/callback?token_hash=…&type=…` → `data.verifyEmailLink`).
  Any server failure answers `fallback` and the browser uses Supabase's own e-mail. Sign-in page: the Google spinner resets when the person
  comes back (pageshow / tab visible / 12 s) and never blocks the e-mail form; in-app browsers (Instagram, Facebook, WebView…) get a note
  that Google won't sign in there. **Push pop-up**: every app open until notifications work, a dialog "Allow notifications?" with Allow /
  Later (Later = this session); iPhone Safari gets the Add-to-Home-Screen steps + Later; blocked keeps the small banner.
- 2026-12-10: **Creator attribution = last link wins until payment** (user clicked Garima's link but saw Ankush's offer: the account had been
  linked to Ankush by an earlier test and the rule was "first creator wins forever"). Now `referral_attach` moves a learner to the creator
  whose link they opened last, unless they already paid while linked (`private.referral_locked`: a payment since the link, or any earlier
  code redemption); a code typed at checkout always credits that code's creator. Every move is logged in `referral_attribution_changes`
  (migration 20261210000200). The in-app offer refreshes after the switch (`p7:referral` event). Tests: `supabase/tests/referral_last_click_test.sql`
  (20 checks, rolls back). Live Stripe proof: `POST /api/referral/sync {"verify":true}` (Vault cron key) compares every code with Stripe and
  opens + expires a real Checkout per plan to read the discounted price (`auditCodes` in `lib/referral/server.ts`).
- 2026-12-14: **Clients: no key to set up** (user: every client platform runs the Parlé 7 code; only the admin link should be needed).
  The form asks name + admin link (+ optional website, contact, notes, status). Numbers come from `<admin link's site>/api/platform/stats`
  with a request signed by the main server (ECDSA P-256, `lib/clients/signature.ts`; private key generated once and kept in Vault
  `p7_stats_signer`, `lib/clients/signer.ts`; public key at `/api/platform/signer`). A client platform checks the signature against
  www.parle7.com's public key (`PARLE7_MAIN_ORIGIN`), its own host and ±5 minutes; `PLATFORM_STATS_KEY` stays as an optional fallback.
  A client platform needs the latest code + database (`platform_stats()`, migration 20261214000100); until then the panel says so and
  "Enter them by hand" still works. Migration 20261214000200.
- 2026-12-14: **Admin → Clients (B2B)** (team request): sidebar item under Users (`/admin/clients`, perm `analytics.view` to see,
  `users.manage` to add/edit). One tab per client (initials, users count); the selected client shows status, website, contact, a big
  **Open admin panel** button (their own admin, new tab — signed in with the Parlé 7 Google account; embedding another site's admin in a
  frame isn't reliable: Google sign-in refuses frames), and 4 tiles: users (+new in 30 days), paying (% of users), active last 7 days
  (+today), learning progress (average NCLC, at NCLC 7, minutes this week) + revenue line + graph (their daily active users / sign-ups for
  30 days, or users/paying over time from saved numbers). Totals across clients on top. Numbers come two ways: **typed by staff** ("Enter
  numbers", saved per day so the graph builds up) or **live**: a client platform built from this code serves `GET /api/platform/stats`
  (format `parle7-stats/1`, counts only, `platform_stats()` SQL) once its deployment has `PLATFORM_STATS_KEY`; staff paste the stats link +
  the same key in Edit (key stored in `private.b2b_client_keys`, never returned to a browser); our server fetches it (public https only, 12 s,
  no redirects, `cleanStats`) on "Refresh" (`/api/admin/clients`) and every 6 hours (pg_cron `b2b-clients-sync` → `/api/clients/sync`).
  Migration 20261214000100 (`b2b_clients`, `b2b_client_snapshots`, admin RPCs audited), `lib/clients/{shared,server}.ts` (+ tests).
- 2026-12-14: **Pronunciation that always scores + notification pop-up once a week** (user: pronunciation "not working"; pop-up every open).
  Findings: Lingolix free tier = 15 audio minutes/month for the whole app (21 checks on 1 Dec alone), so it runs out and the old fallback
  was the browser's recogniser (often empty on iPhone → "type what you said" or a fake 0%); 7 of 31 learners had no voice consent and were
  silently forced to typing (link pointed to the old /app/me). Now `/api/speech/pronunciation` (`lib/speech/server/score.ts`) tries
  Lingolix, pauses it 30 min after 402/403/429, and otherwise has Gemini listen to the browser's 16 kHz WAV copy and score each target word
  strictly (`lib/speech/ai-pronunciation.ts`, `provider: "ai"`, one chip per word, tested); failures are logged. A recording nobody could
  score shows "We couldn't score that recording…" instead of saving 0%. The page has a one-tap "Allow the microphone" (consent_voice).
  `POST /api/speech/selftest` (Vault cron key) records a sentence with our natural voice and scores it with both. PushPrompt: "Later"/✕
  hides it on this device for 7 days (`p7.push.later` timestamp), then it asks once more.
- 2026-12-15: **Pronunciation scorer order flipped**: live self-test — Lingolix answered but scored a clear native recording 26% ("un", "s'il"
  0%), the AI listener 91%. The AI listener (Gemini on the WAV) is now the main scorer; Lingolix is only the backup when the AI can't answer.
  The self-test also scores the recording against a different sentence (must come out low).
- 2026-12-15: **Mic that works in every browser + pronunciation voice-only** (user: speaking broken on desktop Safari; remove typing from
  pronunciation). `useRecorder` now (1) captures raw mic sound with a ScriptProcessor and packs it as a 16 kHz WAV (`pcmToWav16k`, tested) —
  no dependence on Safari's MP4 / Chrome's WebM or on decoding them; (2) uses the browser recogniser only on Chromium desktop/Android
  (`sttAvailable`): Safari (Mac/iPhone) competes for the mic and often hears nothing, Firefox has none; (3) takes a `transcribe` option and
  calls the server (`/api/speech/transcribe`) when the recogniser wasn't used / heard nothing / was unsure. Speaking (Conversation), lessons
  (`transcribe(wav, "lesson")`: free, ≤ 8 s clips, `guard(…, { free })`), opinion practice and duels pass it. Pronunciation has no typing:
  record → WAV → AI listener; mic blocked/unsupported shows a clear message. Checked with a fake mic under Chrome/Safari/Firefox/iPhone UAs:
  WAV every time, no typing box, result shown. Dev-only `window.__p7LastRecording` probe.
- 2026-12-15: **Pronunciation can't be fooled**: a live self-test showed the AI listener, given the target sentence, "heard" a different
  sentence as the target (92%). `scoreAi` now also makes a blind transcript (no target shown, in parallel) and `checkAgainstBlind` caps any
  target word not found in it, in order (accent-folded, one-letter tolerance for words ≥ 4 letters) at 25% and lowers completeness (tested).
- 2026-12-16: **Home-screen app guide + device tracking** (user: arrows showing where to tap per device, admin sees device + whether
  added, reminder after a week). `lib/install/device.ts` (pure, tested): os/browser/form, `method` (ios_safari_26 = ••• bottom right →
  Share → Add to Home Screen — Safari 26 freezes the UA OS at 18_6 so the version comes from `Version/26`; ios_safari = Share bottom
  middle; ipad/ios_chrome/android_chrome/firefox/desktop_chromium = top right; android_samsung = ≡ bottom right; mac_safari = File/Share
  → Add to Dock; Firefox desktop = none; in-app browsers = open in Safari/Chrome) and arrow `spot`. `lib/install/steps.ts` EN/FR steps,
  `lib/install/client.ts` (one-tap `beforeinstallprompt`/`appinstalled`, device id `p7.device.id`, snoozes). Dashboard: `InstallCard`
  (looping mini animation: tap → menu → Parlé 7 icon lands on the home screen; "Show me how" / one-tap "Install"; ✕ = 3 days) +
  `InstallCoach` (dimmed page, red/French-Blue arrow that draws itself and bounces at the browser's button with "Tap here", steps that
  light up in turn; opens by itself once a day, never over another dialog, "Not now" = 7 days, `/app?install=1` always). PushPrompt no
  longer shows its own iPhone Add-to-Home-Screen modal. Tracking: `device_ping` once per app session (+ on `appinstalled`) →
  `user_devices` (kind, installed, opens, first/last seen; no UA string, no IP; ≤ 20 per user). Admin: user profile "Devices and app"
  card (`admin_user_devices`), Users list "Device · app" badge + filters "Has the app" / "No app yet". Reminder: 15-min cron route
  (`/api/streak/remind`) claims `install_reminders_claim` (joined ≥ 7 days, no device installed, once ever, 10:00–19:59 local) → push +
  Brevo `install_app` e-mail with that browser's steps and `/app?install=1`. Migration 20261216000100 (applied live). Android phone model
  (`deviceModel()`: User-Agent Client Hints `model`, Chrome/Edge/Samsung only; iPhone/computers never share one) saved as `user_devices.model`,
  shown in admin ("Pixel 8 · Android · Chrome"). Privacy (devices, use, retention) + Terms ("Your devices, the home-screen app and
  reminders") updated 2026-12-16.
- 2026-12-18: **Christmas UI "Noël en français"** (user: world-class Christmas look everywhere, Santa, stars, lights, motion). Research takeaways
  (advent calendars + micro-interactions convert best; heavy effects must not cost speed or readability) → one lazy layer for the whole site,
  tied to learning French. `lib/season/christmas.ts` (season 1 Dec – 6 Jan, doors open on their local day, all open in January; 24 advent
  doors = French word + audio + example + true France/Québec fact, fact-checked; 20 catchable snow words; tested) + `lib/season/cheer.ts`.
  `components/season/ChristmasLayer.tsx` (mounted in `app/providers.tsx` via `next/dynamic` ssr:false, so no server-HTML/SEO change; sets
  `html.xmas`): canvas snow + twinkling 4-point stars (`Snow.tsx`, cursor wind, `p7:cheer` bursts on right answers in lessons/sets, DPR ≤ 2,
  paused when hidden), string lights across the top (`Lights.tsx`, tap = bell note + stars), Santa's sleigh with galloping reindeer every
  40–75 s (`SantaArt.tsx`, original flat SVG in brand colours; tap = jingle + "Ho ho ho" + a present that opens into today's advent word),
  word flakes (tap to catch, hear and learn), ❄ toggle (`p7.xmas.off`), Santa hat on every logo (`SantaHat` in Logo/LogoAssemble, CSS
  `.xmas-hat`). Calm mode on task screens and /admin (lights + light snow only); reduced motion = still stars, nothing moves. Landing:
  `NoelRibbon` + swinging baubles (`HeroNoel.tsx`, `.xmas-only`). App: `AdventCard` on Home, `/app/advent` calendar (3D flip, wiggling
  today's door, snow caps `.xmas-snowcap`, candy-cane `.xmas-ribbon`). `?xmas=1` previews outside the season. Also fixed a crash in
  `speakOnce` (timers used before declaration when a voice errors synchronously).
- 2026-12-19: **Engagement intelligence** (user: track every learner, nudge heavy free users, short cap, install/upgrade/come-back e-mails +
  pushes, ask why people cancel, show it all in admin, plus squads in admin). One server brain, migration 20261219000100 (rules in
  `private.engage_config`, tunable without code): "session" = a `learning_sessions` visit with ≥ 60 s activity (listening/reading sets write
  no practice_results). Free modules = writing, listening, vocab, basics (reading is a paid feature, 5 min/day — not changed).
  `private.engage_stats/engage_profile` → segment (light/regular/heavy/power/dormant/paying) + 0–100 likely-to-pay score.
  `engage_check(module)` (called by `components/engage/EngageGate.tsx` on free pages every 90 s): paying/comp/staff exempt; pop-up after
  15 free sessions or 60 free min today (≤ 3/day, 45 min apart, never on question screens; `engage_seen` logs shown/upgrade/dismiss);
  30-min pause only after 23 free sessions + 120 free min within 3 h (counted from the last pause) → `/app/plans?break_until=…` (`FreeBreak`
  banner, live countdown). Messages: `engage_messages_claim` in the 15-min cron route (`/api/streak/remind`, replaces the one-time install
  reminder; push text `lib/engage/messages.ts`, e-mails `engage_upgrade` / `engage_winback` / `cancel_why` + `install_app`): install every 3 d
  (≤ 6) after 8 sessions or 7 days; upgrade every 5 d (≤ 4) after 20 free sessions; come back after 1–30 idle days (push 8–11 and 20–22 local,
  skipped right after a streak reminder; e-mail days 2/4/7/14/21/30); why-cancel e-mail+push every 2 d (≤ 2). All in the learner's time zone,
  respecting `reminder_prefs.email/push`, never blocked accounts. Cancellation: `CancelAsk` pop-up (reasons + note, "Keep my subscription"
  → Billing) → `cancel_feedback`. Admin: **/admin/growth** (segments, potential customers by score + CSV, pop-ups/pauses/messages counts,
  cancellation reasons, the rules), **/admin/squads** + `/admin/squads/[id]` (every squad, owner + plan, members' level/minutes/streak, same
  ranking as the app), user profile "Engagement" card (score, usage, every nudge/pause/message with delivery result, cancel reason, squad).
  Privacy (usage signals, retention) + Terms (30-min pause on free practice) updated.
- 2026-12-19 (b): **Max 2 notifications a day + one upgrade e-mail + real leaderboard** (user). Engine changes (in migration 20261219000100,
  applied live): upgrade e-mail+push **once ever** (after 15 sessions or 120 min in 7 days); morning push `msg_daily` (08:00–10:59 local) for
  everyone who hasn't practised yet that day, worded from streak / days away (`lib/engage/messages.ts`, rotating EN/FR lines with emojis, first
  name only); evening = the streak reminder at the learner's chosen time (`reminderCopy(kind, n, locale, name, date)`, emotional rotating
  lines), or a come-back push after 7+ days away; come-back e-mails skip days a streak e-mail went out. Migration 20261219000200 (pending
  approval when written): `leaderboard_global(week|all)` (learners with ≥ 5 min in the period, by minutes then sessions; first name + last
  initial via `private.lb_name`, never e-mail; opt-out `leaderboard_prefs` / `leaderboard_set_hidden`), admin_users `push` count + filters
  push_on/push_off, no "at risk" streak push on a day the practice reminder went out. UI: `components/squad/GlobalLeaderboard.tsx` on the
  Squad page for every plan (podium, scrolling list, your rank pinned, This week / All time, "Show me on the leaderboard"); sample squad
  removed. Admin: bell badge "on/off" + filters in Users, "Notifications on/off" badge on the profile's Devices card. Privacy lists the leaderboard.
- 2026-12-20: **Cancellations in admin + win-back** (user: see who cancelled / turned off auto-pay, find them by search, message them).
  `private.cancel_state(user, live_only)` (migration 20261220000100): `autopay_off` = paid subscription still active but not renewing
  (when it was turned off, access end date) or `cancelled` = paid subscription ended and not paying again. Admin: red badge in Users
  ("Auto-pay off · ends …" / "Cancelled …"), filters "Cancelled or auto-pay off" / "Auto-pay off" / "Cancelled" (`?filter=cancelled_any`),
  typing "cancelled" or "auto-pay off" in the search box finds them; user profile banner + Subscription tab rows (Auto-pay on/off, turned off,
  ended); Subscriptions page "Cancellations" card (`admin_cancellations`: when, plan, paid, their reason, win-back messages sent).
  Messages (`engage_messages_claim` (a), live Stripe only, 10:00–20:59 local, e-mail + push per prefs): auto-pay off → from day 1 after
  turning it off, every 3 days, at most 3, only while access lasts (→ /app/billing to turn it back on); cancelled → days 1, 7, 21 after it
  ended (→ /app/plans). Copy in `lib/engage/messages.ts` + `cancel_why` template (stage + nth), warm, never shaming. The same migration fixes
  `engage_messages_claim` failing since 19 Dec (`kind` variable vs column → `#variable_conflict use_column`): no engagement message had been sent.
- 2026-12-20 (b): **Leaderboard live + compact** (user: leaderboard not working, make it live, smaller, nicer). Cause: migration
  20261219000200 had never been applied (approval timed out), so `leaderboard_global` didn't exist. Applied together with 20261220000100
  (cancellations + message-engine fix) and 20261220000200 (names: Google first name + initial when no profile name; e-mail-only sign-ups stay
  "Learner"). Live check: 111 learners this week, 123 all time. UI (`GlobalLeaderboard`): at the top of the Squad page for everyone; "Live"
  badge, refresh every 20 s while visible + on tab focus, "updated just now"; your rank card (#19 of 111 · minutes · sessions · "6 more min to
  pass #18", `gapToNext`); top 3 as one row of medal cards; rank 4+ in a 320 px scrolling list (top 3 not repeated); your row pinned when
  scrolled away; compact "First name + initial only · Show me" footer. Squad upsell card made smaller.
- 2026-12-20 (c): **Leaderboard redesign (podium look) + "turn on notifications" reminders** (user sent game-style leaderboard references).
  `GlobalLeaderboard`: French Blue panel (title, Live badge, white pill tabs This week / All time, "You're #19 of 111 · N more min to pass
  #18"), podium 2 · 1 · 3 with avatars ringed gold/silver/bronze, crown on #1, white time pills, blocks that rise (1 = Signal Red, 2/3 =
  #1B4A86); white sheet with rounded row cards (rank 04…, avatar, name, sessions + streak chips, time); floating "You #19 ↓" pill jumps to
  your row. No gradients. Notifications off: e-mail `push_on` (EN/FR, 4 rotating subjects, iPhone gets the Add-to-Home-Screen steps, button
  `/app?push=1` always opens PushPrompt) via `engage_messages_claim` step (b2): active ≤ 14 days, joined ≥ 1 day, e-mail reminders on, no
  push device; every 2 days, at most 4, 10:00–19:59 local, never on a day another engagement e-mail went out; stops once a device is on.
  PushPrompt "Later" now hides it for 2 days (was 7). Migration 20261220000300 (kind `msg_push`, rules push_on_every_days/push_on_max), applied live
  20 Dec (dry run: 202 active learners with notifications off; 30 in their 10:00–19:59 window at that moment).
- 2026-12-21: **Instructor marketplace** (team brief "Parlé 7 Instructor Marketplace"). Learners pick a French instructor for one-to-one help;
  everything stays on Parlé 7 (chat, notes, Google Meet sessions). Learner: `/app/instructors` ("Launching soon" + Notify me until staff
  publish one, then a bento directory), `/app/instructors/[slug]` (profile + Connect → first message), `/app/instructors/messages` (chat / notes /
  sessions). Instructors get no account: staff send a private dashboard link `/teach/dashboard#k=<key>` (sha256 stored, same pattern as creators)
  → `/api/teach/portal` (service role) to read/answer learners, schedule a session (they make the Meet at meet.google.com/new and paste it; link
  validated) and share notes. Every message/note is checked by `private.contact_scan` (e-mails, phones ≥ 9 digits, links except parle7.com,
  WhatsApp/Telegram/…, PayPal/UPI/Interac/…, @handles): the parts are hidden (•••) and a flag with a 600-char excerpt goes to staff; staff never
  see chat content otherwise (counts only). Learners shown to instructors as first name + initial, exam, exam month. Reviews only after a past
  session. Public `/teach` + `/fr/enseigner` application form → `instructor_applications` (submitted → in_review → needs_info/approved/declined,
  status e-mails, nothing goes live by itself, applying free). Admin `/admin/instructors` (+ `[id]` editor: photo/résumé upload, publish needs
  photo+headline+bio+years). E-mail digest of unread messages to instructors via the 15-min cron (2 h throttle). No money/fees yet (team will
  decide). Migration 20261221000100_instructors. Typing dots: each open chat sends one tiny request every 2 s ("I typed in the last 4 s" + "is
  the other side typing?"); the server keeps one timestamp per side on the thread (`*_typing_at`, migration 20261221000200), typing = stamp < 6 s old
  and newer than their last message. Messages arrive by polling (4 s), not sockets; TLS in transit + Supabase encryption at rest, NOT end-to-end
  (the server must read messages to hide contact details).
  Instant layer (`lib/instructors/live.ts`): Supabase Realtime broadcast on `ithread:<thread id>` carries only signals (msg / typing / read,
  never text); the receiver fetches through the secured RPCs. Measured live 21 Dec: messages 0.3–0.7 s, typing dots < 50 ms. Polling (4 s) +
  DB typing ping stay as fallback. "Sending…" bubble at once, live "Seen" under your last message (not stored). Staff preview: DRAFT instructors
  are visible/connectable to staff only (migration 20261221000300). E2E: two-browser test on www.parle7.com (scratchpad chat/e2e.js), test data deleted.
- 2026-12-22: **Examiner voice read its instructions aloud (fix)** (user video, TEF Section B calm practice). Gemini speech was sent a long English
  direction paragraph + the French line and can read the direction. Now (1) one short direction in the model's own format (`Say in a warm,
  natural voice, in …:`), (2) every recording is checked before it is stored (`lib/ai/tts-check.ts`, tested): length must fit the French text
  (≈12 letters/s, ×1.6 + 2.2 s) and a transcript (fast Gemini) must contain the text and no instruction word / "Speaker" / extra words;
  (3) a rejected styled take is redone from the bare French text; if nothing passes the route fails and the device voice speaks — a bad file
  is never stored. `clipKey` version v2 → every old clip is re-recorded (cron warm + on demand). AI examiner lines go through
  `lib/ai/examiner-guard.ts` (strip labels/stage directions, reject instruction fragments or English → engine line).
- 2026-12-22: **Creator dashboard = counts only** (user: no Parlé 7 revenue on a creator's page). `creator_portal` (migration 20261222000100)
  returns clicks, people, sign-ups, joined, paying learners, code uses, daily/sources counts, codes (own offer terms) and joins as
  day/how/source/paying — no revenue, sales, discount given, amounts paid, plans or commission money (commission earned would reveal revenue).
  Page headline = paying learners; the creator e-mail no longer mentions commission. Each link reads only its own creator (hash → one row);
  checked live on all 5 creators. Staff still see money in /admin/creators.
- 2026-12-22: **Reminder cadence + server inbox** (user). Migration 20261222000100… `20261222000200_reminders_cadence`: notifications off on every
  device → `push_on` e-mail + in-app message every 2 days (≤ 15, learners active in the last 30 days); not on the home screen → push + in-app
  message every 2 days (≤ 15, from day 1, no e-mail); heavy free users → push + in-app every 4 days (≤ 10, e-mail only the first time); at most
  2 engagement messages per learner per local day (`engage_max_per_day`). In-app copies go to `public.notifications` (kind `reminder`,
  `private.engage_inbox`); the app's inbox merges them (`my_notifications` / `my_notification_read`, ids `s:<uuid>`) with an action button
  (Turn on notifications / Show me how / See the plans). Live 22 Dec: 303 learners active in 30 days, 260 without notifications, 234 not on the
  home screen, 2 heavy free users.
- 2026-12-23: **Speaking overall = anchored, never an average** (team rule). `lib/speaking/overall.ts` `anchoredOverall`: anchor = lowest of
  grammar / vocabulary (lexicon) / task; the other criteria (coherence, fluency, pronunciation, stronger core ones) move it by half the gap,
  up by at most +1 (ceiling = anchor + 1: grammar NCLC 3.x never ends above 4.x), down with no floor. Used by the preview scorer, every grader
  vote and the AI merge; the uncertain range's top is capped at the ceiling too. AI prompt: fluent delivery must not raise grammar/lexicon/task.
  Same rule for **writing** (preview scorer votes + consensus, AI merge per criterion then anchored; writing prompt says the same).
- 2026-12-23: **Sign-in codes not arriving (fix)**: Brevo is on the FREE plan (300 e-mails/day, `/api/email/status` now shows `plan` credits +
  today's delivery counts). The engagement/reminder e-mails used the whole day's allowance (314 requests on 23 Dec), and codes asked later were
  accepted by Brevo but never delivered (10 e-mail sign-ups since 22 Dec never got in). Now `lib/email/brevo.ts` `emailCreditsLeft()` (Brevo
  /account, cached 60 s, counted down per send) + `bulkAllowed(reserve)`: streak/review/engagement e-mails only while > 150 left, sign-in alert
  e-mail > 100, instructor digest > 40; codes and payment e-mails always go. When 0 are left, `/api/auth/email-code` answers `fallback:
  daily_limit` and the browser uses Supabase's built-in mailer (only a few/hour). Sign-in error now points to Google. Real fix = paid Brevo plan.
- 2026-12-23: **Speaking: no echo, instant voice, better understanding** (learner refund e-mail: AI misunderstands, 5–7 s before the
  examiner speaks, examiner repeats things). Causes: (1) the AI phrasing prompt said "ALWAYS start by repeating one of the candidate's
  words", so the examiner echoed the learner before each question, and every rephrased line was a new sentence recorded live
  (Gemini speech + transcript check = 5–15 s); (2) a simulated 1.8 s "thinking" wait still ran on the live app; (3) Chrome's recogniser
  was trusted at ≥ 0.6 confidence and mishears accented French. Now: AI phrasing OFF (`NEXT_PUBLIC_AI_EXAMINER=1` to re-enable) → the
  engine's own lines; `examinerSentences` splits every line into sentences, each one shared recording (speaker "" → same file for every
  examiner of that voice/accent), fetched in parallel and played back to back (`sayExaminer`: 2.5 s for the first, 1.5 s for the next,
  else device voice from there); `scenarioSentences(scenario)` (opening, questions, objections, answers + `EXAMINER_STOCK`) is prewarmed
  on the setup screen, 2 at a time; the warm cron records `examinerClips()` (stock × 3 accents × 2 voices) before listening clips; a test
  plays every scenario and checks every spoken sentence is in its prewarm list. Single-voice recordings are made from the bare French
  text only (no direction that could be read aloud) and checked by length only. Conversations always use server transcription
  (`useRecorder({ serverFirst })`, browser text only as a 9 s backup); transcribe route budget 14 s / 8 s per model.
- 2026-12-24: **New Gemini key** (owner's new Google AI Studio project; billing being added). `GEMINI_API_KEY` in Vercel replaced on 24 Dec
  (the old key is no longer used anywhere — every AI route reads only this variable). Verified live after redeploy: /api/ai/status lists 5 text +
  5 speech models; Soya self-test 8/8 (0.7–2.2 s); speech self-test: natural recording → AI listener heard it verbatim (92%), wrong-sentence 4%;
  warm job recording examiner sentences (free-tier 429s until billing is on; it stops and resumes every 15 min). Warm job records 2 at a time (the speech per-minute limit is shared with live learners; Tier 1 still hits 429 at 4).
- 2026-12-24 (b): **Expressive examiner voice** (billing on). Examiner sentences carry `delivery: "examiner"` (Stimulus field → `/api/tts/clip`
  body → own file set `clipKey(…, "v3-examiner")`): first take = short direction "Say this like a warm, friendly examiner chatting with a
  candidate, with real human expression and natural intonation, in <accent>:" — always transcribed and rejected if any direction word is heard
  (LEAK list extended, tested) — then the bare French text as the safe second try. Listening clips unchanged. Warm job records examinerClips()
  with the same delivery.
- 2026-12-24 (c): **TCF/TEF examiner rebuilt** (user: TCF repeats the same follow-up, doesn't answer like a human, robotic voices).
  `lib/speaking/examiner.ts` chooses among prepared lines (`examiner-lines.ts` reaction/follow-up banks; `tcf.ts` = 22 TCF scenarios) and
  never says a sentence twice in a session (`ExaminerState.said`, `pickFresh`) unless asked to repeat. Task 1 has one tailored follow-up per
  answer (`follow`), thin-answer limits depend on the level, `tutoie` sets tu/vous, `closing_fr` closes. The AI only LISTENS
  (`/api/ai/examiner` → `ExaminerInsight`: wants, mood, thin, covered, choice, slots, answer_fr; 3.5 s, fast models, validated in
  `lib/ai/examiner-insight.ts`); late or down → rules alone. `NEXT_PUBLIC_AI_EXAMINER` is gone. `lib/speaking/pick.ts` rotates topics
  (`p7.speak.recent`). `POST /api/ai/examiner/selftest` (Vault cron key) plays a session and lists sentences said twice.
  Voices: one shared set for all accents (`EXAMINER_ACCENT`), finished recordings always play (`{ready}` lookup on /api/tts/clip; the 2-minute
  pause now only stops NEW recordings), an unrecorded reaction is skipped rather than said by the device voice, 3.8 speech models never get the
  "Say warmly:" cue (`examinerPlan`), live lines use `fast`. Warm order: TCF, TEF, story, listening.
  E-mail: on a paid Brevo plan the last 1,000 credits are kept for codes and payments (`MONTHLY_RESERVE`); `/api/email/status` with the cron
  key adds `codes_7_days` (sent/delivered/opened).
- 2026-12-24 (d): **Brevo = the paid account (Starter, 5,000 e-mails a month)**; `BREVO_API_KEY` in Vercel replaced on 24 Dec, templates and
  sender unchanged. Reminders are paced (`lib/email/budget.ts`, tested): (left − 1,000 kept for codes and payments) ÷ days to renewal = the
  day's total after which reminder/review/engagement e-mails wait until tomorrow; codes and payment e-mails always go; sign-in alerts and
  the instructor digest only respect the 1,000 reserve. `/api/email/status` with the cron key shows `budget` and `domain_listed`; `POST` (cron
  key) asks Brevo to authenticate parle7.com and returns each DNS record's state (DMARC is `quarantine`, so an unauthenticated domain = spam).
- 2026-12-24 (e): **Reminders check**: iPhones refused every morning push (Apple answers 400 when the `Topic` header can't be base64: "daily" has
  5 characters) → `pushTopic()` pads it. The "turn on notifications" e-mail now also carries the home-screen steps for anyone who hasn't added
  Parlé 7 there (one e-mail, not two). Streak e-mails use at most half of the day's allowance and "practice" ones go every third day per learner
  (push stays daily). Migration 20261224000100 (`engage_messages_claim(p_limit, p_emails)`: an e-mail that can't be sent no longer uses up the
  learner's turn; longest-waiting first) is applied live; on a database without it the route falls back to the old call (PGRST202).
- 2026-12-24 (f): **Fewer reminder e-mails, codes always first** (owner: 5,000 a month is the budget, codes must never be limited). E-mails: "turn on
  notifications + home screen" every 5 days (was 2), come-back on days 2/7/21 (was 2/4/7/14/21/30), streak every third day; about 110 a day against 129
  of room. Push, the in-app pop-up and the home-screen reminder keep their pace. Codes ignore the pacing, keep the last 1,000 credits with payments, and a failed send is retried once before
  Supabase's own mailer. Migration 20261224000200 (rules only).
- 2026-12-24 (g): **Smart reminder e-mails + review card on Home** (owner: streak e-mail every day, "turn on" every 2 days, more come-back days, only
  if 5,000 a month holds). At most ONE reminder e-mail per person per day, in this order: (1) a streak that can still be saved = every day at their
  reminder time, longest first, may pass the day's allowance by half (`STREAK_SHARE`), never the 1,000 reserve; a streak that already ended gets the
  push only; (2) practised today/yesterday with notifications off = "turn on notifications + home screen" every 2 days; (3) away 2+ days = come-back
  on days 2, 4, 7, 9, 12, 14, 30, carrying the same phone steps (`phoneSteps`), moved by up to 2 days on a full day, people away < 4 days first. Why: the
  "turn on" e-mail went to 259 people and 7 turned them on, so it goes to people who are practising. Reminder e-mails carry a signed one-tap
  "Stop these e-mails" link + List-Unsubscribe headers (`lib/email/unsubscribe.ts`, `/api/email/stop`; GET only shows a button), so people don't
  press "spam" (codes come from the same address). `ReviewCard` = first thing on Home from the 2nd day of use until a review is sent (✕ = hidden
  today), source `home` in /admin/ratings; it replaces the automatic pop-up (sheet still opens from the e-mail and the profile).
  Migration 20261224000300_smart_reminder_emails applied live 24 Dec.
- 2026-12-24 (h): **"Start from zero" first everywhere** (owner: it is the feature people choose). Laptop sidebar: `components/course/StartZeroLink.tsx`,
  the only coloured row, above Home (ordinary row once the course is complete; `short:` variant tightens the sidebar on ≤ 760 px screens). Home: the
  green card right under the greeting; the advent gift card is gone from Home (`/app/advent` still exists). Path page: one big Start / Continue button.
  Nudges (`MotivationRunner`): notifications on → real notification through the service worker, nothing inside the app; off → small white
  phone-style banner at the top, phones only; laptops only the bell. Lessons: place kept on the device (`lib/course/resume.ts`,
  `n7.mock.lessonPlace`, 7 days; not the final test); a save that fails is queued (`n7.mock.basicsPending`) and sent on the next read (same `ref`);
  speaking stops by itself at 7 s, says when nothing was heard, and "I said it, continue" goes on without a mic (not scored); a browser
  transcript that would be marked wrong gets a second listen on the server; "10 $", "8 h", "20" count as the French words
  (`digitsToWords`); options never hold two right answers (`sameMeaning`: hi/hello, mother/the mother). Lesson audio is still the device's
  French voice. Of ~140 people who opened the course in 14 days ~67 never finished lesson 1, half of them left in under a minute.
- 2026-12-24 (i): **Guided Speaking v1** (released 24 Dec at the owner's request; the 11 approved recordings are still missing, so "Listen" says so). `/app/speak` = two choices: Guided Speaking
  (`/app/speak/guided` picker → `/guided/[lesson]`) and Exam Practice (the old hub, now `/app/speak/exam`; task and session links unchanged).
  Lessons are data only (`lib/guided/lessons.ts`; ids are permanent, planned lessons never open); one player for all (`components/guided/GuidedPlayer.tsx`),
  flow = `lib/guided/flow.ts` (attempt numbers, so late answers are ignored). Feedback = `lib/guided/feedback.ts`: clear / ONE word / none + reason, never a
  score; only the AI listener with its blind transcript counts (not Lingolix). The paragraph is never checked (own name, age, city would come out as
  mistakes): record, play back, finish. Model clips = approved files in `public/audio/guided/<lesson>/<step>.mp3`; never a computer voice.
  Complete = `practice_results` ref `guided:<lesson>:<stamp>`, no score. Access = Pronunciation's daily use; the two menus are free.
- 2026-12-24 (j): **Examiner voice + exam fixes**. Measured: only 271 of 578 examiner sentences had a recording (TEF almost none), so TEF
  used the device's robotic voice; loudness varied by about 9 dB between sentences with ~0.6 s of silence between them. Now `lib/ai/tts-polish.ts` gives every
  recording the same loudness and a short pause; `EXAMINER_CLIPS` = v5, and v4 files keep playing until each has its v5 (the warm job polishes the old
  recording, no new one is made); one-word feelings per kind of line (`examinerCue`: cheerfully / gently / playfully / curiously / warmly, all in the
  read-aloud check); warm job runs up to 5 minutes instead of 50 s. Engine: "c'est combien déjà ?" gets that fact again; no "chouette" for an
  argument; TEF B skips objections already answered (max 2) and really says the first prepared one; a reaction never starts with the same word as the
  next line. The silent unlock clip was an empty WAV that Firefox refused. `/api/speech/selftest` also reports silence and noise (`guided`).
  Browser tests: Firefox (conda-forge build + geckodriver) and WebKitGTK (`webkit2gtk-driver`, Safari's engine, not Safari itself) over WebDriver.
- 2026-12-24 (k): **Guided Speaking v2** (team test: Listen silent, empty-looking screen, checks run out, only one lesson). 20 lessons (A1 8 · A2 7 · B1 5, 10
  sentences each, `lib/guided/lessons.ts`), opened one by one (`isOpen`: first, finished, or right after a finished one); the picker looks like Vocabulary.
  Model voice = the examiner's natural recordings (`useModelVoice` → `sayExaminer`, `slow` = 0.7×, device voice only as the last resort), prepared for the whole
  lesson on opening and by the warm job (`guidedClips`: A1 first, then the examiner, then A2/B1); this replaces "never a computer voice". The next sentence plays by itself after
  Continue. Player = two speech bubbles + everything to tap at the bottom. "1er / 2e" count as words in the checker. The French of lessons 2–20 still needs a
  fluent speaker's review. Pronunciation checks a day: 40 free, 300 on a plan, 600 staff (was 15 for
  everyone; `supabase/migrations/20261224000400_pronunciation_quota.sql`, applied live 24 Dec; test `pronunciation_quota_test.sql`).
- 2026-12-24 (l): **One fixed voice per speaking character (ElevenLabs), no more voice changes mid-session** (owner: some examiners good, some robotic, good ones turn bad or
  change words). Measured: 112 of 578 examiner sentences had no recording (Jean-Philippe, Luc, Amina, story) → made live or said by the device's robotic voice; five Gemini
  speech models + no fixed timbre → the same person sounds different per sentence (similarity 0.37–0.48 between recordings, 0.62 inside one); one file spoke its
  "Say warmly" cue. Now: `lib/speaking/cast.ts` (persona → ElevenLabs voice id), `lib/ai/eleven.ts` (`ELEVENLABS_API_KEY`, server only; model `eleven_multilingual_v2`, one
  setting for all lines; `castPath` = own file set, a changed voice id/setting is re-recorded). The warm job records `castClips()` first (~36,000 characters once; each
  take is transcribed, at most one retake). A session uses the character's voice when ≥ 90% of its sentences are recorded, else the earlier shared pair; the set is fixed for the
  whole visit (`voice_set`), never mixed. `sayExaminer` starts a line only when all its sentences are there; a character already heard never becomes the device voice (missing
  sentence = read on screen, message shown). Gemini examiner lines: bare French only (cue removed), prepared ones transcribed; ten bad recordings are retired (`REDO`).
  Live since 24 Dec, 18:36 UTC (Creator plan, new key). Each voice has its own pace and steadiness in `cast.ts` (`speed`, `stability`): the library voices talk at 20–23 letters a
  second, learners get about 17; only what differs is part of the file name, so changing one character re-records that character only. Marc's first voice (Greg) jumped in pitch in 23% of
  sentences and was replaced (Julien). Of two takes the one that matches the text is kept, else the first. A prepared sentence costs nothing to play again.
  `factsAsked` (examiner.ts): a role-play fact is found by the scenario's own words, singular or plural, then by everyday synonyms ("Quels sont les horaires ?").
  Without the key everything runs on the shared pair. /admin/voices shows each character, how much is recorded and plays five sentences.
- 2026-12-24 (m): **Instructor test site** (branch `instructors-test` only, NOT on main; its Vercel preview is the link the team tests). `lib/demo.ts` flag, set in next.config only for that branch or
  `NEXT_PUBLIC_INSTRUCTOR_DEMO=1` locally, never when `VERCEL_ENV=production`: Supabase off, every `/api` address closed, other pages redirect, data = `lib/instructors/demo/*` in the browser (all windows of one
  browser share it). `/instructor-test` = start page, red "Test" tab = switch person / move a session in time / reset. New there: session payments (`lib/instructors/money.ts`, tested: price → held → released after
  the learner confirms or 48 h → paid out; commission 20% proposal; full refund until 24 h before or if the instructor cancels; a reported problem blocks the money until staff decide), Meet link withheld until paid,
  Earnings, admin Payments, and a stronger `contactScan` (spelled-out, spaced, other scripts, numbers sent in pieces). Before release: Stripe Connect, DB migration for prices/payments, and the same rules in SQL `private.contact_scan`.
- 2026-12-24 (m): **Speaking: fast check, everything said is written down, first-tap mic** (owner: correction too slow, wrong sentences not caught, first
  tap turns the mic off). Measured before: 4.5–5.1 s a check, and a wrong sentence got "No feedback". `scoreAi(…, quick)` (guided lessons, form field `quick=1`):
  a blind transcript with its English and a sound score (one number per word) run at the same time; under half the words said = answered at once; a sound score more than
  1.2 s behind the transcript is left out (the words that were said count as clear). Small models only transcribe: they score a wrong sentence 95, so `gemini-3.5-flash` scores
  (3.8 refuses `thinkingLevel: "minimal"`). `generateSoon` starts the backup models after a moment instead of a whole timeout; `guard` reads account and access together;
  one copy of the recording is uploaded. `lib/speech/heard.ts` `compareHeard` marks each heard word right or wrong; feedback kinds: clear / tip / wrong / none.
  Mic: `lib/speaking/vad.ts` ignores the start chime and short noises, the recording stops by itself after the sentence, "opening" shows a spinner, a second tap within 500 ms is
  ignored, the learner may speak over the examiner. Examiner: English, off-topic or meaningless answers get a spoken reaction (`ASK.notFrench`, `ASK.offTopic`, max twice per
  question); calm practice also shows a correction card (`SpeakingTurn.correction`), exam mode keeps corrections for the result. Timing check: `POST /api/speech/selftest` `{"bench":[{say,target}]}`.
- 2026-12-24 (n): **Refunds in the admin panel** (owner request). `/admin/refunds` (super admins, new permission `subs.refund`): search everyone by name / e-mail,
  whole payment or a typed amount, reason + team note, a check screen, then Stripe refunds the original card or account; history with who / when / why / e-mail.
  `POST /api/admin/refunds` → `admin_refund_start` → `sendRefund` (`lib/billing/server/service.ts`, idempotency key = request id) → `billing_apply_refund`. Whole latest
  payment = plan cancelled at once; otherwise a tick turns auto-pay off. E-mail says "sent, 5–10 business days, reply with your statement if it isn't there" (never
  "deposited": only the bank knows). Fixed on the way: a partial refund removed the whole payment from revenue, a failed refund stayed deducted, refunding an old payment ended
  the current period. Migration 20261224000500_admin_refunds; details in docs/billing.md.
- 2026-12-24 (o): **Speaking news to everyone who tried speaking** (owner request, one-off). `POST /api/engage/speaking-news {"round":1|2}` (Vault cron key; `{"dry":true}` only counts)
  → e-mail `speaking_news` + push + in-app message for learners with a speaking or pronunciation session; e-mail and push choices respected. No migration: the in-app row in
  `notifications` has a fixed id per person and round (sha256), so inserting it is the claim and nobody gets a round twice; `bucket` = `speaking_news_1|2`, `arm` = sent / failed / off
  (failed ones are tried again on the next call). Round 1 on 24 Dec, round 2 a day later by a one-time pg_cron job. These e-mails keep the 1,000 reserve but don't
  count in the day's reminder allowance (`SPEAKING_NEWS_TAG`), so streak e-mails still go out. Logic + tests: `lib/engage/server/speaking-news.ts`.
- 2026-12-24 (p): **"App not working" at 23:45 UTC + Christmas smears**. The database stalled for about a minute (sign-in renewal 28 s, admin overview and `streak_me` timed out):
  busy learners and admin, three cron jobs starting together, and the voice job asking storage for 1,134 files one by one (every 15 minutes; a speaking session asked for up to 120).
  Now `clipsThere(paths, fresh?)` in `lib/ai/tts-store.ts` reads the stored list 1,000 names at a time and remembers it (a missing file is looked up again after 2 minutes). Never check many
  files with `clipExists`. Christmas: `Snow.tsx` wipes the whole canvas and sets its scale every frame (a phone can hand the canvas back with its scale lost: flakes left smears at the quarter
  line); `decorFor(path, focus)` decides per screen: /onboarding has light snow only, no lights over its progress bar and no ❄ button over Back; phone lights are smaller and not tappable.
- 2026-12-27 (c): **Creators see their total earnings** (Jatin; replaces "counts only" of 22 Dec for this one figure). `creator_portal` returns
  `earnings {total_cents, each_cents}` = the same commission staff see (`private.creator_commission`); `each_cents` only for a fixed amount per learner. A percentage is never sent
  (total ÷ percentage = our revenue), nor is any revenue, sale or plan. No commission set = null, headline stays paying learners. Migration 20261227000300_creator_earnings.
- 2026-12-27 (b): **New teacher profiles wait for the team** (Jatin). Publish on a draft = `instructors.review_at` (sent; "Send for approval" in the dashboard), nobody but staff
  sees it. Admin → Instructors shows "waiting for your check" → the instructor page has `components/admin/TeacherReview.tsx`: see it as learners will, **Approve and publish** (live + e-mail)
  or **Ask for changes** (`review_note`, e-mail kind `fix`, shown at the top of the teacher's editor; they send it again). `admin_teacher_review(id, ok, note, seen)`: approving needs the
  `updated_at` that was read (`conflict` if the teacher changed something since). Only the first time: later changes by a live teacher show at once and the team is told; hiding and
  showing again needs no check; an archived teacher restored as a draft is checked again. Migration 20261227000200_teacher_review.
- 2026-12-25: **French from zero: 4 free lessons, then Premium** (owner request). `lib/course/access.ts` (`FREE_LESSONS`, `needsPlan`; tested): lessons 1–4 (all of
  unit 1) are free, the other 24 and the final test need a plan; a finished lesson can always be repeated, and the final test stays open for whoever finished all 28 before.
  Finishing lesson 4 for the first time leads to lesson 5's address, which shows `LimitScreen kind="course"` with the plan cards. Path, Home card and guidebooks follow the same rule;
  free lessons never wait for the plan check. Server: `practice_record` ignores a course lesson without access (`private.course_open`, migration 20261225000100_course_free_lessons,
  test `course_free_test.sql`); if FREE_LESSONS changes, change `private.course_free` too (a test compares them). Plan lists, FAQ, Terms and llms.txt say "first 4 lessons".
- 2026-12-25 (instructors, branch `instructors-test` only): **Instructor profile rebuilt from the owner's sketch** (portrait + About · name, 4 facts, Book demo · Services with
  prices + Availability · Reviews and results with side arrows · Ask a question + Message · footer). `components/instructors/{ProfileSheets,ReviewsRail,AskCard}.tsx`;
  `lib/instructors/intro.ts` (services, weekly hours → open demo times, tested), `ask.ts` (instant answers only from the profile and our rules; anything else is offered as a
  message, never made up). Demo = one free 15-minute Google Meet call per instructor: learner picks a time, instructor confirms by pasting a Meet link (`accept`). Demos carry no
  money and don't open reviews. Staff edit services and hours in the admin profile editor. Going live needs `services` + `hours` columns, demo booking RPCs and Stripe Connect.
- 2026-12-27: **Teacher accounts, services and manual payouts: TEST SITE ONLY** (branch `instructors-test`, `INSTRUCTOR_DEMO`; nothing on the real site changes). Approve →
  e-mail `instructor_account` → `/teach/account#i=` (own password) → `/teach/sign-in` → `/teach/dashboard` tabs Home / My profile (`components/instructors/studio/ProfileEditor.tsx`:
  parts, preview, publish) / Earnings / Parlé 7 team (requests, agreement). Rules shared by editor and store: `lib/instructors/teacher.ts` (`missingFor`, `problemsIn`, `diffProfile`),
  agreement text `lib/instructors/agreement.ts` (a new version must be signed again before publishing). Money: learners pay Parlé 7's own Stripe account, 10% commission, paid by hand
  on the 1st / 15th, 7 days after a session, "Mark as paid" in Admin → Instructors → Payments; hosting $19 a month after a free month, first five never (`lib/instructors/money.ts`).
  Team: Updates tab (before / now, requests), account card, Pause (`held`: only the team brings it back). Data = the browser (`lib/instructors/demo/{store,account,team}.ts`), e-mails shown
  at `/instructor-test/mail`. `teacher` in `portal-client.ts` and `data.admin.teachers` are null on the real site.
- 2026-12-27: **Teacher accounts + paid services** (released on Jatin's word, 27 Dec; migration `20261227000100_teacher_accounts` is live, sent in five parts
  `teacher_accounts_1…5`, compared function by function with the file). Approve = one e-mail with a link to choose a password (`/teach/account`), then `/teach/sign-in` and `/teach/dashboard`: profile editor, services, hours, preview, sign the
  agreement (`lib/instructors/agreement.ts`; a changed text = new `AGREEMENT_VERSION`, everyone signs again), publish. Own small login, not Supabase Auth: PBKDF2 (`server/password.ts`),
  session key stored as sha256. Rules live in `lib/instructors/teacher.ts` + SQL; routes `/api/teach/{account,studio,portal}`, learner money `/api/instructors/pay`. Payments have one switch, for super
  admins, in Admin → Instructors → Payments (`instructor_settings.payments_on_at`). Learners pay Parlé 7's own Stripe account (metadata `kind: "instructor"`, handled before plans in the
  webhook); 10% commission, card fee on us; money held until the session is done, payable 7 days later on the 1st / 15th, sent BY HAND and then "Mark as paid". $19/month from the second month, first
  5 to publish never. Every publish/change → Admin → Updates, admin bell and an e-mail to `TEAM_EMAIL` (default hello@parle7.com; changes within 30 min grouped). SQL test `teacher_accounts_test.sql`.
  The invented-data test site uses `INSTRUCTOR_DEMO` (`lib/demo.ts`), only on that branch.
- 2026-12-27 (d): **Every teacher photo looks the same** (Jatin): `lib/instructors/portrait.ts` puts the REAL photo (never an AI face, never retouched) on the pale blue of the
  cards (#dce6f5) with the head always the same size and place (`portrait-crop.ts`, tested). Runs in the browser with the files in `public/portrait` (MODNet + a small face finder +
  ONNX Runtime, licences in NOTICE.txt, ~22 MB, loaded only when a photo is picked); only the finished 800 px JPEG is uploaded. Used by the teacher's editor and
  /admin/instructors; "Match background" there redoes an older photo. Refused with a plain reason: no face, two people, too small, cropped too tightly. If a
  browser can't run it, the photo is only cropped. Brightness is not evened out on purpose: that would change skin tones.
- 2026-12-27 (e): **Exam advisors** (Jatin): a tick box in both profile editors marks someone who gives exam advice and doesn't teach. Stored as the format `Exam advisor`
  (`isAdvisor` / `asAdvisor` / `roleLabel` in `lib/instructors/shared.ts`) with years_teaching 0, no database change; cards and profile say "Exam advisor" instead of the years.
- 2026-12-27 (f): **Teachers card on the phone Home** (Jatin: 9 in 10 learners are on phones, where teachers were only in the Menu). `TeachersCard` + `lib/instructors/home-card.ts`:
  "coming soon" with Notify me until the first teacher is live, then their photos and "See the teachers"; ✕ = 7 days, and never hides the launch. "Notify me" only saves the
  person in `instructor_interest`: nothing is sent automatically, the launch announcement still has to be sent.
- 2026-12-27 (g): **Launch announcement** (wording approved by Jatin): `POST /api/engage/teachers-launch` (Vault cron key) → e-mail `teachers_launch` + push + in-app message to every learner
  once, 200 per call, "Notify me" people first; live teachers' names, photos and prices are read when it is sent. Without `{"send":true}` it only returns the finished e-mail. It refuses
  while no teacher is live or `MAILING_ADDRESS` (`lib/engage/server/teachers-launch.ts`) is empty: a street or PO box address, required by Canada's anti-spam law. `broadcast.ts` is
  the shared one-off sender (also speaking news); these e-mails carry `NEWS_TAG`, outside the reminders' daily allowance.
- 2026-12-27 (h): **Phone Home order** (Jatin): greeting, then streak and "Start from zero" as two tiles of the same size (`BasicsTile`), then the teachers card. Laptops keep the wide green
  card. People who tapped "Notify me" now see the teachers card too ("You're on the list") until they close it.
- 2026-12-27 (i): **Teachers card with the team's drawing** (`public/teach/coming-*.webp`), on phones and laptops: picture, one line, "Notify me", small "Learn more"; no other text (Jatin).
- 2026-12-28: **Actual revenue** (Jatin): `admin_net_revenue(from, to, tz)` (perm `analytics.view`, migration 20261228000100, test `net_revenue_test.sql`) = live payments after refunds − the
  referral bonus promised to creators (same rules as `private.creator_commission`; a fixed bonus counts on the day of the learner's first payment). Shown on the Overview
  (`NetRevenue`, second line in the revenue chart) and in Creators (Referral bonus, Left for Parlé 7, a Bonus column). Nothing records whether a bonus was paid out. Never on the creators' own page.
- 2026-12-28 (b): **Who tapped Notify me** (Jatin): Admin → Instructors → "Waiting for launch" opens a list (`components/admin/TeacherWaitlist.tsx`) from `admin_teacher_waitlist()`
  (perm `users.view`, migration 20261228000200, test `teacher_waitlist_test.sql`): name, e-mail, plan, level (measured skills, else "first guess") and date, linking to the profile.
- 2026-12-28 (c): **Thank-you price: Premium for $11 a month for 3 months** (Jatin: first 3 months, hot + warm, automatic, 7 days). Every free learner with a Growth
  score ≥ 35 who never paid and was active in the last 14 days gets it once; no code, it is tied to the account. **Off until staff switch it on** (Admin → Growth →
  "Thank-you price", `premium.grant`, audited). `loyalty_offers_claim` (10:00–19:59 local, ≤ 2 messages a day, called by `/api/streak/remind` through
  `lib/engage/server/thank-you.ts`) → in-app message, push, and an e-mail only once a postal address is saved there (`private.loyalty_config.mailing_address`). Checkout
  (`lib/loyalty/server.ts`): `loyalty_checkout` → shared Stripe coupon `parle7_thanks_1800_3m`, monthly Premium only, never together with a creator code, and it stops
  rather than sell at the full price. Webhook → `loyalty_paid` (from `metadata.offer`). Learner sees it on Home, Plans, every PlanCards; Billing says until when.
  Switching off keeps offers already made. Proof without charging: `POST /api/referral/sync {"offer":true}` (Vault cron key). Migration 20261228000300, tests
  `supabase/tests/thank_you_offer_test.sql` (23, practice database only), `lib/loyalty/checkout.test.ts`, `lib/engage/server/thank-you.test.ts`.
- 2026-12-28 (d): **Introduction video on a teacher's profile** (Jatin): `ProfileView` shows the teacher's YouTube/Vimeo video in its own full-width section right above
  "Reviews and results" and "Ask a question", only when a link is saved. `lib/instructors/video.ts` `introVideo()` rebuilds the player address from the id alone (unlisted Vimeo
  keys kept, Shorts tall, youtube-nocookie / `dnt=1`) and is also the check when a teacher saves the link. The button in About is gone.
- 2026-12-29: **Marketing section for teachers** (Jatin). Teacher dashboard tab `?tab=marketing` (`components/instructors/studio/MarketingTab.tsx`): their personal welcome-video script,
  filming tips, text for the post, and a form that sends back a link to the video + Instagram name + permission to edit and post it. Team side: "Welcome video" card on
  `/admin/instructors/[id]` (`components/admin/TeacherMarketing.tsx`): starter script from the profile (`starterScript`, no AI) → edit → **Send** (tab + e-mail `marketing`) → video
  received (team update `video`) → accept (`video_ok`) or ask for a change (`video_fix`). A draft is never shown to the teacher; nothing is sent without the button. No file
  upload: videos come as links. Table `instructor_marketing` (one row per teacher and item; only `welcome` so far), migration 20261229000100, `supabase/tests/teacher_marketing_test.sql` (24).
- 2026-12-29 (b): **Daily billing repair job fixed**: it had failed since 25 Dec because Stripe accepts at most 20 event types per `events.list` and `HANDLED_EVENTS` had grown to 21.
  `reconcile()` now asks in groups of 20 (`lib/billing/server/reconcile.test.ts`).
- 2026-12-29: **Teachers' full courses by the month** (Jatin: a bundle has a length, not a number of sessions). A service has either `sessions` (max 500, was 100) or
  `months` (1–24, `monthsIn` in `lib/instructors/intro.ts`; no sessions, no minutes in the editor). The learner pays the whole price at the start; it is earned in equal monthly parts from the
  first planned session on; the teacher plans any number of sessions, without a price of their own. An order has `monthly` (its `sessions` = number of months); a month = a row of
  `instructor_sessions` with `month` set, opened by `private.instr_months_open` 24 hours ahead (sweep, conversation, planning), so holding, 48 hours, problems, disputes and payouts work as for
  a session. Those rows are never listed or counted as sessions. Full refund until 24 hours before the first session, then every month that hasn't started; a reported month pauses the next ones.
  Sample site mirrors it in `demo/store.ts` (`openMonths`). Migration 20261229000200, `supabase/tests/month_courses_test.sql`, `lib/instructors/months.test.ts`. The signed agreement speaks of sessions only;
  the monthly rule is written in the service editor.
- 2026-12-29: **Teachers tab on phones** (Jatin: hard to find inside the menu): the bottom bar is Home, Practice, Teachers ("Profs" in French), Plan, Squad, Menu
  (`PHONE_TABS` in `lib/nav.ts`; the laptop sidebar keeps its Instructors row). Red when not selected; labels are 10 px below 360 px so six fit on a 320 px phone.
- 2026-12-29: **Admin → Money** (team request; budget and expenses). `/admin/money` (perm `subs.finance`), one month at a time: money in, out, left over, spending per sector against a
  budget, every line, six months back, three months of planned costs, creators' bonuses earned / paid. Automatic lines come from `private.money_auto()`: plans after refunds, our share of
  lessons once released + teachers' hosting, creators' bonuses (rules of `admin_net_revenue`), Stripe fees as an ESTIMATE (3.6% + 30¢, `private.money_auto`; no fee is stored anywhere). By hand:
  `money_entries` (once / monthly / yearly; "from this month on" splits a repeating line so past months stay), `money_budgets` (count from their month on), `money_fixes` (a difference
  on top of an automatic line, so later payments still count), `money_creator_payouts` (a payment to a creator is not a second cost). Teachers' own money is shown apart, never as income. Months are
  Toronto months, amounts Canadian cents, all changes audited (`money.*`). Migration 20261229000300_admin_money, test `admin_money_test.sql` (26), `lib/admin/money.ts`.
- 2026-12-30: **Teachers' time zones** (a learner booked a demo at 10 pm in India with a teacher who is free 6:30 am to 12:30 pm). Cause: the admin page's
  free-text field had replaced `Asia/Calcutta` with the word "India", and an unknown zone was read as Toronto. Now `lib/instructors/zones.ts`: `knownZone` gives a real
  zone or null (never a guess), and without one `openSlots` offers nothing; `ZoneSelect` is a list with the time it is there now (admin + teacher's editor);
  saving hours without a zone is refused, and a database trigger refuses anything that isn't a real zone (`bad_timezone`). Every session time carries its place (`inZone`: "Wed, Dec 30, 10:00 p.m.
  India time") on the viewer's own clock, with the other person's clock under it (`otherClock`); a learner's place is never shown to the teacher, only the time. Admin shows the
  teacher's clock, then the staff member's. Migrations 20261230000100 (zones) and 20261230000200 (both clocks in a conversation; apply after the privacy page is live);
  `supabase/tests/teacher_time_zones_test.sql` (10).
  The profile's weekly hours (and the "Ask" answer about hours) are converted to the viewer's own clock by `hoursIn` (a range keeps the day it starts on and may end after
  midnight; daylight saving of the coming week). Teachers and admin edit hours in the teacher's zone.
  BC, Alberta and Manitoba stopped changing their clocks in 2026 (summer time all year). `clockZone` counts them with a zone that never changes (Phoenix, Regina, Panama), so an outdated phone is right too;
  the live database already has the new rules. Never write an offset between provinces by hand.
- 2026-12-31: **Campaigns** (Jatin's request; Admin → Growth → Campaigns, all off until staff switch them on). New Year price: $15 a month for 3 months, then $29, 1–7 January
  (each learner's own time zone), monthly Premium, for free learners who never paid and have no $11 offer; same `loyalty_offers` table with `kind` thanks | new_year, worked out by
  `private.offer_of`, shown before any message is sent, own Stripe coupon (`parle7_newyear_…`), on the public Home/Pricing via `/api/offers/new-year`. No new $11 offers that week (`private.ny_busy`).
  One reminder for an unused $11 offer (same end date). Meet a teacher: one live teacher per Toronto day in go-live order, everyone in the app + push, e-mail to the
  `teachers_emails` most active (credits!), never a price (`teacher_card`). Sender `lib/engage/server/campaigns.ts` in the 15-min cron route; the claim functions write the in-app row first, so nobody
  gets a message twice. E-mails in `lib/email/campaigns.ts` (`tidy` cleans what teachers typed).
  Two free months for 1–2 star ratings: button in /admin/ratings, by hand and once per person (never automatic: that would reward low ratings) → `/api/admin/sorry`: monthly payers get a 100% coupon
  on their next 2 payments, everyone else 60 days of access, then an e-mail asking what went wrong. Migration 20261231000100, test `new_year_test.sql` (29).
- 2026-12-31: **Exam advisors: no demo, booked directly** (Jatin; `isAdvisor`, today Garima). The red button is "Book a session" (one service opens the
  form, several scroll to the list). `BuySheet` asks for a time (`openSlots(…, minutes)`: every hour, at least 24 hours ahead so the refund promise holds) and the
  learner's questions (required, ≤ 2,000 letters, contact details hidden and flagged like a message; a draft stays on the device through Stripe). Both are stored on
  `instructor_orders` (`questions`, `asked_for`) and shown on the order card and in the "sold" e-mail; the planning form starts at the time asked for, which stays
  taken until it is planned (`private.instr_busy`). The database refuses a demo with an advisor; `instructor_get` gives `taken` instead of `busy`. Teacher news and
  launch texts never promise a demo for an advisor. Teachers are unchanged. Migration 20261231000200, test `advisor_booking_test.sql` (14).
- 2026-12-31 (b): **Meet a teacher starts the day after going live** (Jatin): new live teachers join the line by themselves, from the next Toronto day, so every time
  zone (1 in 5 learners is in India) gets the whole 10:00–19:59 window. Before, someone going live in the evening used up their only day. Migration 20261231000300.
- 2026-12-31 (c): **Learner reviews on the landing and sign-in pages** (Jatin; decided not to ask the reviewers first). `lib/content/reviews.ts` = the only list: real
  5-star reviews from `app_reviews`, FIRST NAMES only, words exactly as written, plus the honest average of every learner's rating (4.4 from 15 on 31 Dec; team accounts
  left out). Update the numbers by hand; delete a line when someone asks. `components/marketing/LearnerReviews.tsx` (`LearnerReviews` under the hero, `SignInReviews`,
  `RatingLine`). The review forms (`REVIEW_PUBLIC_NOTE`) and Privacy now say a review may be shown.
- 2026-12-31 (d): **Premium $59 for 3 months, $99 for a year + one reminder of an unfinished payment** (Jatin). Prices: `TERM_PRICE` in `lib/billing/catalog.ts` (replaces the
  per-term percent); 6 months is no longer sold (`SOLD_TERMS`), Pro is unchanged. The 3-month plan is hidden while a learner's own $11 or $15 price is open (3 months of it cost less).
  `changePlan` to a longer term drops our own monthly coupons ($11, New Year) and refuses while the two free months run, so they never come off a year's price; a creator's
  discount stays. Reminder: learners who opened a live payment page in the last 30 days and never paid get one e-mail + push + in-app message, ever, at least 2 hours later,
  10:00-19:59 their time (`checkout_reminders_claim`, `sendCheckoutReminders`, e-mail `checkout_left`, kind `msg_checkout`); it shows their own low price if one is open. Off until
  switched on in Admin → Growth → Campaigns. Migration 20261231000400_unfinished_payments, test `unfinished_payments_test.sql`.
- 2027-01-01: **Our own low prices pay no creator** (Jatin: 2 of the $11 buyers were under Garima, $5 each). Checkout already refused creator codes at those prices, but the learner stayed
  linked to the creator. Now paying an offer (`loyalty_offers.paid_at`) removes the `referral_attributions` row by trigger (kept in `referral_attribution_changes`, via `offer`, `was`), and a
  later link or code never brings it back, also once they pay the full price. An offer that was only sent, not used, changes nothing. Migration 20270101000100_offer_no_creator.
- 2027-01-01 (b): **No creator code on the $59 and $99 plans** (Jatin). A plan that already saves against paying monthly (`savingOf > 0`) gets neither the creator's code nor the code box at checkout, and
  a creator discount on a monthly plan ends when the learner moves to one (replaces "a creator's discount is kept"). People who came through a creator's link still count and still earn commission there.
  Monthly plans and Pro's longer terms (no saving) keep the code. The offer texts say "For monthly payment" (`MONTHLY_ONLY`).
- 2027-01-01 (c): **Creators' codes are closed during the New Year week** (Jatin), on every plan, and reopen by themselves: `private.referral_live_code` gives nothing while `new_year_public()` is on, and
  checkout has no code box. Links keep counting; someone who buys at $15 still leaves the creator. Visitors from a creator's link now see the New Year banner too. The creators' dashboard and the admin link
  card say so (`lib/loyalty/useNewYear.ts`). Nothing was changed in Stripe. Migration 20270101000200_codes_closed_new_year.
- 2027-01-01: **Topics don't repeat + content drafts, step 1** (a French teacher's review: too few questions, same topics again). `lib/core/topic-pick.ts` `pickFreshTopic`
  serves writing and speaking: a topic at the learner's level they haven't done yet, else the one done longest ago; "Another prompt" (`widen`) also goes to easier new topics
  before repeating. Writing history is on the device, so it is per device. Before, writing picked at random between the two closest topics. `docs/content/step1/` = drafts, NOT LIVE
  and not imported by the app: 50 writing and 45 speaking topics, 100 listening and 100 reading questions, each waiting for a French teacher's OK. `build.mjs` gives them ids
  (W-, S-, L, R) that match the teacher's Word documents and spreads the right answers evenly over A–D. When approved, add labels for the themes food, society, shopping (and family
  in speaking). Exam content is original, never copied from real exams.
- 2027-01-02: **Teachers' panel speed + demo calls under control**. A teacher in India saw slow scrolling and a Preview that opened late. Cause: the full-screen Christmas snow
  took `/teach/dashboard` from 60 to ~25 frames a second (measured, phone and laptop) and Preview asked the server with no sign of it. Now `decorFor().none` = no
  decoration on `/teach/*` pages, the snow stands still while anyone scrolls elsewhere, and the preview is made in the browser (`previewOf` from `studio.seen`). Chat scrolls only
  its own box; a poll with nothing new doesn't redraw; portal requests end after 30 s. Demo calls (migration 20270102000100, `supabase/tests/demo_control_test.sql`):
  learner e-mails + push = confirmed, day before, ~3 h before, ~30 min before (`lib/instructors/demo-mail.ts`, sent by `flushDemoMail` in the 15-min cron, each once via
  `instructor_demo_mail`); teacher e-mails = asked, please confirm (twice), starts soon, did they come?. A demo not confirmed an hour before is cancelled and the learner told.
  From 5 min after the start the teacher taps Yes / Didn't show up (`DemoAnswer`, Home and conversation), Undo for 5 min, then the learner gets "we missed you" and the team an
  update. A no-show frees the demo so they can rebook; two in 60 days close free demos (`demo_missed`). Admin → Instructors → **Demos** lists all and can correct the answer.
  `instructor_sessions.outcome` = came | missed | unconfirmed | called_off.
- 2027-01-02 (b): **Christmas look removed for good** (team request): snow, lights, sleigh, hats, ribbon, baubles, star bursts and the advent calendar are deleted (`components/season`, `lib/season`,
  `app/advent`; `/app/advent` forwards to Home). Nothing seasonal comes back by itself; the code is in git before this commit. Earlier notes about Christmas are history.
- 2027-01-02 (c): **New onboarding, SAMPLE ONLY (waiting for approval; not on main)**: `/onboarding-test` on the test site (branch `instructors-test`), nothing saved. Soya = the red bubble of the logo,
  the learner = the blue one; they meet and make the logo. `components/onboarding/{Sample,Host,Dots,Tap}.tsx`, `lib/onboarding/{script,fx,plan,useVoice}.ts`, recordings in `public/audio/onboarding`
  (Gemini voice "Leda", one model for every line, each transcribed and checked; mouth levels in `voice-levels.json`). Changing a line in `script.ts` needs a new recording. English only so far.
