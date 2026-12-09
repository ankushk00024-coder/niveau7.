-- Parlé 7 · Creators & referral codes (9 Dec 2026).
-- Staff add a creator, give them a promo code (a real Stripe promotion code) and a tracking link /r/<slug>.
-- We count link clicks (one per visitor per day, bots skipped), who signed up through the link or the code, what they bought
-- and how much discount Stripe gave. No commission maths (team decision): tracking only.
-- Writes: staff through SECURITY DEFINER admin_* functions (permission checked + audit log); clicks and checkout records
-- through service-role functions called by our own server routes; a learner can only attach a referral to themselves.

create table if not exists public.creators (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  bio text check (char_length(bio) <= 600),
  handle text check (char_length(handle) <= 120),
  email text check (char_length(email) <= 200),
  notes text check (char_length(notes) <= 1000),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.referral_codes (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators (id) on delete cascade,
  code text not null check (code ~ '^[A-Z0-9]{3,20}$'),
  discount_type text not null check (discount_type in ('percent', 'amount')),
  percent_off numeric(5, 2) check (percent_off is null or (percent_off > 0 and percent_off <= 100)),
  amount_off_cents integer check (amount_off_cents is null or (amount_off_cents >= 100 and amount_off_cents <= 100000)),
  currency text not null default 'cad',
  applies_to text not null default 'both' check (applies_to in ('premium', 'pro', 'both')),
  duration text not null default 'once' check (duration in ('once', 'repeating', 'forever')),
  duration_months integer check (duration_months is null or duration_months between 1 and 24),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  max_redemptions integer check (max_redemptions is null or max_redemptions between 1 and 100000),
  first_time_only boolean not null default true,
  status text not null default 'pending' check (status in ('pending', 'active', 'paused', 'ended', 'error')),
  stripe_coupon_id text,
  stripe_promotion_code_id text unique,
  livemode boolean,
  last_error text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((discount_type = 'percent' and percent_off is not null and amount_off_cents is null)
      or (discount_type = 'amount' and amount_off_cents is not null and percent_off is null)),
  check ((duration = 'repeating') = (duration_months is not null)),
  check (expires_at is null or expires_at > starts_at)
);
-- a code word is unique among codes that can still be used (an ended code's word can be reused later)
create unique index if not exists referral_codes_code_live on public.referral_codes (code) where status in ('pending', 'active', 'paused');
create index if not exists referral_codes_creator_idx on public.referral_codes (creator_id);

create table if not exists public.referral_clicks (
  id bigint generated always as identity primary key,
  creator_id uuid not null references public.creators (id) on delete cascade,
  visitor text not null check (char_length(visitor) between 8 and 64),
  day date not null default current_date,
  source text check (char_length(source) <= 40),
  referrer_host text check (char_length(referrer_host) <= 120),
  created_at timestamptz not null default now(),
  unique (creator_id, visitor, day)
);
create index if not exists referral_clicks_creator_day on public.referral_clicks (creator_id, day);

create table if not exists public.referral_attributions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  creator_id uuid not null references public.creators (id) on delete cascade,
  code_id uuid references public.referral_codes (id) on delete set null,
  via text not null check (via in ('link', 'code')),
  source text check (char_length(source) <= 40),
  new_account boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists referral_attr_creator on public.referral_attributions (creator_id, created_at);

create table if not exists public.referral_redemptions (
  id bigint generated always as identity primary key,
  code_id uuid not null references public.referral_codes (id) on delete cascade,
  creator_id uuid not null references public.creators (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  stripe_checkout_session_id text not null unique,
  stripe_subscription_id text,
  plan_id text,
  amount_total bigint not null default 0,
  amount_discount bigint not null default 0,
  currency text not null default 'cad',
  livemode boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists referral_redemptions_creator on public.referral_redemptions (creator_id, created_at);

-- nobody reads these tables directly: staff use the admin functions, learners only see their own code's public offer
alter table public.creators enable row level security;
alter table public.referral_codes enable row level security;
alter table public.referral_clicks enable row level security;
alter table public.referral_attributions enable row level security;
alter table public.referral_redemptions enable row level security;
revoke all on public.creators, public.referral_codes, public.referral_clicks, public.referral_attributions, public.referral_redemptions from anon, authenticated;

-- ── helpers ─────────────────────────────────────────────────────────────────────────────────────

/** The code a creator's link applies now: their newest usable code (active, started, not expired, not used up). */
create or replace function private.referral_live_code(p_creator uuid) returns public.referral_codes
language sql stable security definer set search_path = public, pg_temp as $$
  select c.* from public.referral_codes c
   where c.creator_id = p_creator and c.status = 'active' and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now())
     and (c.max_redemptions is null or (select count(*) from public.referral_redemptions r where r.code_id = c.id) < c.max_redemptions)
   order by c.created_at desc limit 1
$$;

/** What a learner may see about a code: the creator's name and the offer, nothing else. */
create or replace function private.referral_offer(c public.referral_codes) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select case when c.id is null then null else jsonb_build_object(
    'creator', (select name from public.creators where id = c.creator_id),
    'code', c.code, 'discount_type', c.discount_type, 'percent_off', c.percent_off, 'amount_off_cents', c.amount_off_cents,
    'currency', c.currency, 'applies_to', c.applies_to, 'duration', c.duration, 'duration_months', c.duration_months,
    'expires_at', c.expires_at, 'first_time_only', c.first_time_only) end
$$;

-- ── public / learner side ───────────────────────────────────────────────────────────────────────

/** A click on /r/<slug> (called by our server route with the service key). Returns the slug and offer, or null. */
create or replace function public.referral_click(p_slug text, p_visitor text, p_source text default null, p_referrer text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare cr public.creators; c public.referral_codes;
begin
  select * into cr from creators where slug = lower(btrim(p_slug)) and status = 'active';
  if cr.id is null then return null; end if;
  if p_visitor ~ '^[A-Za-z0-9_-]{8,64}$' then
    insert into referral_clicks (creator_id, visitor, source, referrer_host)
    values (cr.id, p_visitor, nullif(left(regexp_replace(coalesce(p_source, ''), '[^a-zA-Z0-9_-]', '', 'g'), 40), ''), nullif(left(coalesce(p_referrer, ''), 120), ''))
    on conflict (creator_id, visitor, day) do nothing;
  end if;
  c := private.referral_live_code(cr.id);
  return jsonb_build_object('slug', cr.slug, 'offer', private.referral_offer(c));
end $$;

/** The public offer behind a link (for the banner on the site). */
create or replace function public.referral_info(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare cr public.creators;
begin
  select * into cr from creators where slug = lower(btrim(p_slug)) and status = 'active';
  if cr.id is null then return null; end if;
  return jsonb_build_object('slug', cr.slug, 'offer', private.referral_offer(private.referral_live_code(cr.id)));
end $$;

/**
 * Signed-in learner arrived through a creator's link: remember it (first creator wins; never changed later).
 * new_account = the account was created in the last 2 days (otherwise they were already a learner).
 */
create or replace function public.referral_attach(p_slug text, p_source text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); cr public.creators; c public.referral_codes; created timestamptz;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into cr from creators where slug = lower(btrim(p_slug)) and status in ('active', 'paused');
  if cr.id is null then return null; end if;
  select u.created_at into created from auth.users u where u.id = uid;
  c := private.referral_live_code(cr.id);
  insert into referral_attributions (user_id, creator_id, code_id, via, source, new_account)
  values (uid, cr.id, c.id, 'link', nullif(left(regexp_replace(coalesce(p_source, ''), '[^a-zA-Z0-9_-]', '', 'g'), 40), ''), coalesce(created > now() - interval '2 days', true))
  on conflict (user_id) do nothing;
  return jsonb_build_object('slug', cr.slug, 'offer', private.referral_offer(c));
end $$;

/** The learner's own offer (their creator's live code), for the plans page and checkout. */
create or replace function public.referral_my_offer() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select private.referral_offer(private.referral_live_code(a.creator_id))
    from public.referral_attributions a where a.user_id = auth.uid()
$$;

-- ── server side (service role) ──────────────────────────────────────────────────────────────────

/** The Stripe promotion code to apply at checkout for this learner and plan, if their creator's code fits. */
create or replace function public.referral_checkout_promo(p_user uuid, p_plan text, p_livemode boolean) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select c.stripe_promotion_code_id
    from public.referral_attributions a
    cross join lateral private.referral_live_code(a.creator_id) c
   where a.user_id = p_user and c.id is not null and c.stripe_promotion_code_id is not null and c.livemode = p_livemode
     and (c.applies_to = 'both' or p_plan like c.applies_to || '%')
     and not (c.first_time_only and exists (select 1 from public.billing_payments p where p.user_id = p_user and p.status in ('succeeded', 'partially_refunded', 'refunded')))
$$;

/** A completed checkout that used one of our promotion codes (webhook). Also credits a creator when the code was typed. */
create or replace function public.referral_checkout_record(p_user uuid, p_promotion_code text, p_session text, p_subscription text, p_plan text,
  p_amount_total bigint, p_amount_discount bigint, p_currency text, p_livemode boolean) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.referral_codes;
begin
  select * into c from referral_codes where stripe_promotion_code_id = p_promotion_code;
  if c.id is null then return false; end if;
  insert into referral_redemptions (code_id, creator_id, user_id, stripe_checkout_session_id, stripe_subscription_id, plan_id, amount_total, amount_discount, currency, livemode)
  values (c.id, c.creator_id, p_user, p_session, p_subscription, left(p_plan, 40), greatest(coalesce(p_amount_total, 0), 0), greatest(coalesce(p_amount_discount, 0), 0), coalesce(lower(p_currency), 'cad'), p_livemode)
  on conflict (stripe_checkout_session_id) do nothing;
  if p_user is not null then
    insert into referral_attributions (user_id, creator_id, code_id, via, new_account)
    values (p_user, c.creator_id, c.id, 'code', coalesce((select created_at > now() - interval '2 days' from auth.users where id = p_user), false))
    on conflict (user_id) do nothing;
  end if;
  return true;
end $$;

/** Store the Stripe objects of a new code and switch it on (server route after Stripe answered). */
create or replace function public.referral_code_stripe_set(p_code uuid, p_coupon text, p_promotion_code text, p_livemode boolean, p_error text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update referral_codes set
    stripe_coupon_id = coalesce(p_coupon, stripe_coupon_id), stripe_promotion_code_id = coalesce(p_promotion_code, stripe_promotion_code_id),
    livemode = coalesce(p_livemode, livemode), status = case when p_error is null then 'active' else 'error' end,
    last_error = left(p_error, 300), updated_at = now()
   where id = p_code;
end $$;

revoke execute on function public.referral_click(text, text, text, text), public.referral_checkout_promo(uuid, text, boolean),
  public.referral_checkout_record(uuid, text, text, text, text, bigint, bigint, text, boolean),
  public.referral_code_stripe_set(uuid, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.referral_click(text, text, text, text), public.referral_checkout_promo(uuid, text, boolean),
  public.referral_checkout_record(uuid, text, text, text, text, bigint, bigint, text, boolean),
  public.referral_code_stripe_set(uuid, text, text, boolean, text) to service_role;
revoke execute on function public.referral_info(text), public.referral_attach(text, text), public.referral_my_offer() from public;
grant execute on function public.referral_info(text) to anon, authenticated;
grant execute on function public.referral_attach(text, text), public.referral_my_offer() to authenticated;
revoke execute on function private.referral_live_code(uuid), private.referral_offer(public.referral_codes) from public, anon, authenticated;

-- ── staff (admin panel) ─────────────────────────────────────────────────────────────────────────

/** Per-creator numbers. Paid = learners credited to the creator with a successful payment after they arrived. */
create or replace function private.creator_stats(p_creator uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with att as (select * from public.referral_attributions where creator_id = p_creator),
  pay as (
    select a.user_id, sum(p.amount - p.amount_refunded) as net, min(p.created_at) as first_paid
      from att a join public.billing_payments p on p.user_id = a.user_id
     where p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'
     group by a.user_id)
  select jsonb_build_object(
    'clicks', (select count(*) from public.referral_clicks where creator_id = p_creator),
    'visitors', (select count(distinct visitor) from public.referral_clicks where creator_id = p_creator),
    'signups', (select count(*) from att where new_account),
    'joined', (select count(*) from att),
    'paid', (select count(*) from pay),
    'revenue', coalesce((select sum(net) from pay), 0),
    'discount_given', coalesce((select sum(amount_discount) from public.referral_redemptions where creator_id = p_creator), 0),
    'code_uses', (select count(*) from public.referral_redemptions where creator_id = p_creator),
    'last_activity', greatest((select max(created_at) from public.referral_clicks where creator_id = p_creator), (select max(created_at) from att), (select max(first_paid) from pay)))
$$;

create or replace function private.code_row(c public.referral_codes) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(c) - 'stripe_coupon_id' || jsonb_build_object(
    'uses', (select count(*) from public.referral_redemptions r where r.code_id = c.id),
    'discount_given', coalesce((select sum(amount_discount) from public.referral_redemptions r where r.code_id = c.id), 0),
    'state', case when c.status <> 'active' then c.status
                  when c.starts_at > now() then 'scheduled'
                  when c.expires_at is not null and c.expires_at <= now() then 'expired'
                  when c.max_redemptions is not null and (select count(*) from public.referral_redemptions r where r.code_id = c.id) >= c.max_redemptions then 'used_up'
                  else 'active' end)
$$;

create or replace function public.admin_creators_list() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('analytics.view');
  return jsonb_build_object(
    'creators', coalesce((select jsonb_agg(jsonb_build_object(
        'id', cr.id, 'name', cr.name, 'slug', cr.slug, 'handle', cr.handle, 'status', cr.status, 'created_at', cr.created_at,
        'code', (select private.code_row(c) from public.referral_codes c where c.creator_id = cr.id and c.status <> 'error' order by (c.status = 'active') desc, c.created_at desc limit 1),
        'stats', private.creator_stats(cr.id)) order by cr.status = 'archived', cr.created_at desc) from public.creators cr), '[]'::jsonb),
    'totals', jsonb_build_object(
      'creators', (select count(*) from public.creators where status <> 'archived'),
      'clicks', (select count(*) from public.referral_clicks),
      'signups', (select count(*) from public.referral_attributions where new_account),
      'paid', (select count(distinct a.user_id) from public.referral_attributions a join public.billing_payments p on p.user_id = a.user_id
                where p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'),
      'revenue', coalesce((select sum(p.amount - p.amount_refunded) from public.referral_attributions a join public.billing_payments p on p.user_id = a.user_id
                where p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'), 0),
      'discount_given', coalesce((select sum(amount_discount) from public.referral_redemptions), 0)));
end $$;

create or replace function public.admin_creator_detail(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare cr public.creators;
begin
  perform private.admin_require('analytics.view');
  select * into cr from creators where id = p_id;
  if cr.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'creator', to_jsonb(cr),
    'stats', private.creator_stats(cr.id),
    'codes', coalesce((select jsonb_agg(private.code_row(c) order by c.created_at desc) from referral_codes c where c.creator_id = cr.id), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'clicks', (select count(*) from referral_clicks k where k.creator_id = cr.id and k.day = d::date),
        'signups', (select count(*) from referral_attributions a where a.creator_id = cr.id and a.new_account and a.created_at::date = d::date),
        'paid', (select count(*) from referral_redemptions r where r.creator_id = cr.id and r.created_at::date = d::date)) order by d)
      from generate_series(current_date - 29, current_date, interval '1 day') d),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s, 'clicks', n) order by n desc)
      from (select coalesce(source, 'direct') s, count(*) n from referral_clicks where creator_id = cr.id group by 1) x), '[]'::jsonb),
    'learners', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'name', pr.display_name, 'email', private.user_email(a.user_id), 'joined_at', a.created_at,
        'account_created', u.created_at, 'via', a.via, 'source', a.source, 'new_account', a.new_account,
        'code', (select code from referral_codes where id = a.code_id),
        'plan_status', private.plan_status(a.user_id),
        'plan_id', (select s.plan_id from billing_subscriptions s where s.user_id = a.user_id order by s.created_at desc limit 1),
        'subscription_status', (select s.status from billing_subscriptions s where s.user_id = a.user_id order by s.created_at desc limit 1),
        'paid_total', coalesce((select sum(p.amount - p.amount_refunded) from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'), 0),
        'discount', coalesce((select sum(r.amount_discount) from referral_redemptions r where r.user_id = a.user_id and r.creator_id = cr.id), 0),
        'first_paid_at', (select min(p.created_at) from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'))
        order by a.created_at desc)
      from referral_attributions a left join profiles pr on pr.id = a.user_id left join auth.users u on u.id = a.user_id
      where a.creator_id = cr.id), '[]'::jsonb));
end $$;

/** Create or edit a creator (name, about, handle, e-mail, link name). The link name is fixed once people may have it. */
create or replace function public.admin_creator_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; cid uuid := nullif(p->>'id', '')::uuid; before jsonb; s text := lower(btrim(coalesce(p->>'slug', '')));
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('creators.save', 60);
  if char_length(btrim(coalesce(p->>'name', ''))) < 2 then raise exception 'name_required' using errcode = '22023'; end if;
  if cid is null then
    if s !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' then raise exception 'bad_slug' using errcode = '22023'; end if;
    if exists (select 1 from creators where slug = s) then raise exception 'slug_taken' using errcode = '23505'; end if;
    insert into creators (name, slug, bio, handle, email, notes, created_by)
    values (btrim(p->>'name'), s, nullif(btrim(p->>'bio'), ''), nullif(btrim(p->>'handle'), ''), nullif(lower(btrim(p->>'email')), ''), nullif(btrim(p->>'notes'), ''), auth.uid())
    returning id into cid;
    perform private.audit('creator.create', null, null, jsonb_build_object('creator', cid, 'name', p->>'name', 'slug', s), 'New creator', cid::text);
  else
    select to_jsonb(c) into before from creators c where id = cid;
    if before is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    update creators set name = btrim(p->>'name'), bio = nullif(btrim(p->>'bio'), ''), handle = nullif(btrim(p->>'handle'), ''),
      email = nullif(lower(btrim(p->>'email')), ''), notes = nullif(btrim(p->>'notes'), ''),
      status = case when p->>'status' in ('active', 'paused', 'archived') then p->>'status' else status end, updated_at = now()
     where id = cid;
    perform private.audit('creator.update', null, before, (select to_jsonb(c) from creators c where id = cid), 'Creator edited', cid::text);
  end if;
  return cid;
end $$;

/** A new promo code for a creator, stored as "pending" until the server has created it in Stripe. */
create or replace function public.admin_referral_code_create(p jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; c public.referral_codes; code text := upper(btrim(coalesce(p->>'code', ''))); dtype text := p->>'discount_type';
  pct numeric := nullif(p->>'percent_off', '')::numeric; amt integer := nullif(p->>'amount_off_cents', '')::integer;
  dur text := coalesce(p->>'duration', 'once'); months integer := nullif(p->>'duration_months', '')::integer;
  st timestamptz := coalesce(nullif(p->>'starts_at', '')::timestamptz, now()); ex timestamptz := nullif(p->>'expires_at', '')::timestamptz;
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('creators.code', 60);
  if not exists (select 1 from creators where id = (p->>'creator_id')::uuid and status <> 'archived') then raise exception 'not_found' using errcode = 'P0002'; end if;
  if code !~ '^[A-Z0-9]{3,20}$' then raise exception 'bad_code' using errcode = '22023'; end if;
  if exists (select 1 from referral_codes where referral_codes.code = upper(btrim(p->>'code')) and status in ('pending', 'active', 'paused')) then raise exception 'code_taken' using errcode = '23505'; end if;
  if dtype = 'percent' and (pct is null or pct <= 0 or pct > 100) then raise exception 'bad_discount' using errcode = '22023'; end if;
  if dtype = 'amount' and (amt is null or amt < 100 or amt > 100000) then raise exception 'bad_discount' using errcode = '22023'; end if;
  if dtype not in ('percent', 'amount') then raise exception 'bad_discount' using errcode = '22023'; end if;
  if dur not in ('once', 'repeating', 'forever') or (dur = 'repeating' and (months is null or months < 1 or months > 24)) then raise exception 'bad_duration' using errcode = '22023'; end if;
  if ex is not null and ex <= greatest(st, now()) then raise exception 'bad_dates' using errcode = '22023'; end if;
  insert into referral_codes (creator_id, code, discount_type, percent_off, amount_off_cents, applies_to, duration, duration_months, starts_at, expires_at,
    max_redemptions, first_time_only, created_by)
  values ((p->>'creator_id')::uuid, code, dtype, case when dtype = 'percent' then round(pct, 2) end, case when dtype = 'amount' then amt end,
    case when p->>'applies_to' in ('premium', 'pro', 'both') then p->>'applies_to' else 'both' end, dur, case when dur = 'repeating' then months end,
    st, ex, nullif(p->>'max_redemptions', '')::integer, coalesce((p->>'first_time_only')::boolean, true), auth.uid())
  returning * into c;
  perform private.audit('creator.code_create', null, null, to_jsonb(c), 'New promo code ' || code, c.id::text);
  return to_jsonb(c);
end $$;

/** Pause, resume or end a code (the server then mirrors it in Stripe). Returns the Stripe promotion code id. */
create or replace function public.admin_referral_code_status(p_id uuid, p_status text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; c public.referral_codes;
begin
  r := private.admin_require('premium.grant');
  if p_status not in ('active', 'paused', 'ended') then raise exception 'validation' using errcode = '22023'; end if;
  select * into c from referral_codes where id = p_id for update;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status in ('ended', 'error', 'pending') then raise exception 'locked' using errcode = '22023'; end if;
  update referral_codes set status = p_status, updated_at = now() where id = p_id;
  perform private.audit('creator.code_' || p_status, null, jsonb_build_object('status', c.status), jsonb_build_object('status', p_status), 'Promo code ' || c.code, c.id::text);
  return jsonb_build_object('promotion_code', c.stripe_promotion_code_id, 'livemode', c.livemode, 'previous', c.status);
end $$;

/** Undo a status change when Stripe refused it (server only). */
create or replace function public.referral_code_status_revert(p_id uuid, p_status text) returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.referral_codes set status = p_status, updated_at = now() where id = p_id
$$;
revoke execute on function public.referral_code_status_revert(uuid, text) from public, anon, authenticated;
grant execute on function public.referral_code_status_revert(uuid, text) to service_role;

revoke execute on function public.admin_creators_list(), public.admin_creator_detail(uuid), public.admin_creator_save(jsonb),
  public.admin_referral_code_create(jsonb), public.admin_referral_code_status(uuid, text) from public, anon;
grant execute on function public.admin_creators_list(), public.admin_creator_detail(uuid), public.admin_creator_save(jsonb),
  public.admin_referral_code_create(jsonb), public.admin_referral_code_status(uuid, text) to authenticated;
revoke execute on function private.creator_stats(uuid), private.code_row(public.referral_codes) from public, anon, authenticated;
