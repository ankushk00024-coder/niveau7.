-- 2026-12-19 (b) Real leaderboard for everyone, notification status in admin, at most 2 notifications a day.
--  1. leaderboard_global(period): every learner who practised in the period (≥ 5 minutes), ranked by minutes then sessions; shows only a
--     first name + last initial (never an e-mail), streak and sessions; a learner can hide themselves (leaderboard_prefs).
--  2. admin_users gains `push` (registered notification devices) and the filters push_on / push_off.
--  3. streak reminders: no "streak at risk" nudge on a day the practice reminder already went out (with the morning notification from the
--     engagement engine that makes at most 2 a day).

-- 1.
create table if not exists public.leaderboard_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  hidden boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.leaderboard_prefs enable row level security;
drop policy if exists "leaderboard_prefs: own read" on public.leaderboard_prefs;
create policy "leaderboard_prefs: own read" on public.leaderboard_prefs for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.leaderboard_prefs from anon, authenticated;

create or replace function private.lb_name(p_name text) returns text language sql immutable set search_path = '' as $$
  select case
    when p_name is null or btrim(p_name) = '' or p_name like '%@%' or p_name ~ '[0-9]{3,}' then null
    when position(' ' in btrim(p_name)) = 0 then initcap(left(btrim(p_name), 18))
    else initcap(left(split_part(btrim(p_name), ' ', 1), 18)) || ' ' || upper(left(split_part(btrim(p_name), ' ', array_length(regexp_split_to_array(btrim(p_name), '\s+'), 1)), 1)) || '.'
  end
$$;

create or replace function public.leaderboard_global(p_period text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); since timestamptz; res jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if coalesce(p_period, 'week') not in ('week', 'all') then raise exception 'validation' using errcode = '22023'; end if;
  since := case when coalesce(p_period, 'week') = 'week' then now() - interval '7 days' else '-infinity'::timestamptz end;
  with agg as (
    select l.user_id,
           round(sum(l.active_seconds) / 60.0)::int as minutes,
           count(*) filter (where l.active_seconds >= 60 and l.module not in ('home', 'plan', 'profile', 'notifications', 'premium', 'other', 'squad', 'streak', 'tools', 'results'))::int as sessions,
           max(l.last_beat_at) as last_active
      from public.learning_sessions l where l.last_beat_at >= since group by l.user_id
  ), people as (
    select a.*, pr.display_name,
           (select case when s.last_day >= ((now() at time zone private.tz_of(a.user_id))::date - 1) then s.current else 0 end from public.streaks s where s.user_id = a.user_id) as streak
      from agg a join public.profiles pr on pr.id = a.user_id
     where pr.role::text = 'learner' and a.minutes >= 5 and not private.account_blocked(a.user_id)
       and not coalesce((select lp.hidden from public.leaderboard_prefs lp where lp.user_id = a.user_id), false)
  ), ranked as (
    select row_number() over (order by minutes desc, sessions desc, last_active desc) as rank, * from people
  )
  select jsonb_build_object(
    'period', coalesce(p_period, 'week'),
    'total', (select count(*) from ranked),
    'hidden', coalesce((select lp.hidden from public.leaderboard_prefs lp where lp.user_id = uid), false),
    'me', (select jsonb_build_object('rank', r.rank, 'minutes', r.minutes, 'sessions', r.sessions, 'streak', coalesce(r.streak, 0)) from ranked r where r.user_id = uid),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'name', coalesce(private.lb_name(r.display_name), 'Learner'), 'minutes', r.minutes,
                     'sessions', r.sessions, 'streak', coalesce(r.streak, 0), 'me', r.user_id = uid) order by r.rank)
                     from (select * from ranked order by rank limit 300) r), '[]'::jsonb))
  into res;
  return res;
end $$;

create or replace function public.leaderboard_set_hidden(p_hidden boolean) returns void
language sql security definer set search_path = '' as $$
  insert into public.leaderboard_prefs (user_id, hidden, updated_at) select auth.uid(), coalesce(p_hidden, false), now() where auth.uid() is not null
  on conflict (user_id) do update set hidden = excluded.hidden, updated_at = now();
$$;

-- 2.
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
           (select max(coalesce(e.expires_at, 'infinity'::timestamptz)) from public.billing_entitlements e where e.user_id = p.id and e.status = 'active' and e.revoked_at is null) as expiry,
           dv.app,
           (select count(*) from public.push_subscriptions ps where ps.user_id = p.id)::int as push
      from public.profiles p join auth.users u on u.id = p.id
      left join lateral (select sum(s.active_seconds) secs, count(*) sessions, max(s.last_beat_at) last_active from public.learning_sessions s where s.user_id = p.id) ls on true
      left join lateral (select count(*) exams from public.practice_results r where r.user_id = p.id and r.kind in ('exam', 'diagnostic')) pr on true
      left join lateral (select case when count(*) = 0 then null else jsonb_build_object(
                                  'installed', bool_or(d.installed), 'devices', count(*),
                                  'os', (array_agg(d.os order by d.last_seen desc))[1], 'model', (array_agg(d.model order by d.last_seen desc))[1], 'browser', (array_agg(d.browser order by d.last_seen desc))[1]) end app
                           from public.user_devices d where d.user_id = p.id) dv on true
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
      when 'app' then coalesce((b.app->>'installed')::boolean, false)
      when 'no_app' then b.app is not null and not coalesce((b.app->>'installed')::boolean, false)
      when 'push_on' then b.push > 0
      when 'push_off' then b.push = 0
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
         when 'app' then exists (select 1 from public.user_devices d where d.user_id = p.id and d.installed)
         when 'no_app' then exists (select 1 from public.user_devices d where d.user_id = p.id)
                        and not exists (select 1 from public.user_devices d where d.user_id = p.id and d.installed)
         when 'push_on' then exists (select 1 from public.push_subscriptions ps where ps.user_id = p.id)
         when 'push_off' then not exists (select 1 from public.push_subscriptions ps where ps.user_id = p.id)
         else true end) c;
  return jsonb_build_object('total', total, 'rows', res);
end $$;

-- 3.
create or replace function public.streak_reminders_claim(p_limit int default 500) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  with u as (
    select s.user_id, s.current, s.last_day, s.freezes, tz, (now() at time zone tz) as lnow,
           coalesce(rp.remind_at, '19:00'::time) as remind_at, coalesce(rp.email, true) as email, coalesce(rp.push, true) as push
      from public.streaks s
      cross join lateral (select private.tz_of(s.user_id) as tz) z
      left join public.reminder_prefs rp on rp.user_id = s.user_id
     where coalesce(rp.enabled, true) and not private.account_blocked(s.user_id)
  ), v as (
    select u.*, u.lnow::date as ld, u.lnow::time as lt,
           greatest(0, u.lnow::date - u.last_day - 1) as missed
      from u where u.last_day is not null and u.last_day < u.lnow::date
  ), due as (
    select v.user_id, v.ld, v.current, v.email, v.push,
           case when v.missed <= v.freezes then v.current else 0 end as alive_streak,
           greatest(0, v.freezes - v.missed) as freezes_left,
           case
             when v.lt >= '21:30' and v.lt < '23:00' and v.missed <= v.freezes and v.current > 0 then 'at_risk'
             when v.lt >= v.remind_at and v.lt < v.remind_at + interval '2 hours' and v.lt < '23:00' and v.lt >= '06:00'
                  and v.last_day >= v.ld - 7 then 'practice'
           end as kind
      from v
  ), ins as (
    insert into public.streak_reminders (user_id, day, kind)
    select d.user_id, d.ld, d.kind from due d where d.kind is not null
      -- at most one evening notification a day: no at-risk nudge once the practice reminder went out today
      and not (d.kind = 'at_risk' and exists (select 1 from public.streak_reminders x where x.user_id = d.user_id and x.day = d.ld and x.kind = 'practice'))
    limit greatest(1, least(coalesce(p_limit, 500), 2000))
    on conflict (user_id, day, kind) do nothing
    returning id, user_id, kind
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', ins.id, 'kind', ins.kind, 'current', d.alive_streak, 'freezes_left', d.freezes_left,
           'email', case when d.email then au.email end, 'name', p.display_name, 'locale', p.ui_locale,
           'push', case when d.push then (select coalesce(jsonb_agg(jsonb_build_object('id', ps.id, 'endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth)), '[]'::jsonb)
                                         from public.push_subscriptions ps where ps.user_id = ins.user_id) else '[]'::jsonb end)), '[]'::jsonb)
    into res
    from ins join due d on d.user_id = ins.user_id
    join public.profiles p on p.id = ins.user_id
    left join auth.users au on au.id = ins.user_id;
  return res;
end $$;

revoke execute on function private.lb_name(text) from public, anon, authenticated;
revoke execute on function public.leaderboard_global(text), public.leaderboard_set_hidden(boolean) from public, anon;
grant execute on function public.leaderboard_global(text), public.leaderboard_set_hidden(boolean) to authenticated;
revoke execute on function public.streak_reminders_claim(int) from public, anon, authenticated;
grant execute on function public.streak_reminders_claim(int) to service_role;
