---
title: "Niveau 7 — Product Requirements Document (PRD) v1.0"
subtitle: "Build specification for the AI exam-coach platform: React Native (Expo) + Next.js on Vercel + Supabase + TypeScript"
---

# 0. How to use this document (read first, Claude Code)

This PRD is the single source of truth for building **Niveau 7**. It is written so that an AI coding agent (Claude Code) and human developers can build the platform **module by module**.

**Rules for the builder**

1. **Build in module order (M0 → M10).** Do not start a module until the previous module's *Acceptance Criteria* pass. Each module is designed to fit in one focused build session (or a few).
2. **Before each module:** re-read Sections 1–9 (the shared foundation) and the module's section. Stay inside the module's scope. If something needed later is missing, add a `TODO(Mx)` comment, don't build it early.
3. **Database first.** Every module starts with its Supabase migration(s), then generated types, then server logic, then UI, then tests.
4. **Never put secrets in the mobile app.** All LLM, speech and payment calls go through the Next.js API (server) using server-side keys.
5. **Every AI call goes through the Model Gateway** (`packages/ai`). No feature calls an LLM SDK directly.
6. **Every agent output is validated with a Zod schema.** Invalid output → one retry with the validation error → otherwise fail gracefully and log.
7. **Keep `CLAUDE.md` updated** at the repo root (template in Appendix A) with what was built, decisions taken and how to run things.
8. **Verify external APIs against current docs** before coding (LLM providers, speech, ElevenLabs, RevenueCat, Expo). Provider names in this PRD are recommendations behind interfaces; swapping one must not touch feature code.
9. **Commit at the end of each module** with a message `feat(Mx): <summary>` and a short changelog in `docs/CHANGELOG.md`.

**Glossary**

| Term | Meaning |
|---|---|
| NCLC | *Niveaux de compétence linguistique canadiens*, the Canadian French benchmark (1–12) used by IRCC |
| CLB | English equivalent of NCLC |
| TEF Canada / TCF Canada | The two French tests IRCC accepts for Express Entry |
| EO / EE / CO / CE | Expression orale (speaking) / écrite (writing) / Compréhension orale (listening) / écrite (reading) |
| CRS | Comprehensive Ranking System score in Express Entry |
| Weakest-link rule | Express Entry French benefits need NCLC ≥ 7 in **all four** skills; readiness = the minimum across skills |
| Gold set | Learner samples double-marked by certified examiners, used to calibrate and evaluate our AI scoring |
| Verified Seven | A user who uploads an official certificate showing the target level in every required skill (north-star metric) |
| L1 | The learner's first/strongest language (Hindi, Tagalog, etc.) |

# 1. Product summary

**Niveau 7** is a mobile-first AI exam-coach platform that gets people to a target French exam level, mainly **NCLC 7 on TEF Canada or TCF Canada**, and tells them honestly when they are ready. It is **not** a general French course. It measures the gap, trains the weakest skill with AI agents (examiner, graders, coach, planner), and keeps learners engaged with psychology-driven features that reward real progress.

**Primary users (in order):**

1. **Express Entry candidates** (in Canada on work permits / graduates, and abroad: India, Nigeria, Philippines, etc.) targeting NCLC 7 in all four skills.
2. **Quebec PEQ / PSTQ applicants** targeting oral level 7 (and written level 5 in some streams).
3. **Gen Z Canadians and bilingual-career seekers** (public-service SLE, bilingual jobs).
4. **B2B:** immigration consultants, colleges, settlement agencies (Module 10).

**Product promise:** *"Your shortest path to seven, and we tell you honestly when you're ready."*

**North-star metric:** Verified Sevens per month.

**Scope of v1.0 (this PRD):** Layers 1–5 from the Blueprint, delivered across Modules M0–M10. Layers 2 (Train), 3 (Strategise) and 4 (Engage) are the core. Layer 1 (Measure) is the foundation they depend on. Layer 5 (Trust & Community) completes it.

## 1.1 Feature → Module map

| Layer | Feature | Module |
|---|---|---|
| Measure | Gap Radar diagnostic | M3 (writing/speaking parts), M6 (full 4-skill) |
| Measure | Score Translator | M2 |
| Measure | Seven Meter | M5 |
| Measure | Readiness Score | M6 |
| Train | Writing X-Ray | M3 |
| Train | Error Genome | M3 (capture), M5 (drills via FSRS) |
| Train | Examiner Twin (speaking) | M4 |
| Train | Argument Armour | M5 |
| Train | Reading Speed Lab, Canada Ear (listening) | M6 |
| Train | Shadow Studio (pronunciation) | M8 |
| Train | Native-language Coach | M3 (base), M8 (full L1 support) |
| Strategise | CRS Impact Panel | M2 |
| Strategise | Weakest-Link Planner + Missions | M5 |
| Strategise | Exam Fit Test, Booking Strategist | M6 |
| Engage | Mastery Streak | M5 |
| Engage | Boss Mocks, Ghost Run | M6 |
| Engage | Confidence Mode | M4 |
| Engage | Squads, Draw-Day Events, Motivation nudges, Clip & Share | M7 |
| Engage | Canada Life story mode | M8 |
| Engage | Examiner Duels | M10 |
| Trust | Certificates + Results Loop + Calibrator, Results Wall | M9 |
| Trust | Human Examiner Review + Gold-set Examiner Portal | M3 (portal), M9 (marketplace) |
| Trust | Theme Radar, B2B Console, payments | M10 (payments start in M5) |

# 2. Non-negotiable product principles

1. **Honest measurement.** Every score shows a confidence interval. If graders disagree by more than 1 NCLC level, show "uncertain" rather than a fake-precise number.
2. **Weakest-link maths everywhere.** Readiness = P(min over required skills ≥ target).
3. **Ethical engagement.** Optimise *effortful minutes on the weakest skill*, never opens. No guilt copy, no streak-loss upsells, at most 1 push notification a day.
4. **Original content only.** Never store or generate verbatim real exam questions or "exam memories". Items follow public task formats only.
5. **Not immigration advice.** CRS and booking tools are informational, with a visible disclaimer and a "talk to a licensed consultant (RCIC)" link.
6. **Privacy by design.** Data in a Canadian Supabase region; explicit consent for voice recording; one-tap delete; PIPEDA + Quebec Law 25.
7. **Fair to every accent.** Audit scoring by L1 group; correct systematic under-scoring.
8. **Bilingual UI.** Interface in English and French from day one (i18n), with L1 explanations in feedback.

# 3. System architecture

## 3.1 High-level diagram

```
┌──────────────────────────── CLIENTS ────────────────────────────┐
│ Expo app (React Native)  iOS • Android • Web (react-native-web) │  ← learners
│ Next.js web (apps/web)   marketing site • /admin • /examiner     │  ← staff, examiners, B2B
└───────────────┬─────────────────────────────────┬───────────────┘
                │ HTTPS (JWT from Supabase Auth)  │ Supabase JS (RLS-protected reads,
                ▼                                 ▼  realtime, storage uploads)
┌──────────────── VERCEL: Next.js API (apps/web/app/api) ─────────┐
│ Route handlers (Node runtime) — all privileged logic            │
│  • /api/v1/* feature endpoints     • /api/jobs/* queue workers  │
│  • /api/webhooks/* (Stripe, RevenueCat)  • /api/cron/*          │
│        │                                                       │
│        ▼                                                       │
│ packages/agents (Orchestrator + 10 agents)                     │
│        │                                                       │
│        ▼                                                       │
│ packages/ai  MODEL GATEWAY: LLM • STT • TTS • Pronunciation     │
│   routing • retries • fallbacks • cost & latency logging        │
└───────┬───────────────────────────────┬────────────────────────┘
        ▼                               ▼
┌──────────── SUPABASE (Canada region) ─────────┐   ┌──── EXTERNAL ────┐
│ Postgres (+RLS) • Auth • Storage (private)    │   │ LLM providers     │
│ Realtime (squads chat, live updates)          │   │ fr-CA STT + pron. │
│ pgvector (memory, items) • pg_cron • Queues   │   │ ElevenLabs TTS /  │
│ (pgmq) • Database functions                   │   │  voice agents     │
└───────────────────────────────────────────────┘   │ RevenueCat,Stripe │
                                                    │ PostHog, Sentry   │
                                                    │ Expo Push         │
                                                    └──────────────────┘
```

## 3.2 Key architecture decisions (ADRs)

| # | Decision | Why |
|---|---|---|
| ADR-1 | **Expo (React Native) + Expo Router** for the learner app on iOS, Android **and web** | One codebase for every learner surface; scales without rewrites |
| ADR-2 | **Next.js 15 (App Router) on Vercel** for marketing site, admin, examiner portal, B2B console **and the whole server API** | One server codebase; Vercel scales automatically; no separate backend to run |
| ADR-3 | **Supabase** is the database, auth, storage, realtime, cron and queue | Simplest managed stack; RLS gives per-user security; Canadian region |
| ADR-4 | **No separate Python service in v1.** All ML (knowledge tracing, FSRS, IRT, calibration, evaluation metrics) is implemented in **TypeScript** in `packages/ml`, running in Next.js routes and queue workers | One language; models are small statistical models, not GPU work. A Python service is an optional future (Appendix D) |
| ADR-5 | **Turborepo + pnpm monorepo** with shared packages | Shared types/Zod schemas/domain logic across mobile, web and API |
| ADR-6 | **Long AI jobs run asynchronously** through Supabase Queues (pgmq) and a worker route; clients get results via Supabase Realtime or polling | Avoids serverless timeouts; resilient retries |
| ADR-7 | **Model Gateway abstraction** for all AI providers | Swap or mix providers; enforce cost/latency budgets; log everything |
| ADR-8 | **Voice:** `VoiceProvider` interface. v1 = turn-based pipeline (record turn → STT → LLM → streamed TTS). v1.5 = full-duplex realtime provider (e.g. ElevenLabs Agents with custom LLM, or another realtime speech API) behind the same interface | Ship fast, upgrade latency later without rewriting features |
| ADR-9 | **Payments:** RevenueCat for iOS/Android in-app subscriptions + Stripe for web; one `entitlements` table as source of truth | App-store rules for digital subscriptions; one entitlement model |
| ADR-10 | **Zod everywhere:** API input/output, agent I/O, env vars | Type safety across the boundary and for LLM outputs |

## 3.3 Request flows (reference)

**A. Writing X-Ray (async)**

1. App → `POST /api/v1/writing/submissions` with `{taskId, text}` → API inserts `attempts` row (status `queued`) and enqueues `score_writing` job → returns `{attemptId}`.
2. Worker `/api/jobs/run` pops the job → Grader Panel (3 graders in parallel) → Judge → Calibrator → writes `scores`, `feedback`, `error_events` → updates learner model → sets attempt `status=scored`.
3. App subscribes to `attempts:id=eq.{attemptId}` via Supabase Realtime and renders the result.

**B. Examiner Twin (live, turn-based v1)**

1. App → `POST /api/v1/speaking/sessions` → creates `speaking_sessions` row, returns `{sessionId, examinerFirstLine, ttsUrl|stream}`.
2. Each learner turn: the app records audio (expo-audio) → uploads to Storage `audio/{userId}/{sessionId}/{turn}.m4a` → `POST /api/v1/speaking/sessions/{id}/turns` with `{storagePath}` → API runs STT → Examiner agent → TTS → returns the examiner reply text plus an audio stream URL.
3. On task end → `POST .../complete` → enqueue `score_speaking` → same async scoring path as writing.

**C. Background agents:** `pg_cron` schedules (e.g. nightly planner refresh, notification send windows, calibration fits) insert jobs into queues. Vercel Cron hits `/api/jobs/run` every minute as a safety net; job producers also trigger the worker immediately.

# 4. Tech stack (exact)

| Layer | Choice |
|---|---|
| Language | TypeScript 5.x everywhere (strict mode) |
| Monorepo | Turborepo + pnpm workspaces |
| Mobile + learner web | Expo SDK (latest stable), Expo Router, React Native, react-native-web |
| Styling (app) | NativeWind (Tailwind for RN) + a small design-system package |
| State/data (app) | TanStack Query + Supabase JS client; Zustand for local UI state |
| Audio (app) | `expo-audio` (record/playback); upload to Supabase Storage |
| Push | Expo Notifications (+ device tokens table) |
| i18n | `i18next` + `react-i18next` (`en`, `fr`); L1 strings for feedback come from the LLM |
| Web (staff/marketing/API) | Next.js 15 App Router, React Server Components, Tailwind, shadcn/ui |
| Server runtime | Vercel (Node.js runtime for API routes; set `maxDuration` per route) |
| Database | Supabase Postgres 15+, RLS, pgvector, pg_cron, Supabase Queues (pgmq) |
| Auth | Supabase Auth: email OTP/magic link, Google, Apple (required on iOS when offering Google) |
| Storage | Supabase Storage private buckets: `audio`, `certificates`, `content-audio`, `exports` |
| Realtime | Supabase Realtime (attempt status, squads chat, live meters) |
| Validation | Zod (+ `zod-to-json-schema` for LLM structured outputs) |
| AI SDKs | Provider SDKs wrapped by `packages/ai` (e.g. Anthropic SDK for Claude; others behind the same interface) |
| Speech | STT with fr-CA support; pronunciation-assessment API supporting fr-CA; ElevenLabs TTS (multi-accent voices) |
| ML (TS) | `ts-fsrs` for spaced repetition; own TS implementations of BKT, Rasch/IRT, ordinal calibration, QWK/ECE |
| Payments | RevenueCat (mobile), Stripe (web), webhooks → `entitlements` |
| Analytics | PostHog (events + feature flags + A/B) |
| Errors | Sentry (Expo + Next.js) |
| LLM tracing | Langfuse (or an `agent_runs` table at minimum, which is mandatory) |
| Testing | Vitest (unit), Playwright (web e2e), Maestro (mobile e2e, from M5), `packages/evals` (AI quality) |
| CI | GitHub Actions: typecheck, lint, unit tests, Supabase migration check, evals on PRs touching `packages/agents` |

# 5. Repository structure

```
niveau7/
├─ apps/
│  ├─ mobile/                 # Expo app (iOS, Android, Web) — learners
│  │  ├─ app/                 # Expo Router routes
│  │  │  ├─ (auth)/           # sign-in, onboarding
│  │  │  ├─ (tabs)/           # home, train, plan, squad, me
│  │  │  ├─ diagnostic/  speaking/  writing/  mock/  story/  ...
│  │  ├─ components/  hooks/  lib/ (supabase.ts, api.ts, i18n.ts)
│  │  └─ app.config.ts
│  └─ web/                    # Next.js — marketing, admin, examiner portal, B2B, API
│     ├─ app/
│     │  ├─ (marketing)/      # landing, CRS calculator, pricing, legal
│     │  ├─ admin/            # content QA, agent runs, model versions, users
│     │  ├─ examiner/         # gold-set marking portal
│     │  ├─ b2b/              # consultant/school console (M10)
│     │  └─ api/
│     │     ├─ v1/            # feature endpoints (see Section 11)
│     │     ├─ jobs/run/      # queue worker
│     │     ├─ cron/          # vercel cron entry points
│     │     └─ webhooks/      # stripe, revenuecat
│     └─ lib/ (auth.ts, supabase-server.ts, rate-limit.ts)
├─ packages/
│  ├─ core/        # domain: NCLC tables, CRS-French calc, exam rules, readiness maths, types, Zod schemas
│  ├─ db/          # generated Supabase types + typed query helpers
│  ├─ ai/          # MODEL GATEWAY: llm(), stt(), tts(), pronunciation(), embeddings(); cost/latency logging
│  ├─ agents/      # Orchestrator + agents, prompts/, schemas/, tools/
│  ├─ ml/          # BKT, FSRS wrapper, IRT, calibrator, forecaster, bandit, metrics (QWK, ECE)
│  ├─ evals/       # gold-set evaluation CLI + reports
│  ├─ ui/          # shared design tokens (colors, type scale) for RN + web
│  └─ config/      # eslint, tsconfig, tailwind presets
├─ supabase/
│  ├─ migrations/  # SQL migrations (numbered)
│  ├─ seed.sql     # NCLC tables, rubrics, micro-skills, sample tasks
│  └─ config.toml
├─ docs/  (PRD.md, CHANGELOG.md, adr/, runbooks/)
├─ CLAUDE.md
└─ turbo.json, pnpm-workspace.yaml, .github/workflows/
```

# 6. Engineering conventions

- **API style:** REST under `/api/v1`, JSON, Zod-validated. Response envelope: `{ data, error: null } | { data: null, error: { code, message } }`. Codes: `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION`, `RATE_LIMITED`, `ENTITLEMENT_REQUIRED`, `AI_UNAVAILABLE`, `NOT_FOUND`, `INTERNAL`.
- **Auth on API:** mobile sends `Authorization: Bearer <supabase access token>`; `lib/auth.ts` verifies it with Supabase and returns `{ userId, role }`. Web staff pages use Supabase SSR cookies.
- **Two Supabase clients on the server:** `userClient(token)` (RLS applies, used by default) and `serviceClient()` (service role, **only** in workers/webhooks/admin, never imported into client bundles).
- **IDs:** `uuid` (`gen_random_uuid()`); timestamps `timestamptz default now()`.
- **Money:** integer cents + currency code.
- **Levels:** NCLC stored as `numeric(4,2)` (e.g. 6.80), so the Seven Meter can show tenths.
- **Feature flags:** PostHog flags for every Layer-4 feature and for model versions.
- **Rate limits** (per user, per minute): scoring submissions 6, speaking turns 30, coach chat 20. Implemented with a Postgres function `rl_hit(key, limit, window)` (M1).
- **Cost guard:** each user has a daily AI budget (`ai_budget_cents`, plan-dependent). The gateway refuses non-critical calls over budget (`ENTITLEMENT_REQUIRED` or a degraded model).
- **Logging:** every agent call writes `agent_runs` (model, prompt version, tokens, cost, latency, status, input hash).
- **Accessibility:** WCAG AA contrast, dynamic type, captions/transcripts for all audio, haptics optional.
- **Testing minimums per module:** unit tests for all `packages/core` and `packages/ml` functions; one API integration test per endpoint; one e2e happy path per user story.

## 6.1 Environment variables (`packages/core/env.ts` validates with Zod)

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | web | Supabase client |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` | mobile | Supabase + API base |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | workers, webhooks, admin |
| `ANTHROPIC_API_KEY` (+ other LLM keys) | server | LLM providers |
| `STT_PROVIDER`, `STT_API_KEY`, `STT_REGION` | server | speech-to-text (fr-CA) |
| `PRON_PROVIDER`, `PRON_API_KEY`, `PRON_REGION` | server | pronunciation assessment |
| `ELEVENLABS_API_KEY` | server | TTS / voice agents |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | server | web payments |
| `REVENUECAT_WEBHOOK_SECRET`, `EXPO_PUBLIC_REVENUECAT_KEY_IOS/ANDROID` | server/mobile | mobile payments |
| `POSTHOG_KEY`, `SENTRY_DSN` | both | analytics, errors |
| `CRON_SECRET`, `JOBS_SECRET` | server | protect cron & worker routes |
| `EXPO_ACCESS_TOKEN` | server | push notifications |
# 7. Data model (Supabase Postgres)

All tables live in the `public` schema unless noted. **RLS is enabled on every table.** Default policy pattern: a user can read and write only rows where `user_id = auth.uid()`; staff roles get read access through `is_staff()`; writes to scoring tables happen only via the service role (workers). Migrations are created per module. The full target schema is listed here so every module builds toward one consistent model.

## 7.1 Enums and helpers (M1)

```sql
create extension if not exists vector;
create extension if not exists pg_cron;
-- Supabase Queues (pgmq) enabled from the dashboard / migration per Supabase docs

create type exam_type     as enum ('TEF_CANADA','TCF_CANADA','TCF_QUEBEC','TEFAQ','SLE','CITIZENSHIP');
create type skill         as enum ('listening','reading','writing','speaking');
create type goal_type     as enum ('EXPRESS_ENTRY','QUEBEC_PEQ','QUEBEC_PSTQ','CITIZENSHIP','SLE','CAREER','OTHER');
create type user_role     as enum ('learner','examiner','content_editor','admin','b2b_admin');
create type attempt_status as enum ('draft','queued','processing','scored','failed','uncertain');
create type item_status   as enum ('draft','in_review','live','retired');
create type plan_tier     as enum ('free','sprint','exam_pack','pro_b2b');

create or replace function is_staff() returns boolean language sql stable as $$
  select exists(select 1 from profiles p where p.id = auth.uid()
                and p.role in ('admin','content_editor','examiner'));
$$;
```

## 7.2 Identity & goals

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role user_role not null default 'learner',
  ui_locale text not null default 'en' check (ui_locale in ('en','fr')),
  l1 text,                                  -- ISO code: hi, pa, ur, tl, zh, ar, fa, es, pt, en ...
  country text, province text, timezone text default 'America/Toronto',
  birth_year int,                            -- optional, for 18+ check only
  consent_voice boolean not null default false,
  consent_research boolean not null default false,
  consent_marketing boolean not null default false,
  audio_retention_days int not null default 90,
  ai_budget_cents int not null default 50,   -- daily, set by entitlement
  org_id uuid,                               -- B2B (M10)
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  goal goal_type not null,
  exam exam_type,                            -- null until Exam Fit Test decides
  target_nclc jsonb not null default '{"listening":7,"reading":7,"writing":7,"speaking":7}',
  exam_date date, exam_booked boolean default false,
  hours_per_week numeric(4,1) default 5,
  practice_anchor text,                      -- implementation intention: "after dinner at my desk"
  current_crs int, has_english_test boolean, english_clb_min int, has_spouse boolean,
  is_active boolean default true,
  created_at timestamptz default now()
);
create unique index one_active_goal on goals(user_id) where is_active;
```

## 7.3 Content: skills, tasks, items, rubrics

```sql
create table micro_skills (               -- ~60 rows, seeded
  id text primary key,                     -- e.g. 'SPK_ARGUMENT', 'WRT_CONNECTORS', 'LIS_QC_ACCENT'
  skill skill not null, name_en text, name_fr text, description text,
  prior_mastery numeric default 0.3, p_learn numeric default 0.1,
  p_slip numeric default 0.1, p_guess numeric default 0.2
);

create table rubrics (                    -- per exam + skill + task; authored with examiners
  id text primary key,                     -- 'TEF_EO_B', 'TCF_EE_T3', ...
  exam exam_type not null, skill skill not null,
  criteria jsonb not null,                 -- [{key, label_en, label_fr, weight, anchors:{"4":"...","7":"...","10":"..."}}]
  version int not null default 1, created_at timestamptz default now()
);

create table task_blueprints (            -- public task formats, never real exam items
  id text primary key,                     -- 'TEF_EO_A','TEF_EO_B','TCF_EO_T1','TCF_EO_T2','TCF_EO_T3','TEF_EE_A','TEF_EE_B','TCF_EE_T1..T3'
  exam exam_type not null, skill skill not null,
  name text, instructions_en text, instructions_fr text,
  time_limit_sec int, prep_time_sec int, min_words int, max_words int,
  rubric_id text references rubrics(id)
);

create table items (                      -- prompts (speaking/writing) and questions (reading/listening)
  id uuid primary key default gen_random_uuid(),
  blueprint_id text references task_blueprints(id),
  skill skill not null, exam exam_type,
  level_target numeric(4,2),               -- intended NCLC
  micro_skills text[] default '{}',
  theme text,                              -- 'housing','work','health','environment',...
  accent text,                             -- for listening: 'qc','acadian','on','west_africa','fr_eu'
  content jsonb not null,                  -- prompt text, passage, question, options, answer, persona...
  audio_path text,                         -- storage: content-audio/...
  irt_b numeric, irt_a numeric default 1, irt_n int default 0,   -- difficulty, discrimination, responses
  status item_status not null default 'draft',
  source text not null default 'ai_generated' check (source in ('ai_generated','human_written')),
  reviewed_by uuid references profiles(id), reviewed_at timestamptz,
  embedding vector(1536),
  created_at timestamptz default now()
);
create index on items (skill, status, level_target);
```

## 7.4 Attempts, scoring, feedback

```sql
create table attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  item_id uuid references items(id), blueprint_id text references task_blueprints(id),
  context text not null check (context in ('diagnostic','practice','mission','mock','story','duel','gold')),
  context_id uuid,                         -- mock_id / mission_id / story episode etc.
  skill skill not null,
  response_text text,                      -- writing / transcript (filled after STT)
  response_audio_path text,                -- speaking
  selected_option text, is_correct boolean,-- reading/listening MCQ
  duration_ms int, word_count int,
  status attempt_status not null default 'draft',
  error_message text,
  created_at timestamptz default now(), scored_at timestamptz
);
create index on attempts (user_id, skill, created_at desc);

create table scores (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references attempts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  criterion text not null,                 -- rubric criterion key or 'overall'
  nclc numeric(4,2) not null,
  ci_low numeric(4,2), ci_high numeric(4,2),
  grader_votes jsonb,                      -- [{grader:'g1', nclc:6.5, evidence:[...]}, ...]
  disagreement numeric(4,2),
  model_version text not null,             -- calibrator version
  created_at timestamptz default now()
);

create table feedback (
  attempt_id uuid primary key references attempts(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  summary_l1 text, summary_en text,
  top_fix jsonb,                            -- {title, why, example_before, example_after}
  highlights jsonb,                         -- [{start_ms|char_start, end, type:'error'|'strength', note}]
  rewrite_text text,                        -- minimal rewrite at target+1
  signals jsonb,                            -- fluency/pron/lexical metrics
  created_at timestamptz default now()
);

create table error_events (               -- raw errors found in attempts → Error Genome
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  attempt_id uuid references attempts(id) on delete cascade,
  error_type text not null,                -- taxonomy key, e.g. 'GENDER_AGREEMENT','PASSE_IMPARFAIT','CONNECTOR_REPETITION','NASAL_VOWEL'
  severity smallint check (severity between 1 and 3),
  excerpt text, correction text, micro_skill_id text references micro_skills(id),
  created_at timestamptz default now()
);

create table error_genome (               -- aggregated per user + error_type, scheduled with FSRS
  user_id uuid references profiles(id) on delete cascade,
  error_type text,
  count int default 0, last_seen timestamptz,
  fsrs_card jsonb,                          -- ts-fsrs Card state
  due_at timestamptz,
  primary key (user_id, error_type)
);
```

## 7.5 Learner model, plans, engagement

```sql
create table skill_states (               -- knowledge tracing per micro-skill
  user_id uuid references profiles(id) on delete cascade,
  micro_skill_id text references micro_skills(id),
  p_mastery numeric not null, n_obs int default 0, updated_at timestamptz default now(),
  primary key (user_id, micro_skill_id)
);

create table level_estimates (            -- per skill NCLC estimate (feeds Seven Meter / Readiness)
  user_id uuid references profiles(id) on delete cascade,
  skill skill,
  nclc_mean numeric(4,2), nclc_sd numeric(4,2),
  p_at_target numeric,                     -- P(skill >= target)
  source text,                             -- 'diagnostic','rolling','mock'
  updated_at timestamptz default now(),
  primary key (user_id, skill)
);

create table level_history (              -- time series for charts / Ghost Run
  id bigserial primary key, user_id uuid references profiles(id) on delete cascade,
  skill skill, nclc_mean numeric(4,2), nclc_sd numeric(4,2), at timestamptz default now()
);

create table plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  goal_id uuid references goals(id) on delete cascade,
  generated_at timestamptz default now(), horizon_end date,
  forecast jsonb,                           -- {skill: {weeks_to_target, p_target_by_exam}}
  rationale text, version int default 1
);

create table missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  plan_id uuid references plans(id) on delete cascade,
  for_date date not null, sort int default 0,
  type text not null,                       -- 'examiner_session','xray','armour_drill','genome_review','listening_set','reading_set','mock','story_episode','shadowing'
  target_skill skill, target_micro_skill text, est_minutes int,
  payload jsonb,                            -- item ids, blueprint id, difficulty
  status text default 'todo' check (status in ('todo','done','skipped')),
  completed_at timestamptz, effort_minutes numeric
);
create index on missions (user_id, for_date);

create table practice_days (              -- Mastery Streak ledger
  user_id uuid references profiles(id) on delete cascade, day date,
  effort_minutes numeric default 0, weakest_skill_minutes numeric default 0,
  qualified boolean default false, rest_day boolean default false,
  primary key (user_id, day)
);

create table mocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  exam exam_type, sections skill[], persona text,
  started_at timestamptz default now(), finished_at timestamptz,
  result jsonb                               -- per-skill NCLC + readiness snapshot
);
```

## 7.6 Speaking sessions

```sql
create table speaking_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  blueprint_id text references task_blueprints(id), item_id uuid references items(id),
  persona text, mode text default 'exam' check (mode in ('exam','confidence','story','duel')),
  pressure_level smallint default 3 check (pressure_level between 1 and 5),
  state jsonb,                              -- examiner agent memory for the session
  attempt_id uuid references attempts(id),
  started_at timestamptz default now(), ended_at timestamptz
);

create table speaking_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references speaking_sessions(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  idx int not null, speaker text check (speaker in ('examiner','learner')),
  text text, audio_path text, started_ms int, ended_ms int,
  stt_confidence numeric, words jsonb       -- [{w, start_ms, end_ms, conf}]
);
```

## 7.7 Community, story, notifications (M7–M8)

```sql
create table squads (
  id uuid primary key default gen_random_uuid(),
  name text, exam exam_type, exam_window_start date, exam_window_end date,
  max_members smallint default 6, created_at timestamptz default now()
);
create table squad_members (
  squad_id uuid references squads(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(), primary key (squad_id, user_id)
);
create table squad_messages (
  id bigserial primary key, squad_id uuid references squads(id) on delete cascade,
  user_id uuid references profiles(id), body text check (length(body) <= 1000),
  kind text default 'chat' check (kind in ('chat','system','clip')), created_at timestamptz default now()
);

create table story_episodes (
  id text primary key,                     -- 'S1E01'
  season int, number int, title_fr text, title_en text, city text, accent text,
  graph jsonb not null,                    -- scenes, branches, embedded blueprint ids
  status item_status default 'draft'
);
create table story_progress (
  user_id uuid references profiles(id) on delete cascade, episode_id text references story_episodes(id),
  scene text, branch_path text[], character_memory jsonb, completed boolean default false,
  updated_at timestamptz default now(), primary key (user_id, episode_id)
);

create table devices (
  id uuid primary key default gen_random_uuid(), user_id uuid references profiles(id) on delete cascade,
  expo_push_token text unique, platform text, created_at timestamptz default now()
);
create table nudges (
  id uuid primary key default gen_random_uuid(), user_id uuid references profiles(id) on delete cascade,
  arm text not null, channel text default 'push', sent_at timestamptz default now(),
  opened_at timestamptz, effort_minutes_24h numeric, reward numeric
);
create table draw_events (                -- IRCC French draws entered by admin (informational)
  id uuid primary key default gen_random_uuid(), draw_date date, category text,
  invitations int, crs_cutoff int, source_url text, created_at timestamptz default now()
);
```

## 7.8 Trust, billing, ops (M9–M10)

```sql
create table certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  exam exam_type not null, test_date date not null,
  raw_scores jsonb not null,               -- as on the certificate (TEF: 'équivalence ancien score' column)
  nclc jsonb not null,                     -- computed per skill
  file_path text,                          -- certificates bucket
  verification text default 'self_reported' check (verification in ('self_reported','document_checked','rejected')),
  consent_research boolean default false, created_at timestamptz default now()
);

create table gold_samples (               -- learner samples sent to examiners (consented or commissioned)
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid references attempts(id), skill skill, blueprint_id text,
  l1 text, status text default 'open' check (status in ('open','marked_once','marked_twice','adjudicated'))
);
create table gold_marks (
  id uuid primary key default gen_random_uuid(),
  sample_id uuid references gold_samples(id) on delete cascade,
  examiner_id uuid references profiles(id),
  criteria jsonb not null,                 -- {criterion: nclc}
  overall_nclc numeric(4,2) not null, notes text, created_at timestamptz default now(),
  unique (sample_id, examiner_id)
);

create table model_versions (
  id text primary key,                     -- 'calib-speaking-2026-12-01'
  kind text,                               -- 'calibrator_speaking','calibrator_writing','readiness','irt'
  params jsonb not null, metrics jsonb, is_active boolean default false,
  created_at timestamptz default now()
);

create table agent_runs (
  id bigserial primary key, user_id uuid, agent text not null, prompt_version text,
  provider text, model text, input_hash text, tokens_in int, tokens_out int,
  cost_cents numeric(10,4), latency_ms int, status text, error text,
  trace jsonb, created_at timestamptz default now()
);
create index on agent_runs (agent, created_at desc);

create table events (                     -- product analytics mirror (PostHog is primary)
  id bigserial primary key, user_id uuid, name text not null, props jsonb, created_at timestamptz default now()
);

create table entitlements (
  user_id uuid primary key references profiles(id) on delete cascade,
  tier plan_tier not null default 'free',
  source text check (source in ('revenuecat','stripe','b2b','manual')),
  expires_at timestamptz, guarantee_active boolean default false, updated_at timestamptz default now()
);

create table orgs (id uuid primary key default gen_random_uuid(), name text, kind text, seats int, created_at timestamptz default now());
create table rate_limits (key text primary key, window_start timestamptz, count int);
```

## 7.9 RLS policy template

```sql
alter table attempts enable row level security;
create policy "own rows read"   on attempts for select using (user_id = auth.uid() or is_staff());
create policy "own rows insert" on attempts for insert with check (user_id = auth.uid() and status in ('draft','queued'));
create policy "own rows update" on attempts for update using (user_id = auth.uid()) with check (status in ('draft','queued'));
-- scores, feedback, error_events, level_estimates, model_versions: SELECT own; INSERT/UPDATE only via service role (no policy).
-- items, task_blueprints, rubrics, micro_skills, story_episodes: SELECT where status='live' (or no status) for authenticated; write = staff.
-- squad_messages: SELECT/INSERT if exists(select 1 from squad_members where squad_id = ... and user_id = auth.uid()).
-- gold_samples/gold_marks: examiners only (role='examiner'); learners have no access.
```

## 7.10 Storage buckets

| Bucket | Path convention | Access |
|---|---|---|
| `audio` | `{userId}/{sessionId}/{turnIdx}.m4a` | private; owner can insert/select own folder; service role reads; lifecycle job deletes after `audio_retention_days` |
| `certificates` | `{userId}/{certificateId}.pdf\|jpg` | private; owner insert/select; staff select |
| `content-audio` | `items/{itemId}.mp3`, `story/{episode}/{line}.mp3` | authenticated read (signed URLs), staff write |
| `exports` | `{userId}/clips/{id}.png\|mp4` | owner read; service role write |

## 7.11 Queues and cron

| Queue (pgmq) | Producer | Consumer job |
|---|---|---|
| `score_writing` | writing submit | Grader Panel → Calibrator → Coach → Error Genome → learner model |
| `score_speaking` | speaking session complete | Signal layer → Grader Panel → Calibrator → Coach → updates |
| `plan_refresh` | after scoring; nightly cron | Planner agent → missions |
| `content_generate` | admin action / low-stock cron | Content Studio → items (draft) |
| `notify` | cron per timezone window | Motivation agent → push |
| `calibrate` | weekly cron / admin | Calibrator fit + eval → model_versions |
| `media` | clip share | render share card |

Worker: `POST /api/jobs/run?queue=score_writing&max=5` (header `x-jobs-secret`). Pops with a visibility timeout, processes, deletes on success, retries up to 3 times with backoff, then moves to `<queue>_dlq` and marks the attempt `failed`.

# 8. AI layer: the Model Gateway (`packages/ai`)

## 8.1 Interface

```ts
export type ModelTier = 'fast' | 'standard' | 'frontier';
export interface LLMRequest<T> {
  agent: AgentName; promptVersion: string; tier: ModelTier;
  system: string; messages: ChatMessage[];
  schema?: z.ZodType<T>;          // → structured output (JSON schema) + Zod validation
  temperature?: number; maxTokens?: number; userId?: string;
  provider?: ProviderId;           // force (used by Grader Panel for diversity)
}
export async function llm<T>(req: LLMRequest<T>): Promise<{ output: T; usage: Usage; runId: number }>;
export async function stt(audio: Buffer|URL, opts: { locale: 'fr-CA'|'fr-FR'; wordTimestamps: true }): Promise<Transcript>;
export async function tts(text: string, opts: { voiceId: string; accent: Accent; stream?: boolean }): Promise<AudioResult>;
export async function pronunciation(audio: Buffer, opts: { locale: 'fr-CA'; referenceText?: string }): Promise<PronResult>;
export async function embed(texts: string[]): Promise<number[][]>;
```

## 8.2 Behaviour

- **Routing table** (`packages/ai/routing.ts`): tier → ordered list of `{provider, model}`. Fallback to the next entry on 5xx or timeout. Model names live in config, never in feature code.
- **Structured output:** convert the Zod schema to JSON Schema; use the provider's structured-output or tool-use mode; validate with Zod; on failure, retry once with the validation error appended; then throw `AIOutputInvalid`.
- **Budgets:** per-call timeout (fast 8s, standard 20s, frontier 60s); per-user daily cost budget; global kill switch per agent via PostHog flag `agent_<name>_enabled`.
- **Logging:** write `agent_runs` for every call; optional Langfuse trace.
- **Caching:** hash(system + messages + model) → cache table for deterministic calls (temperature 0) such as content QA and explanations of identical errors.
- **PII:** never send email or name to providers; use `userId` hash only.

## 8.3 Voice pipeline (`packages/ai/voice`)

```ts
interface VoiceProvider {
  startSession(cfg: ExaminerVoiceConfig): Promise<VoiceSession>;
}
interface VoiceSession {
  sendLearnerAudio(path: string): Promise<ExaminerTurn>;  // v1 turn-based
  end(): Promise<void>;
}
```

- **v1 (M4): TurnBasedVoiceProvider.** Upload the learner audio file → `stt()` (fr-CA, word timestamps) → Examiner agent (`fast`/`standard` tier, streaming) → `tts()` streamed with an ElevenLabs voice matched to persona and accent → return text plus an audio URL/stream. Target: examiner reply audio starts in under 2.5s.
- **v1.5 (M8 optional): RealtimeVoiceProvider.** Full-duplex over WebRTC using a realtime voice platform (e.g. ElevenLabs Agents with a custom-LLM endpoint pointing at our Examiner route). Same `VoiceSession` contract; the transcript and recording are still stored so scoring is unchanged. Target: under 1s turn latency.

# 9. Agents (`packages/agents`)

## 9.1 Agent framework

```ts
export interface AgentDef<I, O> {
  name: AgentName;                    // 'orchestrator' | 'examiner' | ...
  promptVersion: string;              // matches prompts/<name>/<version>.md
  tier: ModelTier;
  input: z.ZodType<I>; output: z.ZodType<O>;
  tools?: ToolDef[];                  // typed, server-side functions; agents never touch the DB directly
  buildPrompt(input: I, ctx: AgentContext): { system: string; messages: ChatMessage[] };
}
export async function runAgent<I, O>(def: AgentDef<I, O>, input: I, ctx: AgentContext): Promise<O>;
```

- `AgentContext` = `{ userId, learner: LearnerSnapshot, locale, l1, flags }`, where `LearnerSnapshot` = active goal, level estimates, top 5 Error Genome entries, anxiety profile and recent missions (built by the `loadLearnerSnapshot()` tool).
- Prompts are versioned markdown files under `packages/agents/prompts/<agent>/v<N>.md` with `{{placeholders}}`. Changing a prompt means a new version file plus an evals run.
- **Universal guardrails, included in every system prompt:** (1) no personalised immigration/legal advice; redirect to a licensed consultant; (2) never claim to be a human or an official examiner; (3) never reproduce real exam questions; (4) refuse off-topic harmful requests; (5) answer in the requested language (UI locale or L1).

## 9.2 Agent specifications

### A1. Orchestrator (`fast` tier + rules)

- **Job:** decide the next best activity when the user taps *Start* or *Continue*; choose difficulty; route to the right agent.
- **Input:** `LearnerSnapshot`, today's missions, time available (minutes), mood check (optional emoji).
- **Logic:** deterministic rules first (finish an in-progress mission → today's top mission → Error Genome due reviews → weakest skill drill). The LLM only writes the one-line motivational framing.
- **Output:** `{ activity: MissionType, payload, framing_en, framing_l1 }`.

### A2. Examiner (`standard` tier, streaming; `frontier` for mocks)

- **Job:** run a TEF/TCF speaking task in character.
- **Input:** blueprint (`TEF_EO_A|B`, `TCF_EO_T1|T2|T3`), item content (scenario, persona card), `pressure_level` (1–5), target difficulty (≈ predicted level + 0.5), conversation so far, time remaining.
- **Behaviour per blueprint:**
  - `TEF_EO_A`: examiner plays a person the learner must obtain information from; answers only what is asked; rewards good questions.
  - `TEF_EO_B`: examiner plays a sceptical friend; raises objections; concedes only to good arguments.
  - `TCF_EO_T1`: guided interview about the learner; `T2`: interaction where the learner asks questions; `T3`: learner expresses and defends an opinion; examiner probes.
  - `pressure_level` controls interruptions, speech rate hints for TTS, patience and objection strength (Confidence Mode uses 1–2).
- **Output (per turn):** `{ reply_fr: string (≤ 60 words), voice_style: 'neutral'|'warm'|'brisk', should_end: boolean, internal_note: string }`. `internal_note` is stored in session state and never shown.

### A3. Grader Panel (3 × `frontier`, different providers/models where possible) + Judge (`frontier`)

- **Job:** score one attempt against a rubric.
- **Grader input:** rubric (criteria + anchors), blueprint instructions, learner response (text or transcript + signal summary for speaking), 3 gold examples nearest in level (retrieved by embedding from marked gold samples), the target scale (NCLC 1–12).
- **Grader output schema:**
```ts
z.object({
  criteria: z.array(z.object({ key: z.string(), nclc: z.number().min(1).max(12),
    evidence: z.array(z.object({ quote: z.string(), reason: z.string() })).max(3) })),
  overall_nclc: z.number().min(1).max(12),
  errors: z.array(z.object({ type: ErrorTypeEnum, excerpt: z.string(), correction: z.string(), severity: z.number().int().min(1).max(3) })),
  task_completed: z.boolean(), confidence: z.number().min(0).max(1)
})
```

- **Judge:** receives the 3 grader outputs; returns the consensus per criterion (median by default; reasoned override allowed with justification), merged deduplicated errors and `disagreement = max − min` of overall. If `disagreement > 1.0`, the attempt status becomes `uncertain` and the UI shows a range.
- **Calibrator step (code, not LLM):** maps raw consensus to calibrated NCLC plus a CI using the active `model_versions` calibrator (Section 10.4).

### A4. Coach (`standard`)

- **Job:** turn scores and errors into feedback the learner can act on, in their L1 and the UI language.
- **Output:** `{ summary_l1, summary_en, top_fix: {title, why, example_before, example_after}, highlights[], rewrite_text (minimal rewrite at target+1, same ideas), drills: [{micro_skill_id, type, prompt}] (max 3) }`.
- **Rules:** one top fix only; praise one real strength first (peak-end); never more than 120 words in the summary; rewrite changes as little as possible.

### A5. Planner (rules + forecaster + `fast` LLM for wording)

- **Job:** build and refresh the day-by-day plan from today to `exam_date`.
- **Algorithm:** (1) compute the per-skill gap to target and the time-to-target forecast (Section 10.5); (2) allocate weekly minutes ∝ gap² × urgency, with at least 15% to each non-weakest skill for maintenance; (3) fill days with missions from a template library (Appendix C) honouring `hours_per_week`, 2 rest days per week and a mock every 14 days; (4) re-plan after each scored attempt (only future days change).
- **Output:** `plans` row + `missions` rows + a rationale (2 sentences).

### A6. Strategist (deterministic code + `fast` LLM for wording)

- **Job:** CRS Impact Panel, Score Translator, Exam Fit recommendation, Booking Strategist.
- Uses `packages/core` functions only (Section 10.7). The LLM may only rephrase results; it never computes numbers. Always appends the disclaimer and the consultant link.

### A7. Content Studio (`frontier`)

- **Job:** generate original items for a blueprint/skill/level/theme/accent, and listening scripts.
- **Pipeline:** generate → self-critique against the blueprint spec → similarity check vs existing items (pgvector, cosine > 0.9 rejected) → `status='in_review'` → human QA in `/admin/content` → `live`. For listening: script → TTS with accent voice → store audio.
- **Output schema:** per skill (MCQ: passage/script, question, 4 options, answer index, rationale; speaking: scenario, persona card, info sheet for TEF A; writing: prompt, required elements).

### A8. Motivation (contextual bandit + `fast` LLM)

- **Job:** choose at most one nudge per day per user. Arms: `squad`, `progress`, `story`, `drawday`, `genome_due`, `none`.
- **Context features:** days to exam, streak state, last session hour, weakest-skill gap, anxiety flag, squad activity.
- **Reward:** effortful minutes in the 24h after the nudge (capped at 60) / 60. Thompson sampling per arm with context buckets (Section 10.6). The LLM writes copy from a template with tone rules (no fear or guilt).

### A9. Story Director (`frontier`)

- **Job:** run Canada Life episodes: scene narration, AI characters with memory (`character_memory` JSON), and embedded exam tasks (each scene maps to a blueprint, e.g. a landlord dispute → `TEF_EO_B`).
- **Output:** `{ narration_fr, character_line_fr, speaker, embedded_task?: {blueprint_id, item_payload}, next_scene_options[] }`.

### A10. Calibrator (code, `packages/ml`) + Community Moderator (`fast` LLM)

- **Calibrator:** weekly fit on gold marks + verified certificates; writes `model_versions` with metrics; promotion to active requires the gates in Section 12 (admin approval).
- **Moderator:** screens squad messages and duel submissions for abuse and spam (flag → hide → admin review). Also blocks sharing of real exam questions.

# 10. ML in TypeScript (`packages/ml`)

All functions are pure and unit-tested. Parameters are stored in `model_versions` or `micro_skills`.

## 10.1 Knowledge tracing (BKT)
For micro-skill *s* with prior `p`, observation correct/incorrect (for graded tasks: criterion NCLC ≥ target → "correct"):
```
p_obs = correct ? p*(1-slip) / (p*(1-slip) + (1-p)*guess)
                : p*slip / (p*slip + (1-p)*(1-guess))
p_next = p_obs + (1 - p_obs) * learn
```
Store `p_mastery` in `skill_states`. Upgrade path: replace with a learned model once there is enough data (interface `updateMastery()` stays the same).

## 10.2 Level estimation per skill
`level_estimates` per skill = a Bayesian update of a Normal(μ, σ²) belief on NCLC:

- Prior from the diagnostic: μ₀ = diagnostic score, σ₀ = 1.0.
- Each new calibrated score *x* with measurement SD *τ* (from the calibrator CI; MCQ sets use IRT θ→NCLC mapping): `μ' = (μ/σ² + x/τ²)/(1/σ² + 1/τ²)`, `σ'² = 1/(1/σ² + 1/τ²)`, plus a drift term (σ² += 0.02 per week) so the estimate keeps responding to learning.
- `p_at_target = 1 − Φ((target − μ)/σ)`.

## 10.3 Readiness (weakest-link)
`readiness = Π_k P(skill_k ≥ target_k)` (independence assumption v1; v2 uses an empirical correlation from certificates). Displayed as a percentage. Booking advice: ≥ 0.80 "ready to book", 0.60–0.80 "close", < 0.60 "not yet".

## 10.4 Calibrator (scores → calibrated NCLC + CI)

- v0 (before gold data): identity mapping with CI = ±(0.5 + disagreement/2).
- v1: per skill, **isotonic regression** from judge consensus → examiner overall NCLC on the gold set; residual SD per level bin gives the CI (±1.28 SD = 80% interval).
- v2: add certificate outcomes, plus per-L1 offsets when the fairness audit finds a gap > 0.3.
- Metrics computed in `packages/ml/metrics.ts`: QWK (on rounded levels), within-1 accuracy, MAE, ECE (readiness), per-L1 bias.

## 10.5 Time-to-target forecaster
Per skill: fit `nclc(t_hours) = a + b·log(1 + t_hours)` on the user's `level_history` once there are ≥ 3 points (otherwise use population priors by starting level from config). Weeks-to-target = solve for target ÷ `hours_per_week` × skill share.

## 10.6 Bandit (Motivation)
Thompson sampling with Beta(α, β) per (arm, context bucket); buckets = days_to_exam {<14, 14–60, >60} × streak {active, broken} × anxiety {y, n}. Rewards in [0, 1] are treated as fractional successes. Exploration floor 10%. Parameters in a `bandit_state` table (M7).

## 10.7 Domain logic (`packages/core`): seed and implement exactly

**NCLC conversion: TEF Canada (use the "Équivalence ancien score" column).**

| NCLC | Speaking | Listening | Reading | Writing |
|---|---|---|---|---|
| 10 | 393–450 | 316–360 | 263–300 | 393–450 |
| 9 | 371–392 | 298–315 | 248–262 | 371–392 |
| 8 | 349–370 | 280–297 | 233–247 | 349–370 |
| 7 | 310–348 | 249–279 | 207–232 | 310–348 |
| 6 | 271–309 | 217–248 | 181–206 | 271–309 |
| 5 | 226–270 | 181–216 | 151–180 | 226–270 |
| 4 | 181–225 | 145–180 | 121–150 | 181–225 |

**NCLC conversion: TCF Canada.**

| NCLC | Speaking (/20) | Listening | Reading | Writing (/20) |
|---|---|---|---|---|
| 10+ | 16–20 | 549–699 | 549–699 | 16–20 |
| 9 | 14–15 | 523–548 | 524–548 | 14–15 |
| 8 | 12–13 | 503–522 | 499–523 | 12–13 |
| 7 | 10–11 | 458–502 | 453–498 | 10–11 |
| 6 | 7–9 | 398–457 | 406–452 | 7–9 |
| 5 | 6 | 369–397 | 375–405 | 6 |
| 4 | 4–5 | 331–368 | 342–374 | 4–5 |

> Source: IRCC Express Entry language test results page (verify before release; store tables in `exam_conversion_tables` seed with a `valid_from` date so updates need no code change).

**French CRS points (informational) — `crsFrenchImpact(input)`:**

- French as *second* official language (English is first): per ability 1 point at NCLC 5–6, 3 at 7–8, 6 at 9+; max 24 (22 with spouse).
- Additional French points: NCLC ≥ 7 in all four + English CLB ≥ 5 in all four → **50**; NCLC ≥ 7 in all four + English CLB ≤ 4 or no English test → **25**; otherwise 0.
- Output: `{ currentFrenchPoints, projectedAtTarget, delta, eligibleFrenchCategory: boolean, notes[] }`. If French would be the *first* official language, show "complex case, consult a licensed consultant".

**Exam rules:** TEF retake gap 20 days; TCF retake gap 30 days; results valid 2 years from the test date; TCF re-marking suspended for sessions from 2026-09-01 (≈1 year). Store in a `exam_rules` seed table with `valid_from` / `valid_to`.

# 11. API catalogue (`apps/web/app/api/v1`)

| Method & path | Module | Purpose |
|---|---|---|
| `GET /me` · `PATCH /me` | M1 | profile, consents, locale, L1 |
| `POST /goals` · `GET /goals/active` · `PATCH /goals/:id` | M2 | goal, exam, date, hours, CRS inputs |
| `POST /tools/score-translator` | M2 | raw scores → NCLC (+ expiry, retake date) |
| `POST /tools/crs-french-impact` | M2 | informational CRS delta |
| `GET /tasks?skill=&exam=` · `GET /items/:id` | M3 | blueprints and items |
| `POST /writing/submissions` | M3 | submit writing → enqueue scoring |
| `GET /attempts/:id` (+ realtime) | M3 | status, scores, feedback |
| `POST /speaking/sessions` · `POST /speaking/sessions/:id/turns` · `POST /speaking/sessions/:id/complete` | M4 | Examiner Twin |
| `GET /learner/snapshot` · `GET /learner/levels/history` | M5 | Seven Meter, charts |
| `GET /plan/today` · `POST /plan/refresh` · `PATCH /missions/:id` | M5 | missions |
| `GET /genome` · `POST /genome/review` | M5 | Error Genome + FSRS review |
| `GET /streak` · `POST /streak/rest-day` | M5 | Mastery Streak |
| `POST /diagnostic/start` · `POST /diagnostic/answer` · `POST /diagnostic/finish` | M3/M6 | Gap Radar |
| `POST /mcq/sets` · `POST /mcq/answer` | M6 | reading/listening practice |
| `POST /mocks` · `POST /mocks/:id/finish` · `GET /readiness` | M6 | Boss Mocks, Readiness |
| `POST /tools/exam-fit` · `POST /tools/booking` | M6 | Strategist |
| `POST /squads/match` · `GET /squads/mine` · Realtime chat | M7 | Squads |
| `POST /devices` · `POST /nudges/:id/open` | M7 | push |
| `POST /clips` | M7 | Clip & Share |
| `GET /story/episodes` · `POST /story/:ep/advance` | M8 | Canada Life |
| `POST /shadowing/attempts` | M8 | pronunciation |
| `POST /certificates` · `GET /results-wall` | M9 | Results Loop |
| `POST /reviews/human` | M9 | examiner review marketplace |
| `GET /entitlements` · webhooks | M5/M10 | billing |
| `/admin/*`, `/examiner/*`, `/b2b/*` (web pages + server actions) | M3/M9/M10 | staff tools |

# 12. Quality gates (enforced in `packages/evals`)

`pnpm evals --suite speaking|writing` runs the scorer over the gold set and fails CI if a candidate calibrator or prompt version regresses:

| Gate | Threshold (target) |
|---|---|
| QWK vs examiner overall | ≥ 0.70 |
| Within ±1 NCLC | ≥ 90% |
| MAE | ≤ 0.6 |
| Readiness ECE (once certificates exist) | ≤ 0.05 |
| Per-L1 mean bias | \|bias\| ≤ 0.3 for every L1 group with n ≥ 20 |
| Re-score stability (same input twice) | ≥ 95% same rounded level |

Until the gold set reaches 150 samples per skill, scores are labelled **"Beta estimate"** in the UI.

# 13. UX foundations

- **Tabs (mobile):** **Home** (Seven Meter, today's missions, Continue button), **Train** (Speak, Write, Listen, Read, Genome, Armour), **Plan** (calendar, readiness, exam settings, strategist tools), **Squad** (M7), **Me** (profile, streak, certificates, settings, subscription).
- **Seven Meter component:** 4 horizontal bars (L, R, W, S); fill = `nclc_mean` on a 4–10 scale; a target line at 7; a shaded CI band; the weakest bar highlighted in red with the label "weakest link".
- **Score card:** big number (e.g. 6.4) with a ± band; criterion chips; "uncertain" state shows a range.
- **Design tokens:** navy `#14213d`, red `#c8102e`, teal `#2a6f97`, light `#f3f5f8`; type ramp 12/14/16/20/28/36; corner radius 12; motion ≤ 250 ms.
- **Copy tone:** honest, warm, short. Never "You'll lose…". Prefer "0.2 from 7. Twelve minutes tonight?"
- **Empty and error states** must exist for every screen (AI unavailable → "Your answer is saved; we'll score it shortly").
# 14. Build plan: modules in order

> **Claude Code: build exactly one module at a time.** Each module lists its scope, migrations, backend, screens, user stories with acceptance criteria (AC), tests and a Definition of Done (DoD). A ready-to-paste kickoff prompt ends each module.

| # | Module | Depends on | Outcome |
|---|---|---|---|
| M0 | Foundations & monorepo | — | Repo, apps boot, Supabase linked, auth works, CI green |
| M1 | Core data, Model Gateway, jobs | M0 | Schema base, RLS, AI gateway, queue worker, logging |
| M2 | Onboarding, goals, Strategist tools v1 | M1 | Users set goals; CRS Impact + Score Translator |
| M3 | Writing X-Ray, Grader Panel, Coach, Examiner Portal | M2 | First scored skill end-to-end + gold-set marking |
| M4 | Examiner Twin (speaking) + Confidence Mode | M3 | Live speaking sessions + speaking scores |
| M5 | Learner model, Planner, Missions, Seven Meter, Streak, Genome, Armour, Payments v1 | M4 | The daily loop + subscriptions |
| M6 | Reading & Listening (IRT), Canada Ear, full Gap Radar, Boss Mocks, Readiness, Ghost Run, Exam Fit, Booking | M5 | All 4 skills + mocks |
| M7 | Squads, Motivation agent + push, Draw-Day, Clip & Share | M6 | Social + engagement engine |
| M8 | Canada Life, Shadow Studio, full L1 Coach, realtime voice (opt.) | M7 | Story mode + pronunciation |
| M9 | Certificates, Results Loop, Calibrator v1/v2, Results Wall, Human Review | M8 | Trust and the data moat |
| M10 | B2B Console, Duels, Theme Radar, billing completion, hardening, launch | M9 | Production launch |

---

## M0: Foundations & monorepo

**Goal:** a running skeleton on every surface with auth.

**Scope:**

- Turborepo + pnpm; `apps/mobile` (Expo Router, NativeWind, TanStack Query, i18next en/fr); `apps/web` (Next.js 15, Tailwind, shadcn/ui); packages `core`, `db`, `ai` (stub), `agents` (stub), `ml` (stub), `ui`, `config`.
- Supabase project (Canada region) linked through the Supabase CLI; `supabase/migrations/0000_init.sql` with `profiles` and enums; trigger to create a `profiles` row on signup.
- Auth: email OTP + Google + Apple on mobile; magic link on web; session persistence (SecureStore on native).
- `lib/auth.ts` on the API: verify Bearer token and return `{userId, role}`; `GET /api/v1/me`.
- Env validation (`packages/core/env.ts`), Sentry + PostHog initialised, GitHub Actions CI (typecheck, lint, test).
- Vercel project for `apps/web`; EAS config for mobile builds.

**User stories:**

- *As a learner I can sign up with email or Google/Apple and see an empty Home.* AC: a new user gets a `profiles` row; the token works on `GET /me`; sign-out clears the session.
- *As staff I can sign in on web and reach /admin only if role ≥ content_editor.* AC: middleware blocks other roles with 403.

**Tests:** unit test for env schema; API test for `/me` (401 without a token, 200 with one); Playwright web sign-in smoke.

**DoD:** `pnpm dev` runs mobile (iOS sim + web) and the web app; CI green; `CLAUDE.md` created.

> **Kickoff prompt:** "Read docs/PRD.md Sections 0–6 and M0. Build M0 exactly: monorepo, Expo app, Next.js app, Supabase init migration with profiles and the signup trigger, auth on both apps, /api/v1/me, env validation, Sentry/PostHog, CI. Create CLAUDE.md from Appendix A. Stop when the M0 DoD passes and summarise what to verify manually."

---

## M1: Core data, Model Gateway, jobs

**Goal:** the shared backbone every feature uses.

**Scope:**

- Migrations for Sections 7.1–7.4 (`goals`, `micro_skills`, `rubrics`, `task_blueprints`, `items`, `attempts`, `scores`, `feedback`, `error_events`, `error_genome`) + `agent_runs`, `events`, `rate_limits`, `model_versions`, `entitlements` (free default) and all RLS policies (7.9). Storage buckets (7.10) with policies.
- Seed: `micro_skills` (≈60, Appendix B list), task blueprints for TEF and TCF EO/EE, rubric skeletons (criteria keys + placeholder anchors, marked `version 0` until examiners author them), NCLC conversion tables and exam rules (10.7).
- `packages/db`: generated types (`supabase gen types typescript`) + typed helpers.
- `packages/ai`: the Model Gateway per Section 8 (llm with structured output + Zod validation + retry, routing table, fallbacks, timeouts, budgets, `agent_runs` logging); `stt`, `tts`, `pronunciation` as interfaces with one provider implementation each; `embed`.
- `packages/agents`: framework (`AgentDef`, `runAgent`, prompt loader, guardrail block, `loadLearnerSnapshot` tool).
- Queues: create pgmq queues (7.11); `/api/jobs/run` worker with secret, visibility timeout, retries, DLQ; `/api/cron/tick` (Vercel Cron, every minute) triggers the worker.
- `rl_hit()` rate-limit function and middleware helper; `track()` server helper (PostHog + `events`).
- Admin page `/admin/agent-runs` (table with filters) and `/admin/queues` (depth, DLQ, retry button).

**User stories:**

- *As a developer I can call `llm({schema})` and always get a typed object or a typed error.* AC: invalid JSON triggers exactly one repair retry; the run is logged with tokens and cost.
- *As an admin I can see every AI call with cost and latency.* AC: /admin/agent-runs lists runs; filter by agent and status.

**Tests:** gateway unit tests with a mocked provider (valid, invalid-then-valid, invalid-twice, timeout → fallback); RLS tests using two users (user B cannot read user A's attempts); worker test (job success, retry, DLQ).

**DoD:** all tables exist with RLS; types generated; a demo script `pnpm demo:llm` runs a structured call end to end and logs it.

> **Kickoff prompt:** "Build M1 from docs/PRD.md (Sections 7, 8, 9.1 and M1). Write migrations, seeds, RLS and storage policies; implement packages/ai (gateway), packages/agents framework, the queue worker and cron, rate limiting and the admin pages. Add the listed tests. Don't build feature agents yet."

---

## M2: Onboarding, goals, Strategist tools v1

**Goal:** the first 3 minutes of the "first 10 minutes" (Blueprint 7.1) and the first value with no AI cost.

**Scope:**

- **Onboarding flow (mobile):** welcome → goal (Express Entry / Quebec / Citizenship / SLE / Career) → exam (TEF / TCF / "help me choose", which sets `exam=null` and Exam Fit later) → target levels (prefilled by goal) → exam date (or "not booked") → hours per week → **practice anchor** ("When and where will you practise?" with chips plus free text) → L1 + UI language → consents (voice, research) → CRS "aha" screen (EE only).
- **CRS Impact Panel:** inputs current CRS, English CLB minimum, spouse yes/no, current French level estimate (or "don't know"); output from `crsFrenchImpact()` + the French draw cut-off range from `draw_events` (admin-entered) + disclaimer + RCIC link.
- **Score Translator:** pick the exam, enter 4 raw scores (TEF: Équivalence ancien score, with an inline helper image showing which column) → NCLC per skill, weakest link, expiry date (+2 years), earliest retake date.
- Public web version of the CRS Impact calculator on the marketing site (lead capture → waitlist table `leads`).
- `/admin/draws` CRUD for `draw_events`.

**User stories:**

- *As a candidate I finish onboarding in under 3 minutes and see what NCLC 7 is worth to me.* AC: a goal row is saved; for EE users, the CRS screen shows the delta (e.g. +50 eligible) and the last 3 French draw cut-offs.
- *As a test-taker I translate my certificate scores correctly.* AC: all boundary values in 10.7 map correctly (unit-tested for every table edge); a TEF /699-style score triggers a warning to use the other column.

**Tests:** exhaustive table tests for conversions; CRS-French cases (no English test → 25; spouse → max 22 for second-language points); onboarding e2e.

**DoD:** onboarding complete on iOS, Android and web; analytics events `onboarding_step`, `crs_aha_viewed`.

> **Kickoff prompt:** "Build M2 from docs/PRD.md: onboarding flow, goals API, CRS French impact and Score Translator in packages/core with exhaustive unit tests, the marketing-site calculator with lead capture, and the admin draws page."

---

## M3: Writing X-Ray, Grader Panel, Coach, Examiner Portal

**Goal:** the first AI-scored skill end to end, plus the tool examiners use to build the gold set.

**Scope:**

- **Agents:** Grader (A3), Judge, Coach (A4) with prompts v1; Calibrator v0 (identity + CI rule); `score_writing` job pipeline: graders ×3 in parallel → judge → calibrator → coach → write `scores`, `feedback`, `error_events` → upsert `error_genome` (FSRS card init) → `level_estimates` update (10.2) → `level_history` insert.
- **Writing X-Ray screen:** choose a task (TEF EE A/B, TCF EE T1–T3) → prompt + timer (optional exam-timing toggle) + live word count → submit → "Scoring…" (realtime) → result: overall NCLC ± band, criterion chips, highlighted text (errors red, strengths green), Top Fix card, "See rewrite" (diff view: minimal changes highlighted), summary in L1 and UI language, 1–3 drills (stored for M5).
- **Writing diagnostic (part of Gap Radar):** 1 short task per exam at onboarding end → initial writing estimate.
- **Coach base:** L1 output for the languages set in profile (quality checked for hi, pa, tl, en at minimum).
- **Content seed:** Content Studio agent (A7) v1 for writing prompts only + `/admin/content` review queue (approve/edit/reject; approved → `live`). Seed 20 prompts per writing blueprint.
- **Examiner Portal (`/examiner`):** examiners see assigned `gold_samples` (blind: no AI scores shown), mark per criterion using the rubric anchors, add notes; a second examiner marks independently; discrepancies > 1 level go to adjudication. `/admin/gold` lets staff create gold samples from consented attempts or commissioned samples, assign examiners and export marks.
- **Rubric authoring:** `/admin/rubrics` editor so examiners can write the anchors (rubric version 1).
- **Evals:** `packages/evals` CLI computing QWK, within-1, MAE and per-L1 bias for writing against gold marks.

**User stories:**

- *As a learner I submit an essay and get a trustworthy, actionable result in under 30 seconds.* AC: p95 under 30 s; result shows a CI; if disagreement > 1.0 the status is `uncertain` and the UI shows a range; exactly one Top Fix; rewrite word changes ≤ 25% of the original.
- *As an examiner I can mark 20 samples quickly and blind.* AC: keyboard shortcuts; autosave; no AI score visible; average ≤ 3 minutes per sample.
- *As an admin I can run evals and see if the scorer meets the gates.* AC: CLI prints metrics plus pass/fail per gate (Section 12).

**Tests:** pipeline test with recorded fixtures (mock gateway); Zod schemas for all agent outputs; Playwright for the examiner portal; evals unit tests (QWK correct on known matrices).

**DoD:** 100 internal test essays scored; examiner portal used by at least one examiner on 10 samples; all writing scores labelled "Beta estimate".

> **Kickoff prompt:** "Build M3 from docs/PRD.md: Grader/Judge/Coach agents and prompts, the score_writing pipeline, Writing X-Ray screens, the writing diagnostic, Content Studio for writing prompts with the admin review queue, the Examiner Portal, the rubric editor and the evals CLI. Use the existing Model Gateway and queue worker."

---

## M4: Examiner Twin (speaking) + Confidence Mode

**Goal:** live AI speaking practice in exact TEF/TCF formats, scored with the same pipeline.

**Scope:**

- **Voice v1** (`TurnBasedVoiceProvider`, Section 8.3): STT fr-CA with word timestamps; ElevenLabs TTS voices mapped by persona and accent (config table `voices`: persona, accent, voice_id, gender, speed).
- **Examiner agent (A2)** with blueprint behaviours, `pressure_level` and session state in `speaking_sessions.state`.
- **Speaking flow (mobile):** choose a task (TEF EO A/B, TCF EO T1–T3) → mic permission + consent check → prep timer (where the format has one) → **conversation screen**: examiner avatar (illustrated, not a real person), waveform, push-and-hold *or* auto-VAD mode, live transcript bubbles, task timer → end → "Scoring…" → result.
- **Signal layer** (`packages/ml/speech.ts`): from STT word timings compute speech rate (wpm), articulation rate, pause count/mean/long-pause ratio (>1 s), filled pauses (euh, ben, hum), mean length of run; lexical metrics (type-token ratio, CEFR-band vocabulary share using a seeded French frequency list); pronunciation API scores on learner turns (stored as one signal; never the sole basis of a score).
- `score_speaking` job: signals + transcript → Grader Panel (speaking rubric) → Judge → Calibrator v0 → Coach (with timestamps for highlights → tap to replay the exact moment).
- **Speaking result screen:** score ± band, criteria, 3 highlighted moments (audio jump), Top Fix, "Say it better" (rewrite of one learner turn + TTS model audio), fluency stats.
- **Confidence Mode:** a toggle that sets `pressure_level` 1–2, a warm persona, no timer, a "redo last answer" button and a private "no scoring" option; the app suggests it when a user abandons 2 speaking sessions in a row (anxiety flag in profile `anxiety_score`).
- **Speaking diagnostic:** one 3-minute task added to the Gap Radar.
- Seed: 20 scenarios per speaking blueprint (Content Studio + review), 6 personas × 3 accents (qc, fr_eu, acadian).
- Audio retention cron (delete after `audio_retention_days`).

**User stories:**

- *As a learner I can do a full TEF Section B persuasion task with an examiner that pushes back.* AC: 10-minute task; examiner replies are ≤ 60 words; objections strengthen at higher pressure; the session ends cleanly on time; reply audio starts in under 2.5 s at p50.
- *As an anxious learner I can practise without being judged.* AC: Confidence Mode shows no score unless requested; pressure 1 has no interruptions.
- *As a learner I can replay the exact moment of my mistake.* AC: tapping a highlight plays audio from `start_ms − 500`.

**Tests:** STT/TTS mocked integration tests; signal-layer unit tests with synthetic word timings; examiner behaviour evals (scripted learner turns → check objection behaviour per pressure); e2e on a device with a sample audio file.

**DoD:** 50 internal speaking sessions completed; latency dashboard in /admin; speaking gold-sample creation from consented sessions works.

> **Kickoff prompt:** "Build M4 from docs/PRD.md: the turn-based voice provider, Examiner agent, speaking session APIs, mobile conversation UI, signal layer, score_speaking pipeline, speaking result screen, Confidence Mode, speaking diagnostic, scenario and persona seeds, and the audio retention cron."

---

## M5: Learner model, Planner, Missions, Seven Meter, Streak, Genome, Armour, Payments v1

**Goal:** the daily loop that turns features into a habit (the Seven Loop), plus revenue.

**Scope:**

- **ML:** BKT updates on every scored attempt (map errors and criteria → micro-skills); level estimation (10.2); forecaster (10.5); FSRS via `ts-fsrs` for `error_genome`.
- **Planner agent (A5)** + mission templates (Appendix C) + `plan_refresh` job (after scoring + nightly). **Orchestrator (A1)** for the *Continue* button.
- **Home tab:** Seven Meter (Section 13), weakest-link label, Today's missions (cards with minutes and skill), *Continue* button, readiness placeholder until M6.
- **Plan tab:** calendar of missions to exam date, forecast per skill ("Speaking: ~6 weeks to 7"), edit hours/exam date → re-plan.
- **Mastery Streak:** `practice_days` ledger fed by effort minutes (active time in scored tasks/drills, capped per activity); a day qualifies at ≥ 15 effort minutes of which ≥ 8 are on the weakest skill; 2 rest days per week (auto-applied, or chosen in advance); streak UI shows quality, not just count. No streak-loss paywall, ever.
- **Error Genome screen:** top error types with counts and trend; due reviews (FSRS) as 2-minute micro-drills generated by Coach (cached per error type + level).
- **Argument Armour:** drill library (argument frames: claim → reason → example → concession → rebuttal; connector ladders by level; objection handling). Formats: timed spoken micro-tasks (30–60 s) scored by a light speaking grader (`standard` tier, single grader + rules) and written sentence-building drills.
- **Payments v1:** RevenueCat SDK in mobile (products: Sprint monthly, Exam Pack 12-week), Stripe Checkout on web, webhooks → `entitlements`; paywall after the diagnostic result and on the 4th scored attempt per week for free users; `ai_budget_cents` per tier; a restore-purchases flow.

**User stories:**

- *As a learner I open the app and know exactly what to do today.* AC: Home shows ≤ 4 missions totalling ≈ the daily share of `hours_per_week`; *Continue* starts the right activity in one tap.
- *As a learner I see my weakest skill move toward 7.* AC: the Seven Meter updates within 5 s of a scored attempt (realtime); history chart per skill.
- *As a learner my streak reflects real work.* AC: 5 easy minutes don't qualify; rest days never break a streak.
- *As a paying user my access works on phone and web.* AC: a purchase on iOS unlocks web within 1 minute via webhook; cancelling sets the expiry correctly.

**Tests:** BKT/level/forecaster/FSRS unit tests; planner property tests (respects hours, rest days, a mock every 14 days, a weakest-skill share ≥ others); webhook signature tests; Maestro mobile flow for the daily loop.

**DoD:** 14-day internal dogfood with ≥ 5 users; D7 retention and effort minutes visible in PostHog.

> **Kickoff prompt:** "Build M5 from docs/PRD.md: the learner model (BKT, level estimation, forecaster, FSRS), Planner and Orchestrator agents, missions and the plan refresh job, the Home/Plan tabs with the Seven Meter, Mastery Streak, Error Genome reviews, Argument Armour drills, and RevenueCat + Stripe entitlements with the paywall rules."

---

## M6: Reading & Listening, Canada Ear, full Gap Radar, Boss Mocks, Readiness, Ghost Run, Exam Fit, Booking

**Goal:** all four skills measured and trained; full mocks; readiness.

**Scope:**

- **Item bank:** Content Studio for MCQ (reading passages and listening scripts by level 4–10, themes, accents); listening audio via TTS with accent voices (plus a slot for human-recorded audio, `items.source='human_written'`); human QA; target launch bank: 300 reading + 300 listening items.
- **IRT (Rasch):** `packages/ml/irt.ts`: estimate item `b` from pilot responses (JMLE or simple logistic MLE; refit nightly once n ≥ 30 per item); learner θ via EAP; θ → NCLC mapping table calibrated on mocks (v0 linear map from level_target).
- **Adaptive sets:** pick the next item with information closest to current θ within the target skill/accent; 10-item practice sets; exam-timing mode.
- **Canada Ear:** accent ladder (qc → acadian → west_africa → fr_eu mix), speed steps (0.9×, 1.0×, 1.1×), optional background-noise overlay; each clip plays once in exam mode; transcript revealed after answering with tappable vocabulary.
- **Reading Speed Lab:** timed passages, time per question tracked, skimming/inference strategy tips from Coach.
- **Full Gap Radar:** adaptive 25-minute diagnostic: 8 reading + 8 listening adaptive items + the existing writing and speaking tasks → per-skill estimate ± SD, weeks-to-target, endowed-progress framing ("You're X% of the way to 7").
- **Boss Mocks:** full timed mock per exam format (or "output-only" mini mock); examiner persona as the "boss"; results write `mocks.result` and update estimates with lower measurement SD; peak-end debrief (best moment first, then one fix, then next step).
- **Readiness Score (10.3)** on Home and Plan with booking advice bands.
- **Ghost Run:** pick a past mock/task → redo the same item → side-by-side comparison (score, wpm, errors, rewrite).
- **Exam Fit Test:** 10-minute taste of TEF vs TCF formats + profile → recommendation with reasons (sets `goals.exam`).
- **Booking Strategist:** inputs: readiness forecast, desired PR timeline, test validity, retake gaps → suggested sitting window + "if you don't hit 7" fallback date. Informational disclaimer.

**User stories:**

- *As a learner I get a full 4-skill estimate in about 25 minutes.* AC: per-skill SD ≤ 0.8 after the diagnostic; total time ≤ 30 min at p80.
- *As a learner I know whether to book.* AC: readiness shows %, band and the main blocker skill; the "not yet" band shows the forecast date to reach 80%.
- *As a learner I can race my past self.* AC: Ghost Run shows a delta on at least 3 metrics.

**Tests:** IRT recovery test on simulated data (true b vs estimated, r ≥ 0.9); readiness maths tests; mock timer and section-transition e2e.

**DoD:** item bank at launch size with QA; a full mock completed by internal users on both exam formats.

> **Kickoff prompt:** "Build M6 from docs/PRD.md: MCQ item generation and QA, Rasch IRT and adaptive sets, Canada Ear, Reading Speed Lab, the full Gap Radar, Boss Mocks, Readiness, Ghost Run, the Exam Fit Test and Booking Strategist."

---

## M7: Squads, Motivation agent + push, Draw-Day events, Clip & Share

**Goal:** the social and motivation layer, built ethically.

**Scope:**

- **Squads:** matching job groups users by exam + exam window (±14 days) + level band into squads of 4–6; Squad tab: shared Seven Meter (average + each member's weakest-link bar, opt-in visibility), weekly squad mock challenge, realtime chat (Supabase Realtime) with Community Moderator; leave/report/block.
- **Push:** `devices` registration, Expo push sending service, quiet hours (21:30–08:00 local), at most 1 nudge per day.
- **Motivation agent (A8)** + bandit (10.6) + `bandit_state` table; nudge copy templates (en/fr) with tone linting (reject words: lose, fail, last chance, etc.); reward computation job 24 h after a send.
- **Draw-Day Events:** when admin adds a French draw in `/admin/draws`, eligible EE users get an in-app banner + (bandit-permitted) push: cut-off explainer + a 15-minute "draw-day challenge" mission + fresh-start streak boost (bonus rest day).
- **Clip & Share:** after a speaking result, the user can export a share card (PNG: score, skill, quote of their best sentence, app handle) with optional 20–30 s audio-waveform video in phase 2 (`media` queue); opt-in only; no other people's data.
- **Weekly reset ceremony:** a Monday summary card (effort, meter movement, next week's focus).

**User stories:**

- *As a learner I'm matched with people taking the exam when I am.* AC: matching within 24 h when ≥ 4 candidates exist; otherwise a "solo for now" state.
- *As a learner I'm nudged at most once a day, kindly.* AC: frequency caps enforced server-side; no nudges after 2 ignored; tone linter tests pass.

**Tests:** bandit unit tests (convergence on simulated rewards); push scheduling by timezone; moderation tests (abusive message hidden; pasted real exam questions flagged).

**DoD:** A/B experiment "squad vs solo" configured in PostHog.

> **Kickoff prompt:** "Build M7 from docs/PRD.md: squad matching and the squad tab with realtime chat and moderation, push infrastructure, the Motivation agent with Thompson-sampling bandit and tone-linted copy, Draw-Day events, Clip & Share cards and the weekly reset."

---

## M8: Canada Life story mode, Shadow Studio, full L1 Coach, realtime voice (optional)

**Goal:** the immersive, sticky layer.

**Scope:**

- **Canada Life season 1** (8 episodes; Moncton, Montréal, Ottawa, Sudbury): episode graph JSON (scenes, branches, characters, embedded blueprints), authored by Story Director + a human editor in `/admin/story`; Story Director runtime (A9) with character memory; each episode embeds 2–3 exam tasks (speaking via Examiner Twin in story mode, writing via X-Ray, listening clips via Canada Ear); cliffhanger endings; episode unlocks tied to completed missions (not payment).
- **Shadow Studio:** sentence shadowing with fr-CA pronunciation assessment (phoneme feedback for nasal vowels, /ʁ/, liaison, u vs ou), record → compare → retry; fluency mini-metrics; content from items and story lines.
- **Full L1 Coach:** quality pass for hi, pa, ur, tl, zh, ar, fa, es, pt (LLM eval with native-speaker spot checks; glossary of grammar terms per L1 in `packages/agents/glossaries`).
- **(Optional) RealtimeVoiceProvider** behind the same interface (Section 8.3); feature-flagged A/B against turn-based on latency and completion.

**User stories:**

- *As a learner I want to come back to find out what happens next.* AC: episode completion rate tracked; the next-episode teaser shows at the end.
- *As a learner I can fix specific sounds.* AC: phoneme-level feedback highlights at least the worst 2 phonemes with tips in L1.

**DoD:** S1 episodes 1–4 live behind a flag; Shadow Studio live.

> **Kickoff prompt:** "Build M8 from docs/PRD.md: the Canada Life episode engine and Story Director, the story admin editor and season 1 episodes 1–4, Shadow Studio with pronunciation feedback, the L1 Coach quality pass, and (behind a flag) the realtime voice provider."

---

## M9: Certificates, Results Loop, Calibrator v1/v2, Results Wall, Human Review

**Goal:** prove accuracy and build the data moat.

**Scope:**

- **Certificate upload:** photo/PDF → `certificates` bucket; the user enters raw scores (with Score Translator helper); optional OCR-assisted prefill (LLM vision via gateway) that the user confirms; staff verification queue (`document_checked`). Research consent toggle. Reward: 1 free month or a donation option (configurable).
- **Results Loop:** link the certificate to predictions made in the 14 days before `test_date`; store pairs `(prediction, actual)` per skill.
- **Calibrator v1** (isotonic on gold marks) and **v2** (adds certificate pairs + per-L1 offsets): `calibrate` job writes a candidate `model_versions` row with metrics; `/admin/models` shows metrics vs gates; an admin promotes it (shadow mode first: compute both, show active).
- **Accuracy report page** (public, web): within-1 accuracy, n, date range, and the honest limitations text.
- **Results Wall:** anonymised verified outcomes ("Speaking 5.8 → 7 in 9 weeks, Hindi speaker, TEF"), opt-in only.
- **Human Examiner Review marketplace:** learner books a review of a mock (price set by admin); assigned examiner marks it in `/examiner` with comments; the result is shown beside the AI result; the sample joins the gold set with consent.

**User stories:**

- *As a learner I'm rewarded for sharing my real result and it helps others.* AC: upload in under 2 minutes; the reward is applied after verification.
- *As the team we can see how accurate we are.* AC: /admin/models shows within-1 by skill and by L1; promotion is blocked if gates fail.

**DoD:** first public accuracy report generated (even if n is small, it is labelled as such).

> **Kickoff prompt:** "Build M9 from docs/PRD.md: certificate upload with OCR prefill and the verification queue, the Results Loop, Calibrator v1 and v2 with shadow mode and admin promotion, the public accuracy report, the Results Wall and the human examiner review marketplace."

---

## M10: B2B Console, Duels, Theme Radar, billing completion, hardening, launch

**Scope:**

- **B2B Console (`/b2b`):** orgs, seats, invites (magic links), cohort dashboard (Seven Meter per client, readiness, activity), client PDF progress reports, white-label colours and logo; RLS by `org_id` + a consent toggle so learners choose what consultants see.
- **Examiner Duels:** asynchronous ranked speaking battles on the same prompt within a level league; AI score + peer votes (peer weight capped at 30%); seasonal leagues (4 weeks); moderation.
- **Theme Radar:** after an official exam, users can report *themes and formats only* (structured form: topic category, task type, perceived difficulty); aggregated weekly into theme weights that bias Content Studio generation; free-text is moderated for verbatim questions (rejected).
- **Billing completion:** pass guarantee logic (plan completion ≥ 80% + mocks done + an official result below target → free extension); regional pricing (CAD, INR); B2B invoicing via Stripe.
- **Hardening:** load test the scoring pipeline (100 concurrent submissions), DLQ alerting, backups/PITR, security review (RLS audit script, storage policy tests), privacy (data export + delete-account flows, Law 25 privacy impact assessment checklist, privacy officer contact), accessibility audit, app-store submission assets, status page.

**DoD:** the Launch checklist (Appendix E) is complete.

> **Kickoff prompt:** "Build M10 from docs/PRD.md: the B2B console, Examiner Duels, Theme Radar, billing completion including the pass guarantee and regional pricing, then run the hardening tasks and Appendix E launch checklist."

# 15. Analytics events (minimum set)

`onboarding_step{step}`, `crs_aha_viewed{delta}`, `diagnostic_completed{skills}`, `attempt_submitted{skill,context}`, `attempt_scored{skill,nclc,uncertain,latency_ms}`, `feedback_viewed{section}`, `rewrite_viewed`, `mission_started/completed{type,minutes}`, `streak_day_qualified`, `paywall_viewed{trigger}`, `purchase_completed{tier,source}`, `speaking_session_started/ended{blueprint,pressure,abandoned}`, `mock_completed{exam,readiness}`, `readiness_viewed{band}`, `nudge_sent/opened{arm}`, `squad_joined`, `clip_shared`, `episode_completed{id}`, `certificate_uploaded{exam}`, `prediction_error{skill,abs_err}`.

**North-star dashboard:** Verified Sevens per month · within-1 accuracy · effortful minutes per WAU on the weakest skill · D1/D7/D30 · diagnostic→paid conversion · AI cost per active user.

# 16. Security, privacy and compliance checklist

- RLS on every table; automated RLS test suite (user A vs user B vs staff) in CI.
- Service-role key only in server code (lint rule blocks importing `serviceClient` outside `apps/web/app/api` and `packages/*/server`).
- Storage: private buckets; signed URLs ≤ 1 h.
- Voice consent required before the first recording; settings show retention days; one-tap delete of all audio.
- Data export (JSON + audio zip) and account deletion (hard delete within 30 days, documented).
- Canadian data region; vendor list and DPAs recorded in `docs/privacy/vendors.md`.
- Law 25: privacy impact assessment before launch, privacy officer named on the site, privacy policy in French and English.
- Minors: 18+ only at launch (birth-year check); SLE/school variants later need a separate review.
- Immigration disclaimer component on every Strategist screen.
- Content policy: no verbatim real exam items; moderation on community features.
- Secrets in Vercel/EAS env only; rotate quarterly.

# 17. Risks and mitigations (build-level)

| Risk | Mitigation in build |
|---|---|
| Scores don't match examiners | Gold set + evals gates + "Beta estimate" label + CI + uncertain state |
| Voice latency feels robotic | Streaming TTS, short examiner turns, filler sound while thinking, realtime provider in M8 |
| AI costs too high | Tier routing, caching, single-grader for drills, per-user budgets, distillation later |
| Accent bias | Per-L1 audits, calibrator offsets, diverse gold set |
| Serverless timeouts | All scoring async via queues; `maxDuration` per route |
| App-store rejection (payments, AI) | RevenueCat IAP, clear AI disclosure, reporting tools in community features |
| Content leakage concerns | Original items only, similarity checks, Theme Radar never collects verbatim questions |

# Appendix A: `CLAUDE.md` template

```md
# Niveau 7 — working notes for Claude Code
## Source of truth
docs/PRD.md (this PRD). Build one module at a time (M0→M10). Current module: <Mx>.
## Commands
pnpm i · pnpm dev · pnpm -F mobile start · pnpm -F web dev · pnpm test · pnpm evals --suite writing
supabase start · supabase db reset · supabase migration new <name> · pnpm db:types
## Rules
- All AI calls via packages/ai (Model Gateway). Agents in packages/agents with Zod I/O.
- Never expose SUPABASE_SERVICE_ROLE_KEY or provider keys to apps/mobile.
- Every table has RLS. Add tests for new policies.
- Long work → queue + /api/jobs/run. Never block a request > 10 s.
- Copy tone: honest, warm, no guilt. UI strings in en + fr.
## Built so far
- M0: ...
## Decisions log
- YYYY-MM-DD: ...
```

# Appendix B: Taxonomies to seed

**Micro-skills (≈60, examples):**

- *Speaking:* SPK_FLUENCY, SPK_PRON_NASALS, SPK_PRON_R, SPK_LIAISON, SPK_QUESTIONS (TEF A), SPK_ARGUMENT, SPK_CONCESSION, SPK_REBUTTAL, SPK_REGISTER, SPK_INTERACTION, SPK_TENSES, SPK_RANGE …
- *Writing:* WRT_TASK_COMPLETION, WRT_CONNECTORS, WRT_PARAGRAPHING, WRT_GENDER_AGREEMENT, WRT_VERB_AGREEMENT, WRT_PASSE_IMPARFAIT, WRT_SUBJONCTIF, WRT_PRONOUNS_Y_EN, WRT_REGISTER_LETTER, WRT_ARGUMENT, WRT_RANGE, WRT_SPELLING_ACCENTS …
- *Listening:* LIS_GIST, LIS_DETAIL, LIS_NUMBERS_DATES, LIS_IMPLICIT, LIS_ACCENT_QC, LIS_ACCENT_ACADIAN, LIS_ACCENT_WAFR, LIS_SPEED, LIS_NOISE …
- *Reading:* REA_SKIM, REA_SCAN, REA_INFERENCE, REA_VOCAB_CONTEXT, REA_TEXT_TYPE, REA_TIME_MGMT …

**Error taxonomy (examples):** GENDER_AGREEMENT, ADJ_AGREEMENT, VERB_CONJUGATION, PASSE_IMPARFAIT, SUBJONCTIF_MISSING, PREPOSITION, ARTICLE_PARTITIVE, PRONOUN_Y_EN, NEGATION, CONNECTOR_REPETITION, REGISTER_MISMATCH, ANGLICISM, SPELLING_ACCENT, NASAL_VOWEL, R_SOUND, LIAISON_MISSING, U_OU_CONFUSION, HESITATION_LONG, TASK_ELEMENT_MISSING.

# Appendix C: Mission templates (Planner)

| Type | Minutes | Skill | Rule of use |
|---|---|---|---|
| examiner_session | 12–18 | speaking | ≥ 3/week when speaking is weakest |
| xray | 15–25 | writing | alternate task types |
| armour_drill | 8–12 | speaking/writing | after an argument-related error |
| genome_review | 3–6 | any | daily when FSRS items are due |
| listening_set | 10–15 | listening | accent ladder progression |
| reading_set | 10–15 | reading | timed mode in the final 3 weeks |
| shadowing | 6–10 | speaking | pronunciation errors present |
| story_episode | 15–20 | mixed | 1–2/week as a reward slot |
| mock | 60–170 | all | every 14 days; final 2 weeks weekly |

# Appendix D: Future options (not in v1)

- **Python ML service** (FastAPI on a GPU host such as Modal) for fine-tuned speech/writing scorers and deep knowledge tracing once data volume justifies it; called through the gateway like any provider.
- **On-device VAD and STT** for lower latency.
- **Native modules** for background audio capture.

# Appendix E: Launch checklist

- [ ] Gold set ≥ 150 per skill (speaking, writing) and gates pass, or the "Beta" label is visible
- [ ] RLS test suite green; pen test of API auth and storage
- [ ] Privacy policy (EN/FR), terms, AI disclosure, immigration disclaimer, Law 25 privacy impact assessment done
- [ ] App Store / Play listings, screenshots, review notes (demo account)
- [ ] RevenueCat + Stripe live mode; restore purchases tested
- [ ] PostHog dashboards: north star, funnel, retention, AI cost
- [ ] On-call runbook: queue backlog, provider outage (fallbacks), DLQ replay
- [ ] Support inbox + in-app feedback
- [ ] Accessibility pass (screen reader on key flows)
- [ ] Backups/PITR enabled; data export and delete tested
