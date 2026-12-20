-- 2026-12-20 Leaderboard names: when a learner never set a profile name, show the first name + last initial from their Google
-- account (auth metadata full_name / name / given_name) instead of "Learner". Never an e-mail (private.lb_name drops anything with @ or
-- long digit runs).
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
    select a.*, coalesce(private.lb_name(pr.display_name),
                         private.lb_name(coalesce(au.raw_user_meta_data->>'full_name', au.raw_user_meta_data->>'name', au.raw_user_meta_data->>'given_name'))) as shown_name,
           (select case when s.last_day >= ((now() at time zone private.tz_of(a.user_id))::date - 1) then s.current else 0 end from public.streaks s where s.user_id = a.user_id) as streak
      from agg a join public.profiles pr on pr.id = a.user_id left join auth.users au on au.id = a.user_id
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
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'name', coalesce(r.shown_name, 'Learner'), 'minutes', r.minutes,
                     'sessions', r.sessions, 'streak', coalesce(r.streak, 0), 'me', r.user_id = uid) order by r.rank)
                     from (select * from ranked order by rank limit 300) r), '[]'::jsonb))
  into res;
  return res;
end $$;
revoke execute on function public.leaderboard_global(text) from public, anon;
grant execute on function public.leaderboard_global(text) to authenticated;
