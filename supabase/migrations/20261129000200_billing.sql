-- ════════════════════════════════════════════════════════════════════════════════════════════════
-- Billing (Stripe Payments + Billing + Invoicing + Tax).
--
-- Source of truth for paid access is `billing_entitlements` (grants). `public.entitlements` stays the one-row-per-user
-- summary the app already reads; it is recomputed from the grants here, never written by clients.
--
-- Writes happen only inside the SECURITY DEFINER functions below, each one atomic (one transaction), called by the
-- server with a shared secret whose SHA-256 lives in `private.billing_config` (set outside migrations). Clients can only
-- read their own rows (RLS) and call `billing_me()` / `feature_trial_take()` / `feature_access()` as themselves.
--
-- Concurrency: unique Stripe ids everywhere, ON CONFLICT upserts, per-user / per-subscription advisory transaction
-- locks (never a global lock), event claims with a unique stripe_event_id, and a `synced_at` guard so an older snapshot
-- of a subscription can never overwrite a newer one. Money is integer minor units (bigint), never floats.
-- ════════════════════════════════════════════════════════════════════════════════════════════════

create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.billing_config (
  id boolean primary key default true check (id),
  secret_hash bytea not null,
  grace_days int not null default 7 check (grace_days between 0 and 30),
  renewal_buffer_hours int not null default 24 check (renewal_buffer_hours between 0 and 72),
  trial_minutes int not null default 60 check (trial_minutes between 5 and 1440),
  updated_at timestamptz not null default now()
);
revoke all on private.billing_config from public;

-- ── tables ──────────────────────────────────────────────────────────────────────────────────────

create table public.billing_customers (
  stripe_customer_id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  livemode boolean not null,
  created_at timestamptz not null default now(),
  unique (user_id, livemode)
);

create table public.billing_checkout_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id text not null,
  status text not null default 'creating' check (status in ('creating', 'open', 'complete', 'expired', 'failed')),
  stripe_checkout_session_id text unique,
  url text,
  livemode boolean not null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- one live checkout per user and plan: double clicks reuse it (and its Stripe idempotency key)
create unique index billing_checkout_one_live on public.billing_checkout_attempts (user_id, plan_id) where status in ('creating', 'open');

create table public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stripe_subscription_id text not null unique,
  stripe_customer_id text not null,
  stripe_price_id text,
  plan_id text,
  status text not null check (status in ('incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused')),
  currency text,
  billing_interval text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancel_at timestamptz,
  canceled_at timestamptz,
  ended_at timestamptz,
  trial_start timestamptz,
  trial_end timestamptz,
  collection_paused boolean not null default false,
  latest_invoice_id text,
  livemode boolean not null,
  synced_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index billing_subscriptions_user on public.billing_subscriptions (user_id, created_at desc);

create table public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stripe_invoice_id text not null unique,
  stripe_customer_id text not null,
  stripe_subscription_id text,
  number text,
  status text not null check (status in ('draft', 'open', 'paid', 'uncollectible', 'void')),
  billing_reason text,
  currency text not null,
  subtotal bigint not null default 0,
  tax bigint not null default 0,
  total bigint not null default 0,
  amount_due bigint not null default 0,
  amount_paid bigint not null default 0,
  amount_remaining bigint not null default 0,
  hosted_invoice_url text,
  invoice_pdf text,
  period_start timestamptz,
  period_end timestamptz,
  due_date timestamptz,
  paid_at timestamptz,
  stripe_created_at timestamptz,
  livemode boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index billing_invoices_user on public.billing_invoices (user_id, stripe_created_at desc);
create index billing_invoices_sub on public.billing_invoices (stripe_subscription_id);

create table public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stripe_customer_id text,
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  stripe_invoice_id text unique,
  stripe_charge_id text unique,
  stripe_subscription_id text,
  plan_id text,
  amount bigint not null check (amount >= 0),
  amount_refunded bigint not null default 0 check (amount_refunded >= 0),
  currency text not null,
  status text not null check (status in ('pending', 'processing', 'requires_action', 'succeeded', 'failed', 'canceled', 'partially_refunded', 'refunded')),
  payment_type text not null check (payment_type in ('subscription', 'one_time')),
  failure_code text,
  failure_reason text,
  disputed boolean not null default false,
  paid_at timestamptz,
  livemode boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index billing_payments_user on public.billing_payments (user_id, created_at desc);

create table public.billing_refunds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid references public.billing_payments(id) on delete set null,
  stripe_refund_id text not null unique,
  stripe_charge_id text,
  stripe_payment_intent_id text,
  amount bigint not null check (amount >= 0),
  currency text not null,
  status text not null,
  reason text,
  livemode boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.billing_disputes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  payment_id uuid references public.billing_payments(id) on delete set null,
  stripe_dispute_id text not null unique,
  stripe_charge_id text,
  amount bigint not null check (amount >= 0),
  currency text not null,
  status text not null,
  reason text,
  livemode boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.billing_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id text,
  entitlement_type text not null check (entitlement_type in ('subscription', 'one_time', 'manual')),
  source_subscription_id uuid unique references public.billing_subscriptions(id) on delete cascade,
  source_payment_id uuid unique references public.billing_payments(id) on delete cascade,
  status text not null check (status in ('active', 'expired', 'revoked')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (source_subscription_id is not null or source_payment_id is not null or entitlement_type = 'manual')
);
create index billing_entitlements_user on public.billing_entitlements (user_id, status, expires_at);

create table public.stripe_events (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text not null unique,
  event_type text not null,
  stripe_object_id text,
  livemode boolean not null,
  api_version text,
  event_created_at timestamptz,
  status text not null check (status in ('processing', 'processed', 'failed', 'ignored')),
  attempt_count int not null default 1,
  last_error text,
  received_at timestamptz not null default now(),
  processing_started_at timestamptz,
  processed_at timestamptz
);
create index stripe_events_retry on public.stripe_events (status, received_at) where status in ('failed', 'processing');

-- Outbox for future email / admin hooks: one row per business event, deduplicated. Nothing reads it yet.
create table public.billing_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null,
  ref text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  unique (kind, ref)
);

create table public.feature_trials (
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature text not null,
  started_at timestamptz not null default now(),
  primary key (user_id, feature)
);

-- ── RLS: read own (or staff); no client writes ───────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['billing_customers', 'billing_checkout_attempts', 'billing_subscriptions', 'billing_invoices', 'billing_payments',
                           'billing_refunds', 'billing_disputes', 'billing_entitlements', 'stripe_events', 'billing_notifications', 'feature_trials'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['billing_subscriptions', 'billing_invoices', 'billing_payments', 'billing_refunds', 'billing_entitlements', 'feature_trials'] loop
    execute format('create policy "%s: read own or staff" on public.%I for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()))', t, t);
  end loop;
  foreach t in array array['billing_customers', 'billing_checkout_attempts', 'billing_disputes', 'stripe_events', 'billing_notifications'] loop
    execute format('create policy "%s: staff read" on public.%I for select to authenticated using ((select public.is_staff()))', t, t);
  end loop;
end $$;
revoke select on public.billing_customers, public.billing_checkout_attempts, public.stripe_events, public.billing_notifications, public.billing_disputes from anon;

-- ── internals ───────────────────────────────────────────────────────────────────────────────────

create or replace function private.billing_auth(p_secret text) returns void
language plpgsql security definer set search_path = private, extensions, pg_temp as $$
declare h bytea;
begin
  select secret_hash into h from private.billing_config where id;
  if h is null or p_secret is null or length(p_secret) < 32 or extensions.digest(p_secret, 'sha256') <> h then
    raise exception 'billing_forbidden' using errcode = '42501';
  end if;
end $$;

create or replace function private.ts(p numeric) returns timestamptz language sql immutable as $$
  select case when p is null then null else to_timestamp(p) end $$;

/** Which app user a Stripe customer belongs to. Metadata must agree with our own customer map. */
create or replace function private.billing_user_for(p_customer text, p_meta_user text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare u uuid; m uuid;
begin
  select user_id into u from public.billing_customers where stripe_customer_id = p_customer;
  begin m := nullif(p_meta_user, '')::uuid; exception when others then m := null; end;
  if u is not null then
    if m is not null and m <> u then raise exception 'billing_user_mismatch'; end if;
    return u;
  end if;
  if m is null or not exists (select 1 from public.profiles where id = m) then raise exception 'billing_unknown_customer'; end if;
  return m;
end $$;

create or replace function private.billing_notify(p_user uuid, p_kind text, p_ref text, p_data jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.billing_notifications (user_id, kind, ref, data) values (p_user, p_kind, p_ref, coalesce(p_data, '{}'::jsonb))
  on conflict (kind, ref) do nothing $$;

/** Recompute the one-row summary (`public.entitlements`) from the grants. Never downgrades a manual/B2B grant. */
create or replace function private.billing_refresh_summary(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; renew boolean := false;
begin
  select e.* into g from public.billing_entitlements e
   where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.starts_at <= now()
     and (e.expires_at is null or e.expires_at > now())
   order by e.expires_at desc nulls first limit 1;
  if found then
    if g.source_subscription_id is not null then
      select s.status in ('active', 'trialing') and not s.cancel_at_period_end and not s.collection_paused into renew
        from public.billing_subscriptions s where s.id = g.source_subscription_id;
    end if;
    insert into public.entitlements as x (user_id, tier, source, product_id, expires_at, will_renew, updated_at)
    values (p_user, 'premium', 'stripe', g.product_id, g.expires_at, coalesce(renew, false), now())
    on conflict (user_id) do update set tier = 'premium', source = 'stripe', product_id = excluded.product_id,
      expires_at = excluded.expires_at, will_renew = excluded.will_renew, updated_at = now()
    where x.source is null or x.source = 'stripe' or x.tier = 'free'
       or (x.expires_at is not null and x.expires_at < now());
  else
    update public.entitlements set tier = 'free', will_renew = false, updated_at = now()
     where user_id = p_user and source = 'stripe' and tier <> 'free';
  end if;
end $$;

/** Derive the access grant of one subscription from its Stripe state (the only place that policy lives). */
create or replace function private.billing_sync_subscription_grant(p_sub uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s record; buf_h int; grace_d int; until_ts timestamptz; e_id uuid; e_revoked timestamptz; st text; revoked boolean;
begin
  select * into s from public.billing_subscriptions where id = p_sub;
  if not found then return; end if;
  select coalesce(max(renewal_buffer_hours), 24), coalesce(max(grace_days), 7) into buf_h, grace_d from private.billing_config where id;
  until_ts := case
    when s.status in ('active', 'trialing') then s.current_period_end + make_interval(hours => buf_h)
    when s.status = 'past_due' then s.current_period_end + make_interval(days => grace_d)  -- Stripe is retrying
    when s.status = 'canceled' then least(coalesce(s.ended_at, s.canceled_at, now()), coalesce(s.current_period_end, now()))
    else null end;                                    -- incomplete / incomplete_expired / unpaid / paused: never paid access
  select id, revoked_at into e_id, e_revoked from public.billing_entitlements where source_subscription_id = p_sub for update;
  if e_id is null and until_ts is null then return; end if;
  -- a full refund or a lost dispute revokes until a newer invoice is paid
  revoked := e_revoked is not null and not exists (
    select 1 from public.billing_invoices i where i.stripe_subscription_id = s.stripe_subscription_id and i.status = 'paid' and i.paid_at > e_revoked);
  st := case when revoked then 'revoked' when until_ts is not null and until_ts > now() then 'active' else 'expired' end;
  if e_id is null then
    insert into public.billing_entitlements (user_id, product_id, entitlement_type, source_subscription_id, status, starts_at, expires_at)
    values (s.user_id, s.plan_id, 'subscription', p_sub, st, now(), coalesce(until_ts, now()));
  else
    update public.billing_entitlements set product_id = s.plan_id, status = st, expires_at = coalesce(until_ts, least(expires_at, now())),
      revoked_at = case when revoked then revoked_at else null end, revoke_reason = case when revoked then revoke_reason else null end,
      updated_at = now()
     where id = e_id;
  end if;
  perform private.billing_refresh_summary(s.user_id);
end $$;

create or replace function private.billing_revoke_for_payment(p_payment uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare p record; sid uuid;
begin
  select * into p from public.billing_payments where id = p_payment;
  if not found then return; end if;
  if p.stripe_subscription_id is not null then
    select id into sid from public.billing_subscriptions where stripe_subscription_id = p.stripe_subscription_id;
    update public.billing_entitlements set status = 'revoked', revoked_at = now(), revoke_reason = p_reason, updated_at = now()
     where source_subscription_id = sid and revoked_at is null;
  else
    update public.billing_entitlements set status = 'revoked', revoked_at = now(), revoke_reason = p_reason, updated_at = now()
     where source_payment_id = p_payment and revoked_at is null;
  end if;
  perform private.billing_refresh_summary(p.user_id);
end $$;

create or replace function private.billing_has_access(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now()))
      or exists (select 1 from public.entitlements x where x.user_id = p_user and x.tier <> 'free'
                   and coalesce(x.source, '') in ('manual', 'b2b', 'guarantee') and (x.expires_at is null or x.expires_at > now())) $$;

-- ── server API (secret-gated) ───────────────────────────────────────────────────────────────────

create or replace function public.billing_customer_get(p_secret text, p_user uuid, p_livemode boolean) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c text;
begin
  perform private.billing_auth(p_secret);
  select stripe_customer_id into c from public.billing_customers where user_id = p_user and livemode = p_livemode;
  return c;
end $$;

/** Saves the user ↔ customer link; returns the customer that is stored (the first one wins under a race). */
create or replace function public.billing_customer_put(p_secret text, p_user uuid, p_customer text, p_livemode boolean) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare c text;
begin
  perform private.billing_auth(p_secret);
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'billing_unknown_user'; end if;
  insert into public.billing_customers (stripe_customer_id, user_id, livemode) values (p_customer, p_user, p_livemode) on conflict do nothing;
  select stripe_customer_id into c from public.billing_customers where user_id = p_user and livemode = p_livemode;
  return c;
end $$;

/** Start (or reuse) a checkout for user + plan. Serialised per user, so double clicks share one attempt. */
create or replace function public.billing_checkout_begin(p_secret text, p_user uuid, p_plan text, p_livemode boolean) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a record;
begin
  perform private.billing_auth(p_secret);
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || p_user::text, 0));
  if private.billing_has_access(p_user) then return jsonb_build_object('already_active', true); end if;
  update public.billing_checkout_attempts set status = 'expired', updated_at = now()
   where user_id = p_user and status in ('creating', 'open')
     and ((expires_at is not null and expires_at < now() + interval '2 minutes') or (status = 'creating' and created_at < now() - interval '10 minutes'));
  select * into a from public.billing_checkout_attempts where user_id = p_user and plan_id = p_plan and status in ('creating', 'open');
  if not found then
    insert into public.billing_checkout_attempts (user_id, plan_id, livemode) values (p_user, p_plan, p_livemode) returning * into a;
  end if;
  return jsonb_build_object('already_active', false, 'attempt_id', a.id, 'status', a.status, 'url', a.url, 'session_id', a.stripe_checkout_session_id);
end $$;

create or replace function public.billing_checkout_opened(p_secret text, p_attempt uuid, p_session text, p_url text, p_expires_at timestamptz) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.billing_auth(p_secret);
  update public.billing_checkout_attempts set status = 'open', stripe_checkout_session_id = p_session, url = p_url, expires_at = p_expires_at, updated_at = now()
   where id = p_attempt and status in ('creating', 'open');
end $$;

create or replace function public.billing_checkout_failed(p_secret text, p_attempt uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.billing_auth(p_secret);
  update public.billing_checkout_attempts set status = 'failed', updated_at = now() where id = p_attempt and status = 'creating';
end $$;

/** Claim a webhook event for processing. Returns 'claimed', 'duplicate' (already done) or 'busy' (another worker has it). */
create or replace function public.billing_event_claim(p_secret text, p_event_id text, p_type text, p_object text, p_livemode boolean,
                                                      p_api_version text, p_created bigint) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; st text;
begin
  perform private.billing_auth(p_secret);
  insert into public.stripe_events as x (stripe_event_id, event_type, stripe_object_id, livemode, api_version, event_created_at, status, processing_started_at)
  values (p_event_id, p_type, p_object, p_livemode, p_api_version, private.ts(p_created), 'processing', now())
  on conflict (stripe_event_id) do update set status = 'processing', attempt_count = x.attempt_count + 1, processing_started_at = now(), last_error = null
   where x.status = 'failed' or (x.status = 'processing' and x.processing_started_at < now() - interval '2 minutes')
  returning 'claimed' into r;
  if r is not null then return r; end if;
  select status into st from public.stripe_events where stripe_event_id = p_event_id;
  return case when st in ('processed', 'ignored') then 'duplicate' else 'busy' end;
end $$;

create or replace function public.billing_event_finish(p_secret text, p_event_id text, p_status text, p_error text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.billing_auth(p_secret);
  if p_status not in ('processed', 'failed', 'ignored') then raise exception 'billing_bad_status'; end if;
  update public.stripe_events set status = p_status, processed_at = case when p_status = 'failed' then null else now() end,
    last_error = left(p_error, 500) where stripe_event_id = p_event_id;
end $$;

/**
 * Apply a subscription snapshot (fetched from Stripe by the server just before). Older snapshots are ignored, so
 * events that arrive out of order can't roll the state back.
 */
create or replace function public.billing_apply_subscription(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare u uuid; s record; prev text; synced timestamptz := private.ts((p->>'synced_at')::numeric / 1000);
begin
  perform private.billing_auth(p_secret);
  perform pg_advisory_xact_lock(hashtextextended('billing:sub:' || (p->>'id'), 0));
  u := private.billing_user_for(p->>'customer', p->>'user_id');
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || u::text, 0));
  insert into public.billing_customers (stripe_customer_id, user_id, livemode) values (p->>'customer', u, (p->>'livemode')::boolean) on conflict do nothing;
  select status into prev from public.billing_subscriptions where stripe_subscription_id = p->>'id';
  insert into public.billing_subscriptions as x (user_id, stripe_subscription_id, stripe_customer_id, stripe_price_id, plan_id, status, currency,
     billing_interval, current_period_start, current_period_end, cancel_at_period_end, cancel_at, canceled_at, ended_at, trial_start, trial_end,
     collection_paused, latest_invoice_id, livemode, synced_at)
  values (u, p->>'id', p->>'customer', p->>'price_id', p->>'plan_id', p->>'status', p->>'currency', p->>'interval',
     private.ts((p->>'current_period_start')::numeric), private.ts((p->>'current_period_end')::numeric), coalesce((p->>'cancel_at_period_end')::boolean, false),
     private.ts((p->>'cancel_at')::numeric), private.ts((p->>'canceled_at')::numeric), private.ts((p->>'ended_at')::numeric),
     private.ts((p->>'trial_start')::numeric), private.ts((p->>'trial_end')::numeric), coalesce((p->>'collection_paused')::boolean, false),
     p->>'latest_invoice', (p->>'livemode')::boolean, synced)
  on conflict (stripe_subscription_id) do update set stripe_price_id = excluded.stripe_price_id, plan_id = excluded.plan_id, status = excluded.status,
     currency = excluded.currency, billing_interval = excluded.billing_interval, current_period_start = excluded.current_period_start,
     current_period_end = excluded.current_period_end, cancel_at_period_end = excluded.cancel_at_period_end, cancel_at = excluded.cancel_at,
     canceled_at = excluded.canceled_at, ended_at = excluded.ended_at, trial_start = excluded.trial_start, trial_end = excluded.trial_end,
     collection_paused = excluded.collection_paused, latest_invoice_id = excluded.latest_invoice_id, synced_at = excluded.synced_at, updated_at = now()
   where x.synced_at <= excluded.synced_at and x.user_id = excluded.user_id
  returning * into s;
  if not found then  -- stale snapshot: keep the newer state, still make sure the grant reflects it
    select * into s from public.billing_subscriptions where stripe_subscription_id = p->>'id';
    if not found then raise exception 'billing_subscription_owner_conflict'; end if;
    perform private.billing_sync_subscription_grant(s.id);
    return jsonb_build_object('user_id', s.user_id, 'status', s.status, 'stale', true);
  end if;
  perform private.billing_sync_subscription_grant(s.id);
  if prev is distinct from s.status then
    perform private.billing_notify(u, 'subscription_' || s.status, s.stripe_subscription_id || ':' || s.status || ':' || coalesce(extract(epoch from s.current_period_end)::bigint::text, ''),
      jsonb_build_object('subscription', s.stripe_subscription_id, 'previous', prev));
  end if;
  if s.cancel_at_period_end then
    perform private.billing_notify(u, 'subscription_cancel_scheduled', s.stripe_subscription_id || ':' || coalesce(extract(epoch from s.current_period_end)::bigint::text, ''),
      jsonb_build_object('subscription', s.stripe_subscription_id, 'access_until', s.current_period_end));
  end if;
  return jsonb_build_object('user_id', u, 'status', s.status, 'previous', prev, 'has_access', private.billing_has_access(u));
end $$;

/** Apply an invoice snapshot plus the payment state the server derived for it. */
create or replace function public.billing_apply_invoice(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare u uuid; prev text; st text; pay_status text := p->>'payment_status'; pr_status text; sid uuid; inv record;
begin
  perform private.billing_auth(p_secret);
  u := private.billing_user_for(p->>'customer', p->>'user_id');
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || u::text, 0));
  select status into prev from public.billing_invoices where stripe_invoice_id = p->>'id' for update;
  -- paid and void are terminal; a late "open" snapshot never undoes them
  st := case when prev in ('paid', 'void') then prev else p->>'status' end;
  insert into public.billing_invoices as x (user_id, stripe_invoice_id, stripe_customer_id, stripe_subscription_id, number, status, billing_reason, currency,
     subtotal, tax, total, amount_due, amount_paid, amount_remaining, hosted_invoice_url, invoice_pdf, period_start, period_end, due_date, paid_at,
     stripe_created_at, livemode)
  values (u, p->>'id', p->>'customer', p->>'subscription', p->>'number', st, p->>'billing_reason', p->>'currency',
     coalesce((p->>'subtotal')::bigint, 0), coalesce((p->>'tax')::bigint, 0), coalesce((p->>'total')::bigint, 0), coalesce((p->>'amount_due')::bigint, 0),
     coalesce((p->>'amount_paid')::bigint, 0), coalesce((p->>'amount_remaining')::bigint, 0), p->>'hosted_invoice_url', p->>'invoice_pdf',
     private.ts((p->>'period_start')::numeric), private.ts((p->>'period_end')::numeric), private.ts((p->>'due_date')::numeric),
     private.ts((p->>'paid_at')::numeric), private.ts((p->>'created')::numeric), (p->>'livemode')::boolean)
  on conflict (stripe_invoice_id) do update set status = st, number = coalesce(excluded.number, x.number), subtotal = excluded.subtotal, tax = excluded.tax,
     total = excluded.total, amount_due = excluded.amount_due, amount_paid = greatest(x.amount_paid, excluded.amount_paid),
     amount_remaining = case when st = 'paid' then 0 else excluded.amount_remaining end,
     hosted_invoice_url = coalesce(excluded.hosted_invoice_url, x.hosted_invoice_url), invoice_pdf = coalesce(excluded.invoice_pdf, x.invoice_pdf),
     paid_at = coalesce(x.paid_at, excluded.paid_at), updated_at = now()
  returning * into inv;

  -- one payment row per invoice that asks for money (renewals each get their own)
  if coalesce((p->>'amount_due')::bigint, 0) > 0 and pay_status is not null then
    select status into pr_status from public.billing_payments where stripe_invoice_id = p->>'id' for update;
    if pr_status in ('succeeded', 'partially_refunded', 'refunded') then pay_status := pr_status; end if;
    if st = 'paid' and pay_status not in ('partially_refunded', 'refunded') then pay_status := 'succeeded'; end if;
    insert into public.billing_payments as x (user_id, stripe_customer_id, stripe_invoice_id, stripe_payment_intent_id, stripe_charge_id, stripe_subscription_id,
       plan_id, amount, currency, status, payment_type, failure_code, failure_reason, paid_at, livemode)
    values (u, p->>'customer', p->>'id', p->>'payment_intent', p->>'charge', p->>'subscription', p->>'plan_id', (p->>'amount_due')::bigint, p->>'currency',
       pay_status, case when p->>'subscription' is null then 'one_time' else 'subscription' end, p->>'failure_code', p->>'failure_reason',
       case when pay_status = 'succeeded' then coalesce(private.ts((p->>'paid_at')::numeric), now()) end, (p->>'livemode')::boolean)
    on conflict (stripe_invoice_id) do update set status = pay_status,
       stripe_payment_intent_id = coalesce(x.stripe_payment_intent_id, excluded.stripe_payment_intent_id),
       stripe_charge_id = coalesce(x.stripe_charge_id, excluded.stripe_charge_id),
       failure_code = case when pay_status = 'succeeded' then null else coalesce(excluded.failure_code, x.failure_code) end,
       failure_reason = case when pay_status = 'succeeded' then null else coalesce(excluded.failure_reason, x.failure_reason) end,
       paid_at = coalesce(x.paid_at, excluded.paid_at), updated_at = now();
  end if;

  if st = 'paid' then
    perform private.billing_notify(u, 'invoice_paid', p->>'id', jsonb_build_object('total', inv.total, 'currency', inv.currency, 'reason', inv.billing_reason));
  elsif pay_status = 'failed' then
    perform private.billing_notify(u, 'payment_failed', (p->>'id') || ':' || coalesce(p->>'attempt_count', '0'), jsonb_build_object('invoice', p->>'id'));
  elsif pay_status = 'requires_action' then
    perform private.billing_notify(u, 'payment_action_required', (p->>'id') || ':' || coalesce(p->>'attempt_count', '0'), jsonb_build_object('invoice', p->>'id'));
  end if;
  if p->>'subscription' is not null then
    select id into sid from public.billing_subscriptions where stripe_subscription_id = p->>'subscription';
    if sid is not null then perform private.billing_sync_subscription_grant(sid); end if;
  end if;
  return jsonb_build_object('user_id', u, 'status', st, 'payment_status', pay_status, 'has_access', private.billing_has_access(u));
end $$;

/** Checkout finished (or expired). Subscription access comes from the subscription + invoice, not from here. */
create or replace function public.billing_apply_checkout(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare u uuid; pay uuid; until_ts timestamptz;
begin
  perform private.billing_auth(p_secret);
  if p->>'status' = 'expired' then
    update public.billing_checkout_attempts set status = 'expired', updated_at = now() where stripe_checkout_session_id = p->>'id' and status in ('creating', 'open');
    return jsonb_build_object('status', 'expired');
  end if;
  u := private.billing_user_for(p->>'customer', p->>'user_id');
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || u::text, 0));
  insert into public.billing_customers (stripe_customer_id, user_id, livemode) values (p->>'customer', u, (p->>'livemode')::boolean) on conflict do nothing;
  update public.billing_checkout_attempts set status = 'complete', updated_at = now()
   where (stripe_checkout_session_id = p->>'id' or id::text = p->>'attempt_id') and user_id = u;
  if p->>'mode' = 'payment' and p->>'payment_status' = 'paid' then
    insert into public.billing_payments as x (user_id, stripe_customer_id, stripe_checkout_session_id, stripe_payment_intent_id, plan_id, amount, currency,
       status, payment_type, paid_at, livemode)
    values (u, p->>'customer', p->>'id', p->>'payment_intent', p->>'plan_id', (p->>'amount_total')::bigint, p->>'currency', 'succeeded', 'one_time', now(),
       (p->>'livemode')::boolean)
    on conflict (stripe_checkout_session_id) do update set status = case when x.status in ('refunded', 'partially_refunded') then x.status else 'succeeded' end,
       paid_at = coalesce(x.paid_at, now()), updated_at = now()
    returning id into pay;
    until_ts := case when p ? 'access_days' and p->>'access_days' is not null then now() + make_interval(days => (p->>'access_days')::int) end;
    insert into public.billing_entitlements (user_id, product_id, entitlement_type, source_payment_id, status, expires_at)
    values (u, p->>'plan_id', 'one_time', pay, 'active', until_ts) on conflict (source_payment_id) do nothing;
    perform private.billing_refresh_summary(u);
    perform private.billing_notify(u, 'payment_succeeded', p->>'id', jsonb_build_object('amount', p->>'amount_total', 'currency', p->>'currency'));
  end if;
  return jsonb_build_object('user_id', u, 'has_access', private.billing_has_access(u));
end $$;

/** Refund snapshot + the charge totals. A full refund revokes the access that payment bought; a partial one doesn't. */
create or replace function public.billing_apply_refund(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare pay record; full_refund boolean;
begin
  perform private.billing_auth(p_secret);
  select * into pay from public.billing_payments
   where (p->>'payment_intent' is not null and stripe_payment_intent_id = p->>'payment_intent') or (p->>'charge' is not null and stripe_charge_id = p->>'charge')
   limit 1 for update;
  if not found then raise exception 'billing_payment_not_found'; end if;
  insert into public.billing_refunds as x (user_id, payment_id, stripe_refund_id, stripe_charge_id, stripe_payment_intent_id, amount, currency, status, reason, livemode)
  values (pay.user_id, pay.id, p->>'id', p->>'charge', p->>'payment_intent', (p->>'amount')::bigint, p->>'currency', p->>'status', p->>'reason', (p->>'livemode')::boolean)
  on conflict (stripe_refund_id) do update set status = excluded.status, amount = excluded.amount, updated_at = now();
  full_refund := (p->>'charge_amount_refunded')::bigint >= pay.amount and pay.amount > 0;
  update public.billing_payments set amount_refunded = greatest(amount_refunded, (p->>'charge_amount_refunded')::bigint),
    stripe_charge_id = coalesce(stripe_charge_id, p->>'charge'),
    status = case when full_refund then 'refunded' when (p->>'charge_amount_refunded')::bigint > 0 then 'partially_refunded' else status end, updated_at = now()
   where id = pay.id;
  if full_refund and p->>'status' = 'succeeded' then perform private.billing_revoke_for_payment(pay.id, 'refund'); end if;
  perform private.billing_notify(pay.user_id, 'refund', p->>'id', jsonb_build_object('amount', p->>'amount', 'currency', p->>'currency', 'full', full_refund));
  return jsonb_build_object('user_id', pay.user_id, 'full', full_refund, 'has_access', private.billing_has_access(pay.user_id));
end $$;

/** Dispute snapshot. Access is kept while it's open; a lost dispute revokes like a full refund, a won one restores. */
create or replace function public.billing_apply_dispute(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare pay record; sid uuid;
begin
  perform private.billing_auth(p_secret);
  select * into pay from public.billing_payments
   where (p->>'payment_intent' is not null and stripe_payment_intent_id = p->>'payment_intent') or (p->>'charge' is not null and stripe_charge_id = p->>'charge')
   limit 1 for update;
  if not found then raise exception 'billing_payment_not_found'; end if;
  insert into public.billing_disputes as x (user_id, payment_id, stripe_dispute_id, stripe_charge_id, amount, currency, status, reason, livemode)
  values (pay.user_id, pay.id, p->>'id', p->>'charge', (p->>'amount')::bigint, p->>'currency', p->>'status', p->>'reason', (p->>'livemode')::boolean)
  on conflict (stripe_dispute_id) do update set status = excluded.status, updated_at = now();
  update public.billing_payments set disputed = true, updated_at = now() where id = pay.id;
  if p->>'status' = 'lost' then
    perform private.billing_revoke_for_payment(pay.id, 'dispute');
  elsif p->>'status' = 'won' and pay.stripe_subscription_id is not null then
    select id into sid from public.billing_subscriptions where stripe_subscription_id = pay.stripe_subscription_id;
    update public.billing_entitlements set revoked_at = null, revoke_reason = null where source_subscription_id = sid and revoke_reason = 'dispute';
    perform private.billing_sync_subscription_grant(sid);
  end if;
  perform private.billing_notify(pay.user_id, 'dispute_' || (p->>'status'), p->>'id', jsonb_build_object('amount', p->>'amount'));
  return jsonb_build_object('user_id', pay.user_id, 'status', p->>'status');
end $$;

/** What the reconciliation job should re-check: failed / stuck events and every subscription that isn't over. */
create or replace function public.billing_reconcile_targets(p_secret text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare ev jsonb; subs jsonb; u uuid;
begin
  perform private.billing_auth(p_secret);
  -- tidy stored status of grants whose time has passed (access checks already use the time itself)
  for u in update public.billing_entitlements set status = 'expired', updated_at = now()
            where status = 'active' and expires_at is not null and expires_at <= now() returning user_id loop
    perform private.billing_refresh_summary(u);
  end loop;
  select coalesce(jsonb_agg(stripe_event_id), '[]') into ev from (
    select stripe_event_id from public.stripe_events
     where (status = 'failed' or (status = 'processing' and processing_started_at < now() - interval '10 minutes'))
       and received_at > now() - interval '29 days' and attempt_count < 25
     order by received_at limit 200) e;
  select coalesce(jsonb_agg(stripe_subscription_id), '[]') into subs from (
    select stripe_subscription_id from public.billing_subscriptions
     where status not in ('canceled', 'incomplete_expired') or ended_at > now() - interval '2 days'
     order by synced_at limit 500) s;
  return jsonb_build_object('events', ev, 'subscriptions', subs);
end $$;

-- ── learner API (runs as the caller) ────────────────────────────────────────────────────────────

/** The signed-in learner's billing picture for the app. */
create or replace function public.billing_me() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare u uuid := auth.uid(); sub jsonb; e_tier text; e_exp timestamptz;
begin
  if u is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select jsonb_build_object('status', s.status, 'plan_id', s.plan_id, 'current_period_end', s.current_period_end, 'cancel_at_period_end', s.cancel_at_period_end,
         'cancel_at', s.cancel_at, 'currency', s.currency, 'interval', s.billing_interval) into sub
    from public.billing_subscriptions s where s.user_id = u order by (s.status in ('active', 'trialing', 'past_due')) desc, s.created_at desc limit 1;
  select tier::text, expires_at into e_tier, e_exp from public.entitlements where user_id = u;
  return jsonb_build_object(
    'has_access', private.billing_has_access(u),
    'tier', coalesce(e_tier, 'free'),
    'access_until', e_exp,
    'subscription', sub,
    'last_payment_failed', exists (select 1 from public.billing_payments p where p.user_id = u and p.status in ('failed', 'requires_action')
                                    and p.created_at > now() - interval '30 days'
                                    and not exists (select 1 from public.billing_payments q where q.user_id = u and q.status = 'succeeded' and q.created_at > p.created_at)),
    'pending_checkout', exists (select 1 from public.billing_checkout_attempts a where a.user_id = u and a.status = 'complete' and a.updated_at > now() - interval '10 minutes')
                        and not private.billing_has_access(u),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('id', i.stripe_invoice_id, 'number', i.number, 'status', i.status, 'total', i.total, 'tax', i.tax,
                   'currency', i.currency, 'created', i.stripe_created_at, 'paid_at', i.paid_at, 'url', i.hosted_invoice_url, 'pdf', i.invoice_pdf) order by i.stripe_created_at desc)
                 from (select * from public.billing_invoices where user_id = u and status <> 'draft' order by stripe_created_at desc limit 24) i), '[]'::jsonb),
    'trials', coalesce((select jsonb_object_agg(t.feature, t.started_at) from public.feature_trials t where t.user_id = u), '{}'::jsonb)
  );
end $$;

/** Free features need nothing; a paid feature is open to subscribers or during the one free try. */
create or replace function private.feature_known(p_feature text) returns boolean language sql immutable as $$
  select p_feature = any (array['writing', 'listening', 'tools', 'speaking', 'reading', 'mock', 'diagnostic', 'genome', 'pronunciation', 'opinion',
                                'ghost', 'story', 'duels', 'squad', 'streak', 'topics', 'results', 'reviews', 'draw', 'strategy']) $$;
create or replace function private.feature_free(p_feature text) returns boolean language sql immutable as $$
  select p_feature = any (array['writing', 'listening', 'tools']) $$;

/** Start (or check) the learner's one free try of a paid feature. */
create or replace function public.feature_trial_take(p_feature text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare u uuid := auth.uid(); t timestamptz; mins int;
begin
  if u is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not private.feature_known(p_feature) then raise exception 'unknown_feature'; end if;
  if private.feature_free(p_feature) or private.billing_has_access(u) then return jsonb_build_object('allowed', true, 'paid', true); end if;
  select coalesce(max(trial_minutes), 60) into mins from private.billing_config where id;
  insert into public.feature_trials (user_id, feature) values (u, p_feature) on conflict do nothing;
  select started_at into t from public.feature_trials where user_id = u and feature = p_feature;
  return jsonb_build_object('allowed', t > now() - make_interval(mins => coalesce(mins, 60)), 'paid', false, 'started_at', t,
                            'ends_at', t + make_interval(mins => coalesce(mins, 60)));
end $$;

/** Server-side check used by the AI / speech routes before spending money on a paid feature. */
create or replace function public.feature_access(p_feature text) returns boolean
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare u uuid := auth.uid(); mins int;
begin
  if u is null then return false; end if;
  if not private.feature_known(p_feature) then return false; end if;
  if private.feature_free(p_feature) or private.billing_has_access(u) then return true; end if;
  select coalesce(max(trial_minutes), 60) into mins from private.billing_config where id;
  return exists (select 1 from public.feature_trials where user_id = u and feature = p_feature and started_at > now() - make_interval(mins => coalesce(mins, 60)));
end $$;

-- ── grants ──────────────────────────────────────────────────────────────────────────────────────
revoke all on all functions in schema private from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array['billing_customer_get(text,uuid,boolean)', 'billing_customer_put(text,uuid,text,boolean)', 'billing_checkout_begin(text,uuid,text,boolean)',
                           'billing_checkout_opened(text,uuid,text,text,timestamptz)', 'billing_checkout_failed(text,uuid)',
                           'billing_event_claim(text,text,text,text,boolean,text,bigint)', 'billing_event_finish(text,text,text,text)',
                           'billing_apply_subscription(text,jsonb)', 'billing_apply_invoice(text,jsonb)', 'billing_apply_checkout(text,jsonb)',
                           'billing_apply_refund(text,jsonb)', 'billing_apply_dispute(text,jsonb)', 'billing_reconcile_targets(text)'] loop
    -- the server calls these with the publishable key; the secret check inside is the real gate
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated, service_role', f);
  end loop;
  foreach f in array array['billing_me()', 'feature_trial_take(text)', 'feature_access(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- The old client-written preview entitlement must never grant access again: clients have no write path here.
revoke insert, update, delete, truncate on public.entitlements from anon, authenticated;
comment on table public.entitlements is 'Per-user access summary, recomputed from billing_entitlements by private.billing_refresh_summary. Read-only for clients.';
