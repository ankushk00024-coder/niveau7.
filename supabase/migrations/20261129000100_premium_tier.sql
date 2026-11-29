-- Parlé 7 Premium ($29 CAD / month). Own migration: a new enum value can't be used in the transaction that adds it.
alter type public.plan_tier add value if not exists 'premium';
