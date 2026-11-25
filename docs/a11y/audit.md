# Accessibility audit — 2026-11-25

Tool: axe-core 4.10 (WCAG 2.0/2.1 A + AA rules) run in Chromium via Playwright on the production build.
Plus manual checks: keyboard-only navigation of sign-in → onboarding → write → result, focus visible on all
controls, `prefers-reduced-motion` (MotionConfig + CSS guard), screen-reader names on icon-only buttons.

## Result: 0 violations on 33 screens
Landing, pricing, accuracy, Results Wall, privacy, terms, AI disclosure, status, sign-in, Home, Train, Plan, Me,
billing, Duels, Theme Radar, certificate upload, results, reviews, Shadow Studio, Canada Life, Writing X-Ray, Squad,
Error Genome, B2B (clients, seats & brand, billing), admin (overview, launch, arena, support inbox, models, certificates).

## Fixed in this pass
| Issue | Where | Fix |
|---|---|---|
| `aria-label` on a plain `span` (aria-prohibited-attr) | animated headings (WordsReveal) | screen-reader text in `sr-only`, animated words `aria-hidden` |
| Muted text below 4.5:1 | shell nav labels, locale toggle, segmented controls, help button | navy 55–60% → 75–80% |
| Footer headings / legal line below 4.5:1 on ink | marketing footer | white 35–40% → 60% |
| Link distinguishable only by colour | footer RCIC link | underlined |
| Status colours below 4.5:1 | /status | emerald-700, dark amber |
| Rest-day dates, “coming” labels, small tinted chips | Plan, Canada Life, Write | darker text tokens |
| White-label brand colours | B2B | automatic white/navy text choice + contrast warning under 4.5:1 |

## Still to do before store submission
- VoiceOver (iOS) and TalkBack (Android) pass on the Expo build (ADR-1).
- Captions for any human-recorded listening audio (transcripts already available after each clip).
