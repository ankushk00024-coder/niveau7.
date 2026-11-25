# Law 25 — privacy impact assessment (PIA) checklist

Status: **draft** — to be completed with counsel before the commercial launch.

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1 | Person in charge of personal information named and published | ☐ to do | /privacy (placeholder section 8) |
| 2 | Inventory of personal information (purpose, source, retention) | ☑ draft | lib/types.ts mirrors every table; PRD §7 |
| 3 | Consent is specific, separate and revocable (voice, research, marketing, consultant sharing, Results Wall) | ☑ built | Me → Privacy & consent; /join consent scopes |
| 4 | Data minimisation for AI providers (no name/email sent) | ☑ design | Model Gateway contract (PRD §9) |
| 5 | Retention limits (audio 30/90/365 days; deletion ≤ 30 days) | ☑ built | audio retention purge; delete-account flow |
| 6 | Access & portability (machine-readable export) | ☑ built | Me → Your data → ZIP (JSON + audio + certificates) |
| 7 | Cross-border transfer assessment (preview in us-east-1 → Canadian region before launch; vendors outside Canada) | ☐ to do | docs/privacy/vendors.md |
| 8 | Security safeguards (RLS, private buckets, signed URLs ≤ 1 h, secrets server-only) | ◐ partial | docs/security/rls-test-plan.md; rules test |
| 9 | Incident response & breach register (CAI notification) | ☐ to do | docs/ops/runbook.md |
| 10 | Privacy by default (most protective settings on by default) | ☑ built | consultant samples off by default; wall opt-in |
| 11 | Minors (18+ only) | ☑ built | birth-year check on profile; terms |
| 12 | Policy in French and English | ☑ built | /privacy (EN/FR) |
