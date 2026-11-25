# Vendors and data-processing agreements

Fill in and sign DPAs before launch. Region = where personal information is processed.

| Vendor | Purpose | Data | Region | DPA |
|--------|---------|------|--------|-----|
| Supabase | Database, auth, storage | All app data | US East (us-east-1) during preview → move to ca-central-1 before commercial launch | ☐ |
| Vercel / Cloudflare | Hosting, edge | Request metadata | Global edge; origin in Canada | ☐ |
| LLM provider(s) via Model Gateway | Scoring, coaching, generation | Task text only (no name/email), no training | TBD | ☐ |
| Speech provider | STT / TTS / pronunciation | Audio clips for the task | TBD | ☐ |
| Stripe | Web payments | Billing details (never stored by us) | Canada/US | ☐ |
| RevenueCat | App-store entitlements | App user id, purchase receipts | US | ☐ |
| PostHog | Product analytics | Pseudonymous events (§15) | EU/US cloud or self-host | ☐ |
| Expo / APNs / FCM | Push notifications | Device token | US | ☐ |
