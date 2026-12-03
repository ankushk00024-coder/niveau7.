-- Parlé 7 · Two paid plans + one free use a day (team decision 4 Dec).
--   Premium  $29 CAD/month: every feature, unlimited (except the two below).
--   Pro      $59 CAD/month: everything in Premium + full mock tests + PDF question packs + early access to new features.
--   Free: writing, listening, score tools and vocabulary always; every other feature once a day (a 60-minute use that starts
--         when they open it, one per local day). Mock tests and PDF packs are Pro only.
-- The plan comes from Stripe's price (or a staff grant), applied by the server — never from the browser.

-- 1. tiers
alter type public.plan_tier add value if not exists 'pro';

/** 2 = Pro, 1 = Premium (any other paid product), by product id: pro_monthly / pro_complimentary → Pro. */
create or replace function private.plan_rank(p_product text) returns int
language sql immutable set search_path = '' as $$
  select case when p_product like 'pro%' then 2 when p_product is null then 0 else 1 end
$$;

/** The learner's paid tier right now: 'pro', 'premium' or 'free'. */
create or replace function private.billing_tier(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now()) and private.plan_rank(e.product_id) = 2) then 'pro'
    when private.billing_has_access(p_user) then 'premium'
    else 'free' end
$$;

-- the summary row now says pro / premium (Pro grants win, then paid before complimentary)
create or replace function private.billing_refresh_summary(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; renew boolean := false; src text; tr public.plan_tier;
begin
  select e.* into g from public.billing_entitlements e
   where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.starts_at <= now()
     and (e.expires_at is null or e.expires_at > now())
   order by private.plan_rank(e.product_id) desc, (e.entitlement_type <> 'manual') desc, e.expires_at desc nulls first limit 1;
  if found then
    src := case when g.entitlement_type = 'manual' then 'manual' else 'stripe' end;
    tr := case when private.plan_rank(g.product_id) = 2 then 'pro'::public.plan_tier else 'premium'::public.plan_tier end;
    if g.source_subscription_id is not null then
      select s.status in ('active', 'trialing') and not s.cancel_at_period_end and not s.collection_paused into renew
        from public.billing_subscriptions s where s.id = g.source_subscription_id;
    end if;
    insert into public.entitlements as x (user_id, tier, source, product_id, expires_at, will_renew, updated_at)
    values (p_user, tr, src, g.product_id, g.expires_at, coalesce(renew, false), now())
    on conflict (user_id) do update set tier = excluded.tier, source = excluded.source, product_id = excluded.product_id,
      expires_at = excluded.expires_at, will_renew = excluded.will_renew, updated_at = now()
    where x.source is null or x.source in ('stripe', 'manual') or x.tier = 'free'
       or (x.expires_at is not null and x.expires_at < now());
  else
    update public.entitlements set tier = 'free', will_renew = false, updated_at = now()
     where user_id = p_user and source in ('stripe', 'manual') and tier <> 'free';
  end if;
end $$;

-- 2. features
create or replace function private.feature_known(p_feature text) returns boolean
language sql immutable set search_path = '' as $$
  select p_feature = any (array['writing', 'listening', 'tools', 'speaking', 'reading', 'mock', 'diagnostic', 'genome', 'pronunciation', 'opinion',
                                'ghost', 'story', 'duels', 'squad', 'streak', 'topics', 'results', 'reviews', 'draw', 'strategy', 'pdfs', 'vocab'])
$$;
create or replace function private.feature_free(p_feature text) returns boolean
language sql immutable set search_path = '' as $$
  select p_feature = any (array['writing', 'listening', 'tools', 'vocab'])
$$;
/** Only in Pro: full mock tests and the PDF question packs. */
create or replace function private.feature_pro(p_feature text) returns boolean
language sql immutable set search_path = '' as $$
  select p_feature = any (array['mock', 'pdfs'])
$$;

/** Start of the learner's local day (their time zone), as a timestamp. */
create or replace function private.local_day_start(p_user uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select (date_trunc('day', now() at time zone private.tz_of(p_user))) at time zone private.tz_of(p_user)
$$;

create or replace function public.feature_access(p_feature text) returns boolean
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare u uuid := auth.uid(); mins int; t timestamptz;
begin
  if u is null then return false; end if;
  if not private.feature_known(p_feature) then return false; end if;
  if private.feature_pro(p_feature) then return private.billing_tier(u) = 'pro'; end if;
  if private.feature_free(p_feature) or private.billing_has_access(u) then return true; end if;
  select coalesce(max(trial_minutes), 60) into mins from private.billing_config where id;
  select started_at into t from public.feature_trials where user_id = u and feature = p_feature;
  return t is not null and t >= private.local_day_start(u) and t > now() - make_interval(mins => coalesce(mins, 60));
end $$;

/**
 * Open a feature. Paid (or free) features: allowed. Otherwise today's free use: the first open of the day starts a
 * 60-minute use; after it ends the feature waits until tomorrow (learner's time zone). Pro-only features never start one.
 */
create or replace function public.feature_trial_take(p_feature text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare u uuid := auth.uid(); t timestamptz; mins int; day0 timestamptz; tier text;
begin
  if u is null then raise exception 'not signed in' using errcode = '28000'; end if;
  if not private.feature_known(p_feature) then raise exception 'unknown_feature'; end if;
  tier := private.billing_tier(u);
  if private.feature_pro(p_feature) then
    return jsonb_build_object('allowed', tier = 'pro', 'paid', tier = 'pro', 'pro_only', true, 'tier', tier);
  end if;
  if private.feature_free(p_feature) or tier <> 'free' then return jsonb_build_object('allowed', true, 'paid', true, 'tier', tier); end if;
  select coalesce(max(trial_minutes), 60) into mins from private.billing_config where id;
  day0 := private.local_day_start(u);
  insert into public.feature_trials (user_id, feature) values (u, p_feature)
  on conflict (user_id, feature) do update set started_at = now() where public.feature_trials.started_at < day0;
  select started_at into t from public.feature_trials where user_id = u and feature = p_feature;
  return jsonb_build_object('allowed', t >= day0 and t > now() - make_interval(mins => coalesce(mins, 60)), 'paid', false, 'tier', tier,
                            'started_at', t, 'ends_at', t + make_interval(mins => coalesce(mins, 60)), 'next_at', day0 + interval '1 day');
end $$;

-- 3. what the app reads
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
    'plan', private.billing_tier(u),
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
    'trials', coalesce((select jsonb_object_agg(t.feature, t.started_at) from public.feature_trials t where t.user_id = u), '{}'::jsonb),
    'day_start', private.local_day_start(u)
  );
end $$;

-- 4. checkout: a learner on Premium who picks Pro (or the reverse) changes the plan of their Stripe subscription instead of
--    buying a second one; the server route does that when this returns `subscription_id`.
create or replace function public.billing_checkout_begin(p_secret text, p_user uuid, p_plan text, p_livemode boolean) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a record; claimed boolean := false; sub record; have int;
begin
  perform private.billing_auth(p_secret);
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || p_user::text, 0));
  select s.stripe_subscription_id, s.plan_id into sub from public.billing_subscriptions s
   where s.user_id = p_user and s.livemode = p_livemode and s.status in ('active', 'trialing', 'past_due')
   order by s.created_at desc limit 1;
  if sub.stripe_subscription_id is not null then
    return jsonb_build_object('already_active', coalesce(sub.plan_id, '') = p_plan, 'subscription_id', sub.stripe_subscription_id, 'current_plan', sub.plan_id);
  end if;
  -- complimentary access: only a higher plan needs paying for
  have := (select case private.billing_tier(p_user) when 'pro' then 2 when 'premium' then 1 else 0 end);
  if private.plan_rank(p_plan) <= have then
    return jsonb_build_object('already_active', true);
  end if;
  update public.billing_checkout_attempts set status = 'expired', updated_at = now()
   where user_id = p_user and status in ('creating', 'open')
     and ((status = 'open' and expires_at is not null and expires_at < now() + interval '2 minutes') or (status = 'creating' and created_at < now() - interval '10 minutes'));
  select * into a from public.billing_checkout_attempts where user_id = p_user and plan_id = p_plan and status in ('creating', 'open') for update;
  if not found then
    insert into public.billing_checkout_attempts (user_id, plan_id, livemode) values (p_user, p_plan, p_livemode) returning * into a;
    claimed := true;
  elsif a.status = 'creating' and a.claimed_at < now() - interval '30 seconds' then
    update public.billing_checkout_attempts set claim_no = claim_no + 1, claimed_at = now(), updated_at = now() where id = a.id returning * into a;
    claimed := true;
  end if;
  return jsonb_build_object('already_active', false, 'attempt_id', a.id, 'status', a.status, 'url', a.url, 'session_id', a.stripe_checkout_session_id,
                            'claimed', claimed, 'claim_no', a.claim_no, 'claimed_at', extract(epoch from a.claimed_at)::bigint);
end $$;

-- 5. staff can grant Pro as well as Premium
drop function if exists public.admin_grant_premium(uuid, integer, timestamptz, text);
create or replace function public.admin_grant_premium(p_user uuid, p_days integer, p_starts_at timestamptz, p_reason text, p_plan text default 'premium')
returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; t public.profiles; st timestamptz := coalesce(p_starts_at, now()); ex timestamptz; gid uuid; prod text;
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('premium.grant', 20);
  if coalesce(p_plan, 'premium') not in ('premium', 'pro') then raise exception 'validation' using errcode = '22023'; end if;
  prod := case when p_plan = 'pro' then 'pro_complimentary' else 'premium_complimentary' end;
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if private.user_email(p_user) is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if p_days is not null and p_days not in (7, 15, 30, 90, 180, 365) then raise exception 'invalid_duration' using errcode = '22023'; end if;
  if p_days is null and r <> 'super_admin' then raise exception 'lifetime_super_admin_only' using errcode = '42501'; end if;
  if st < now() - interval '1 day' or st > now() + interval '365 days' then raise exception 'invalid_start' using errcode = '22023'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  ex := case when p_days is null then null else st + make_interval(days => p_days) end;
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at, granted_by, grant_reason)
  values (p_user, prod, 'manual', 'active', st, ex, auth.uid(), left(trim(p_reason), 500))
  returning id into gid;
  perform private.billing_refresh_summary(p_user);
  perform private.audit('premium.grant', p_user, jsonb_build_object('plan', private.plan_status(p_user)),
    jsonb_build_object('grant_id', gid, 'plan', p_plan, 'days', p_days, 'starts_at', st, 'expires_at', ex), p_reason, gid::text);
  perform private.admin_notify('premium_grant', p_user, case when p_plan = 'pro' then 'Complimentary Pro granted' else 'Complimentary Premium granted' end,
    private.user_email(p_user), jsonb_build_object('days', p_days, 'plan', p_plan, 'by', private.user_email(auth.uid())), 'grant:' || gid);
  return jsonb_build_object('id', gid, 'starts_at', st, 'expires_at', ex, 'plan', p_plan);
end $$;

-- 6. activity modules for the new features
create or replace function private.known_module(m text) returns text
language sql immutable set search_path = '' as $$
  select case when m in ('home','plan','writing','speaking','listening','reading','pronunciation','mock','diagnostic','genome','opinion',
                         'story','duels','squad','ghost','tools','streak','results','topics','profile','notifications','premium','basics','vocab','pdfs')
              then m else 'other' end
$$;

-- 7. grants (same audience as before)
revoke execute on function private.plan_rank(text), private.billing_tier(uuid), private.feature_pro(text), private.local_day_start(uuid) from public, anon, authenticated;
revoke execute on function public.admin_grant_premium(uuid, integer, timestamptz, text, text) from public, anon;
grant execute on function public.admin_grant_premium(uuid, integer, timestamptz, text, text) to authenticated;
revoke execute on function public.billing_checkout_begin(text, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.billing_checkout_begin(text, uuid, text, boolean) to service_role;
