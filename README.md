# Niveau 7

French exam preparation for people moving to Canada: TEF Canada and TCF Canada, aimed at NCLC 7 in all four skills.

**Status:** front end for Modules 1–6 of the PRD, running on an in-browser mock data layer. Supabase is connected at the end of the front-end build. Not deployed.

## Run it

Requires Node 20+ and pnpm 10.

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm test         # unit tests (vitest)
pnpm build        # production build
```

Sign in with any email; the one-time code is accepted in preview mode. Staff screens are under `/admin` (set the profile role to `admin` in the demo).

## What’s inside

| Module | Area |
|---|---|
| M1 | Landing page, sign-in, learner shell, profile and consents, admin agent runs and queues |
| M2 | Onboarding and goals, CRS Impact Panel, Score Translator, public CRS calculator, draws admin |
| M3 | Writing X-Ray, grader panel and Coach (preview scorer), Examiner Portal, Content Studio, gold set, rubrics, evals |
| M4 | Examiner Twin (speaking), Confidence Mode, speaking diagnostic, latency and voices admin |
| M5 | Learner model (BKT, FSRS, forecaster), Planner and missions, Mastery Streak, Error Genome, Argument Armour, Payments v1 (preview) |
| M6 | Reading and listening with Rasch IRT, Canada Ear, Reading Speed Lab, full Gap Radar, Boss Mocks, Readiness, Ghost Run, Exam Fit Test, Booking Strategist |

- `docs/PRD.md`: the product requirements (source of truth)
- `docs/CHANGELOG.md`: what each module added
- `CLAUDE.md`: working notes, layout and decisions log

## Preview stand-ins

These are clearly labelled in the UI and are replaced when the backend is connected:

- Writing and speaking scoring use deterministic rule-based scorers.
- Examiner voices use the browser’s speech synthesis.
- Checkout takes no payment and uses placeholder prices.

## Environment

Copy `apps/web/.env.example` to `apps/web/.env.local` when connecting Supabase. Never commit real keys.
