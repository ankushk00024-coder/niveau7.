# RLS & storage test plan (runs in CI once Supabase is connected)

Three actors per test: **user A**, **user B**, **staff** (role ≥ content_editor), plus **consultant C** (b2b_admin of org O).

| Table / bucket | A reads own | A reads B | A writes B | Staff reads | Consultant C reads A |
|---|---|---|---|---|---|
| profiles, goals, attempts, scores, feedback | ✔ | ✘ | ✘ | ✔ (support view) | only fields in A's `org_members.scope`, only if A ∈ O |
| level_estimates, level_history, plans, missions | ✔ | ✘ | ✘ | ✔ | levels/readiness/activity per scope |
| certificates (+ bucket `certificates/`) | ✔ | ✘ | ✘ | ✔ (verification) | ✘ |
| audio bucket `audio/{uid}/…` | ✔ (signed URL ≤ 1 h) | ✘ | ✘ | ✘ | ✘ |
| gold_samples, gold_marks | ✘ | ✘ | ✘ | examiners/staff only | ✘ |
| duel_submissions | own + league peers (hidden=false) | league only | ✘ | ✔ | ✘ |
| theme_reports | own | ✘ | ✘ | aggregates only | ✘ |
| orgs, org_invites | — | — | — | ✔ | own org only |

Also: service-role key only in server code (lint + `lib/ops/rules.test.ts`), storage policies tested with
expired signed URLs, and a pen test of `/api/v1/*` auth (JWT tampering, IDOR on attempt ids).
