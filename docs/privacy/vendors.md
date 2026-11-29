# Vendors and data-processing agreements

Fill in and sign DPAs before launch. Region = where personal information is processed.

| Vendor | Purpose | Data | Region | DPA |
|--------|---------|------|--------|-----|
| Supabase | Database, auth, storage | All app data | US East (us-east-1) during preview → move to ca-central-1 before commercial launch | ☐ |
| Vercel / Cloudflare | Hosting, edge | Request metadata | Global edge; origin in Canada | ☐ |
| Google (Gemini API) via Model Gateway | Writing/speaking scoring + coaching, examiner replies | Task text / transcript + first-language code only (no name/email). Free tier during preview — **move to a paid tier before launch** (free-tier prompts may be used to improve Google products) | US/global | ☐ |
| Lingolix | Pronunciation scoring (per syllable) in the Pronunciation feature | The learner's recording of one practice sentence (≤ 60 s) + the sentence text; no name/email. Processed in memory, not stored | Germany (Hetzner) | ☐ |
| Stripe | Web payments: Checkout, Billing (subscriptions), Invoicing, Tax, customer portal | Email, name, billing address, card/Apple Pay details (card data held by Stripe only — we never receive full card numbers). We store: Stripe customer/subscription/invoice ids, amounts, tax, status, hosted invoice links | Canada/US | ☐ |
| RevenueCat | App-store entitlements | App user id, purchase receipts | US | ☐ |
| PostHog | Product analytics | Pseudonymous events (§15) | EU/US cloud or self-host | ☐ |
| Expo / APNs / FCM | Push notifications | Device token | US | ☐ |
