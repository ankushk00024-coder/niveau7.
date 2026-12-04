-- Parlé 7 · admin catch-up for the Dec 3–4 features: Pro shows as Pro (not "Premium (paid)"), a Pro filter on Users,
-- and one product report (plans, daily free uses, vocabulary, full mocks, PDF packs, AI batches) for /admin/product.

-- 1. plan status knows Pro
create or replace function private.plan_status(p_user uuid) returns text
language sql stable security definer set search_path = public, private, pg_temp as $$
  select case
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.entitlement_type <> 'manual'
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now()))
      then case when private.billing_tier(p_user) = 'pro' then 'pro_paid' else 'premium_paid' end
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.entitlement_type = 'manual'
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now()))
      then case when private.billing_tier(p_user) = 'pro' then 'pro_comp' else 'premium_comp' end
    when private.billing_has_access(p_user) then 'premium_other'
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user) then 'expired'
    else 'free' end
$$;

-- 2. Users list: a Pro filter (Premium now means the $29 plan only)
create or replace function public.admin_users(p_q text, p_filter text, p_sort text, p_dir text, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare q text := nullif(trim(coalesce(p_q, '')), ''); lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_offset, 0), 0);
        res jsonb; total int;
begin
  perform private.admin_require('users.view');
  with base as (
    select p.id, p.display_name as name, u.email::text as email, p.role::text as role,
           coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as avatar,
           u.created_at, u.last_sign_in_at,
           private.account_status(p.id) as status, private.plan_status(p.id) as plan,
           coalesce(ls.secs, 0) as secs, coalesce(ls.sessions, 0) as sessions, ls.last_active,
           coalesce(pr.exams, 0) as exams,
           (select max(coalesce(e.expires_at, 'infinity'::timestamptz)) from public.billing_entitlements e where e.user_id = p.id and e.status = 'active' and e.revoked_at is null) as expiry
      from public.profiles p join auth.users u on u.id = p.id
      left join lateral (select sum(s.active_seconds) secs, count(*) sessions, max(s.last_beat_at) last_active from public.learning_sessions s where s.user_id = p.id) ls on true
      left join lateral (select count(*) exams from public.practice_results r where r.user_id = p.id and r.kind in ('exam', 'diagnostic')) pr on true
     where (q is null or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.id::text = q)
  ), f as (
    select * from base b where case coalesce(p_filter, 'all')
      when 'free' then b.plan in ('free', 'expired')
      when 'premium' then b.plan like 'premium%'
      when 'pro' then b.plan like 'pro%'
      when 'active' then b.last_active > now() - interval '7 days'
      when 'inactive' then b.last_active is null or b.last_active < now() - interval '14 days'
      when 'suspended' then b.status <> 'active'
      when 'recent' then b.created_at > now() - interval '7 days'
      when 'expired' then b.plan = 'expired'
      when 'staff' then b.role in ('super_admin', 'admin', 'support', 'content_editor', 'examiner')
      else true end
  )
  select count(*)::int, coalesce(jsonb_agg(to_jsonb(x) - 'secs' || jsonb_build_object('hours', round(x.secs / 3600.0, 2))), '[]'::jsonb) into total, res
    from (select * from f order by
            case when p_sort = 'hours' and p_dir = 'asc' then f.secs end asc nulls first,
            case when p_sort = 'hours' and p_dir <> 'asc' then f.secs end desc nulls last,
            case when p_sort = 'last_active' and p_dir = 'asc' then f.last_active end asc nulls first,
            case when p_sort = 'last_active' and p_dir <> 'asc' then f.last_active end desc nulls last,
            case when p_sort = 'expiry' and p_dir = 'asc' then f.expiry end asc nulls last,
            case when p_sort = 'expiry' and p_dir <> 'asc' then f.expiry end desc nulls last,
            case when p_sort = 'exams' and p_dir = 'asc' then f.exams end asc,
            case when p_sort = 'exams' and p_dir <> 'asc' then f.exams end desc,
            case when coalesce(p_sort, 'created') = 'created' and p_dir = 'asc' then f.created_at end asc,
            f.created_at desc
          limit lim offset off) x;
  select count(*) into total from (
    select 1 from public.profiles p join auth.users u on u.id = p.id
     where (q is null or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.id::text = q)
       and case coalesce(p_filter, 'all')
         when 'free' then private.plan_status(p.id) in ('free', 'expired')
         when 'premium' then private.plan_status(p.id) like 'premium%'
         when 'pro' then private.plan_status(p.id) like 'pro%'
         when 'active' then exists (select 1 from public.learning_sessions s where s.user_id = p.id and s.last_beat_at > now() - interval '7 days')
         when 'inactive' then not exists (select 1 from public.learning_sessions s where s.user_id = p.id and s.last_beat_at > now() - interval '14 days')
         when 'suspended' then private.account_blocked(p.id)
         when 'recent' then u.created_at > now() - interval '7 days'
         when 'expired' then private.plan_status(p.id) = 'expired'
         when 'staff' then p.role in ('super_admin', 'admin', 'support', 'content_editor', 'examiner')
         else true end) c;
  return jsonb_build_object('total', total, 'rows', res);
end $$;


-- 3. product report
create or replace function public.admin_product(p_tz text default 'America/Toronto') returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare tz text := coalesce(nullif(p_tz, ''), 'America/Toronto'); today date; day_start timestamptz; res jsonb;
begin
  perform private.admin_require('analytics.view');
  begin today := (now() at time zone tz)::date; exception when others then tz := 'America/Toronto'; today := (now() at time zone tz)::date; end;
  day_start := (today::timestamp at time zone tz);
  with st as (select p.id, private.plan_status(p.id) s from public.profiles p where p.role = 'learner')
  select jsonb_build_object(
    'plans', (select jsonb_build_object(
        'free', count(*) filter (where s in ('free', 'expired')),
        'premium_paid', count(*) filter (where s = 'premium_paid'), 'premium_comp', count(*) filter (where s in ('premium_comp', 'premium_other')),
        'pro_paid', count(*) filter (where s = 'pro_paid'), 'pro_comp', count(*) filter (where s = 'pro_comp')) from st),
    -- active subscriptions per plan with their last successful payment (live and test kept apart)
    'subs', (select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from (
        select case when coalesce(s.plan_id, '') like 'pro%' then 'pro' else 'premium' end || case when s.livemode then '' else '_test' end k,
               jsonb_build_object('count', count(*), 'mrr', coalesce(sum(lp.amount), 0)) v
          from public.billing_subscriptions s
          left join lateral (select x.amount from public.billing_payments x where x.stripe_subscription_id = s.stripe_subscription_id and x.status = 'succeeded'
                              order by x.created_at desc limit 1) lp on true
         where s.status in ('active', 'trialing', 'past_due')
         group by 1) m),
    'free_use', jsonb_build_object(
        'today', (select coalesce(jsonb_object_agg(feature, n), '{}'::jsonb) from (select feature, count(*) n from public.feature_trials where started_at >= day_start group by 1) x),
        'week_learners', (select count(distinct user_id) from public.feature_trials where started_at >= day_start - interval '6 days')),
    'vocab', jsonb_build_object(
        'learners', (select count(distinct user_id) from public.vocab_cards),
        'words', (select count(*) from public.vocab_cards),
        'strong', (select count(*) from public.vocab_cards where coalesce((card->>'scheduled_days')::numeric, 0) >= 7),
        'due_now', (select count(*) from public.vocab_cards where due <= now()),
        'sessions_7d', (select count(*) from public.practice_results where module = 'vocab' and created_at >= day_start - interval '6 days'),
        'decks', (select coalesce(jsonb_agg(jsonb_build_object('deck', d, 'learners', l, 'words', w) order by w desc), '[]'::jsonb) from (
            select split_part(word_id, '.', 1) d, count(distinct user_id) l, count(*) w from public.vocab_cards group by 1) dk)),
    'mocks', jsonb_build_object(
        'finished_30d', (select count(*) from public.practice_results where module = 'mock' and kind = 'exam' and created_at >= day_start - interval '29 days'),
        'learners_30d', (select count(distinct user_id) from public.practice_results where module = 'mock' and kind = 'exam' and created_at >= day_start - interval '29 days'),
        'avg_score_30d', (select round(avg(score)::numeric, 1) from public.practice_results where module = 'mock' and kind = 'exam' and score is not null and created_at >= day_start - interval '29 days'),
        'ai_batches_today', (select coalesce(sum(n), 0) from public.ai_usage where kind = 'mock' and day = current_date),
        'ai_batches_30d', (select coalesce(sum(n), 0) from public.ai_usage where kind = 'mock' and day > current_date - 30)),
    'pdfs', jsonb_build_object(
        'published', (select count(*) from public.pdf_packs where published),
        'drafts', (select count(*) from public.pdf_packs where not published),
        'opens', (select coalesce(sum(downloads), 0) from public.pdf_packs),
        'top', (select coalesce(jsonb_agg(jsonb_build_object('title', title_en, 'opens', downloads, 'published', published) order by downloads desc), '[]'::jsonb)
                  from (select title_en, downloads, published from public.pdf_packs order by downloads desc limit 8) t)),
    'ai_today', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, sum(n) n from public.ai_usage where day = current_date group by 1) a)
  ) into res;
  return res;
end $$;
revoke execute on function public.admin_product(text) from public, anon;
grant execute on function public.admin_product(text) to authenticated;
