-- 2026-12-19 Engagement intelligence: one server-side brain that reads what each learner does and decides
--   (a) in-app nudges for heavy FREE users ("your free practice is about to end"), never for light users,
--   (b) a 30-minute soft pause on free features after very heavy use (never more than 30 minutes),
--   (c) automatic messages: install the app, upgrade, come back (inactive), why did you cancel,
--   (d) what staff see: segments, a conversion score, potential customers, every nudge/pause/message, cancellations, squads.
-- Rules live in one row (private.engage_config) so the team can tune numbers without a code change.

-- 0. rules ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists private.engage_config (
  id boolean primary key default true check (id),
  rules jsonb not null
);
insert into private.engage_config (id, rules) values (true, jsonb_build_object(
  'free_modules', jsonb_build_array('writing', 'listening', 'vocab', 'basics'),
  'session_min_seconds', 60,          -- a "session" = one visit to a feature with ≥ 1 minute of real activity
  'nudge_sessions', 15,               -- pop-ups start after this many free sessions in total…
  'nudge_minutes_today', 60,          -- …or after an hour of free practice today
  'nudge_max_per_day', 3,
  'nudge_gap_minutes', 45,
  'heavy_sessions', 23,               -- the soft pause only exists for learners past this many free sessions
  'cap_minutes', 120,                 -- …who practised this many free minutes…
  'cap_window_hours', 3,              -- …within the last 3 hours (counted from the end of their last pause)
  'cap_length_minutes', 30,           -- the pause lasts 30 minutes, never more
  'install_min_sessions', 8,          -- install reminders after 8 sessions (or 7 days), every 3 days, at most 6
  'install_every_days', 3, 'install_max', 6,
  'upgrade_min_sessions', 15,         -- "you use Parlé 7 a lot" e-mail + notification: ONCE, after 15 sessions…
  'upgrade_min_minutes_7d', 120,      -- …or 2 hours of practice in a week
  'upgrade_every_days', 5, 'upgrade_max', 1,
  'daily_push_from', '08:00', 'daily_push_to', '10:59',  -- the morning notification (the evening one is the streak reminder at their chosen time)
  'winback_evening_min_days', 7,      -- learners away 7+ days get no streak reminder, so their evening notification comes from here
  'winback_email_days', jsonb_build_array(2, 4, 7, 14, 21, 30),  -- e-mail on these days without practice
  'winback_stop_days', 30,
  'cancel_every_days', 2, 'cancel_max', 2
)) on conflict (id) do nothing;

create or replace function private.engage_cfg() returns jsonb language sql stable security definer set search_path = '' as $$
  select rules from private.engage_config where id
$$;

-- 1. log of everything the engine does (nudges, pauses, messages) ─────────────────────────────────────────────────────
create table if not exists public.engage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss', 'cap', 'msg_install', 'msg_upgrade', 'msg_winback', 'msg_daily', 'msg_cancel', 'cancel_ask')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists engage_events_user on public.engage_events (user_id, kind, created_at desc);
create index if not exists engage_events_kind on public.engage_events (kind, created_at desc);
alter table public.engage_events enable row level security;
drop policy if exists "engage_events: staff read" on public.engage_events;
create policy "engage_events: staff read" on public.engage_events for select to authenticated using ((select public.is_staff()));
revoke insert, update, delete, truncate on public.engage_events from anon, authenticated;

-- 2. why people cancel ──────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists public.cancel_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  stripe_subscription_id text,
  reason text not null check (reason in ('too_expensive', 'not_using', 'exam_done', 'missing_feature', 'quality', 'technical', 'switching', 'other')),
  details text check (char_length(details) <= 1500),
  created_at timestamptz not null default now()
);
create index if not exists cancel_feedback_user on public.cancel_feedback (user_id, created_at desc);
alter table public.cancel_feedback enable row level security;
drop policy if exists "cancel_feedback: own read" on public.cancel_feedback;
create policy "cancel_feedback: own read" on public.cancel_feedback for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.cancel_feedback from anon, authenticated;

-- 3. the numbers behind every decision ───────────────────────────────────────────────────────────────────────────────────
create or replace function private.engage_stats(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare cfg jsonb := private.engage_cfg(); fm text[]; minsec int; day0 timestamptz := private.local_day_start(p_user); r jsonb;
begin
  select array_agg(x) into fm from jsonb_array_elements_text(cfg->'free_modules') x;
  minsec := (cfg->>'session_min_seconds')::int;
  select jsonb_build_object(
    'free_sessions', count(*) filter (where s.module = any (fm) and s.active_seconds >= minsec),
    'practice_sessions', count(*) filter (where s.active_seconds >= minsec and s.module not in ('home', 'plan', 'profile', 'notifications', 'premium', 'other', 'squad', 'streak', 'tools', 'results')),
    'free_minutes_today', round(coalesce(sum(s.active_seconds) filter (where s.module = any (fm) and s.last_beat_at >= day0), 0) / 60.0),
    'minutes_today', round(coalesce(sum(s.active_seconds) filter (where s.last_beat_at >= day0), 0) / 60.0),
    'minutes_7d', round(coalesce(sum(s.active_seconds) filter (where s.last_beat_at >= now() - interval '7 days'), 0) / 60.0),
    'active_days_14', count(distinct s.day) filter (where s.last_beat_at >= now() - interval '14 days'),
    'premium_views', count(*) filter (where s.module = 'premium'),
    'paid_feature_tries', count(distinct s.module) filter (where s.module not in ('home', 'plan', 'profile', 'notifications', 'premium', 'other', 'squad', 'streak', 'tools', 'results') and not (s.module = any (fm))),
    'last_active', max(s.last_beat_at))
    into r
    from public.learning_sessions s where s.user_id = p_user;
  return r || jsonb_build_object(
    'tier', private.billing_tier(p_user),
    'installed', exists (select 1 from public.user_devices d where d.user_id = p_user and d.installed),
    'cancelling', exists (select 1 from public.billing_subscriptions b where b.user_id = p_user and b.livemode and b.status in ('active', 'trialing') and b.cancel_at_period_end));
end $$;

/** Segment + a 0–100 "likely to pay" score with the reasons, from the stats. */
create or replace function private.engage_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s jsonb := private.engage_stats(p_user); cfg jsonb := private.engage_cfg();
        fs int := coalesce((s->>'free_sessions')::int, 0); ps int := coalesce((s->>'practice_sessions')::int, 0);
        m7 int := coalesce((s->>'minutes_7d')::int, 0); d14 int := coalesce((s->>'active_days_14')::int, 0);
        idle numeric := coalesce(extract(epoch from now() - (s->>'last_active')::timestamptz) / 86400, 999);
        score int; seg text;
begin
  score := least(35, ps * 2) + least(20, d14 * 3) + least(15, coalesce((s->>'paid_feature_tries')::int, 0) * 4)
         + least(15, coalesce((s->>'premium_views')::int, 0) * 5) + case when (s->>'installed')::boolean then 10 else 0 end
         + least(5, m7 / 30) - least(40, greatest(0, idle - 1)::int * 4);
  score := greatest(0, least(100, score));
  seg := case
    when s->>'tier' <> 'free' then 'paying'
    when idle > 14 then 'dormant'
    when fs >= (cfg->>'heavy_sessions')::int or m7 >= 300 then 'power'
    when ps >= 10 or m7 >= 120 then 'heavy'
    when ps >= 3 then 'regular'
    else 'light' end;
  return s || jsonb_build_object('score', score, 'segment', seg, 'idle_days', round(idle, 1));
end $$;

-- 4. what the app asks on free pages: ok / nudge / pause ─────────────────────────────────────────────────────────────────
create or replace function public.engage_check(p_feature text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cfg jsonb := private.engage_cfg(); s jsonb; fm text[]; until_ts timestamptz; last_cap_end timestamptz;
        win_start timestamptz; mins numeric; shown int; last_nudge timestamptz; fs int; heavy int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select array_agg(x) into fm from jsonb_array_elements_text(cfg->'free_modules') x;
  if not (coalesce(p_feature, '') = any (fm)) or private.billing_tier(uid) <> 'free' or public.is_staff() then
    return jsonb_build_object('state', 'ok', 'exempt', true);
  end if;
  -- a pause already running
  select (e.data->>'until')::timestamptz into until_ts from public.engage_events e
   where e.user_id = uid and e.kind = 'cap' order by e.created_at desc limit 1;
  if until_ts is not null and until_ts > now() then
    return jsonb_build_object('state', 'cap', 'until', until_ts);
  end if;
  last_cap_end := until_ts;
  s := private.engage_stats(uid);
  fs := (s->>'free_sessions')::int;
  heavy := (cfg->>'heavy_sessions')::int;
  -- a new pause: only heavy users, only after a long stretch of free practice since the last pause
  if fs >= heavy then
    win_start := greatest(now() - make_interval(hours => (cfg->>'cap_window_hours')::int), coalesce(last_cap_end, '-infinity'::timestamptz));
    select coalesce(sum(l.active_seconds), 0) / 60.0 into mins from public.learning_sessions l
     where l.user_id = uid and l.module = any (fm) and l.last_beat_at >= win_start and l.started_at >= win_start - interval '20 minutes';
    if mins >= (cfg->>'cap_minutes')::int then
      until_ts := now() + make_interval(mins => (cfg->>'cap_length_minutes')::int);
      insert into public.engage_events (user_id, kind, data) values (uid, 'cap', jsonb_build_object('until', until_ts, 'feature', p_feature, 'minutes', round(mins), 'free_sessions', fs));
      return jsonb_build_object('state', 'cap', 'until', until_ts, 'started', true);
    end if;
  end if;
  -- a nudge: at most 3 a day, 45 minutes apart, only once the learner uses free practice a lot
  if fs >= (cfg->>'nudge_sessions')::int or (s->>'free_minutes_today')::int >= (cfg->>'nudge_minutes_today')::int then
    select count(*), max(created_at) into shown, last_nudge from public.engage_events
     where user_id = uid and kind = 'nudge' and created_at >= private.local_day_start(uid);
    if shown < (cfg->>'nudge_max_per_day')::int and (last_nudge is null or last_nudge < now() - make_interval(mins => (cfg->>'nudge_gap_minutes')::int)) then
      return jsonb_build_object('state', 'nudge', 'level', case when fs >= heavy then 'strong' else 'soft' end,
                                'free_sessions', fs, 'minutes_today', (s->>'free_minutes_today')::int, 'heavy_at', heavy);
    end if;
  end if;
  return jsonb_build_object('state', 'ok', 'free_sessions', fs);
end $$;

/** The learner saw a nudge (or tapped Upgrade / Keep practising). Capped so a page can't flood the log. */
create or replace function public.engage_seen(p_kind text, p_feature text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_kind not in ('nudge', 'nudge_upgrade', 'nudge_dismiss') then raise exception 'validation' using errcode = '22023'; end if;
  if (select count(*) from public.engage_events where user_id = uid and created_at > now() - interval '1 day' and kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss')) >= 30 then return; end if;
  insert into public.engage_events (user_id, kind, data) values (uid, p_kind, jsonb_build_object('feature', left(coalesce(p_feature, ''), 24)));
end $$;

-- 5. cancellations: the in-app question and the answer ───────────────────────────────────────────────────────────────────
create or replace function public.cancel_ask_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sub record;
begin
  if uid is null then return jsonb_build_object('ask', false); end if;
  select b.stripe_subscription_id, b.current_period_end into sub from public.billing_subscriptions b
   where b.user_id = uid and b.livemode and b.status in ('active', 'trialing') and b.cancel_at_period_end order by b.updated_at desc limit 1;
  if sub.stripe_subscription_id is null then return jsonb_build_object('ask', false); end if;
  if exists (select 1 from public.cancel_feedback f where f.user_id = uid and f.stripe_subscription_id = sub.stripe_subscription_id) then
    return jsonb_build_object('ask', false, 'answered', true, 'ends_at', sub.current_period_end);
  end if;
  return jsonb_build_object('ask', not exists (select 1 from public.engage_events e where e.user_id = uid and e.kind = 'cancel_ask' and e.created_at > now() - interval '1 day'),
                            'ends_at', sub.current_period_end);
end $$;

create or replace function public.cancel_ask_dismiss() returns void
language sql security definer set search_path = '' as $$
  insert into public.engage_events (user_id, kind) select auth.uid(), 'cancel_ask' where auth.uid() is not null;
$$;

create or replace function public.cancel_feedback_submit(p_reason text, p_details text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_reason not in ('too_expensive', 'not_using', 'exam_done', 'missing_feature', 'quality', 'technical', 'switching', 'other') then
    raise exception 'validation' using errcode = '22023';
  end if;
  if (select count(*) from public.cancel_feedback where user_id = uid and created_at > now() - interval '1 day') >= 5 then raise exception 'rate_limited' using errcode = 'P0001'; end if;
  select b.stripe_subscription_id into sid from public.billing_subscriptions b where b.user_id = uid and b.livemode order by b.updated_at desc limit 1;
  insert into public.cancel_feedback (user_id, stripe_subscription_id, reason, details)
  values (uid, sid, p_reason, nullif(left(btrim(coalesce(p_details, '')), 1500), ''));
end $$;

-- 6. automatic messages (claimed by the 15-minute cron route, sent there, then marked done) ─────────────────────────────
create or replace function public.engage_messages_claim(p_limit int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cfg jsonb := private.engage_cfg(); res jsonb := '[]'::jsonb; u record; p jsonb; loc time; kind text; email_ok boolean; push_ok boolean;
        n int; lastm timestamptz; idle_days int; msg jsonb; claimed int := 0; meth text; ev bigint; chan_email boolean; chan_push boolean;
begin
  for u in
    select pr.id, pr.display_name, pr.ui_locale, au.email, au.created_at as joined,
           coalesce(rp.email, true) as pref_email, coalesce(rp.push, true) as pref_push
      from public.profiles pr join auth.users au on au.id = pr.id
      left join public.reminder_prefs rp on rp.user_id = pr.id
     where pr.role::text = 'learner' and not private.account_blocked(pr.id)
       and exists (select 1 from public.learning_sessions l where l.user_id = pr.id)
     order by pr.id
  loop
    exit when claimed >= greatest(1, least(coalesce(p_limit, 200), 1000));
    loc := (now() at time zone private.tz_of(u.id))::time;
    p := private.engage_profile(u.id);
    idle_days := floor(coalesce((p->>'idle_days')::numeric, 999))::int;
    kind := null; msg := null; chan_email := false; chan_push := false;

    -- (a) why did you cancel? (paying, cancellation scheduled, not answered)
    if (p->>'cancelling')::boolean and loc between '10:00' and '20:59'
       and not exists (select 1 from public.cancel_feedback f where f.user_id = u.id and f.created_at > now() - interval '40 days') then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_cancel';
      if n < (cfg->>'cancel_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'cancel_every_days')::int)) then
        kind := 'msg_cancel'; chan_email := u.pref_email; chan_push := u.pref_push;
      end if;
    end if;

    -- (b) put Parlé 7 on the home screen
    if kind is null and not (p->>'installed')::boolean and loc between '10:00' and '19:59'
       and ((p->>'practice_sessions')::int >= (cfg->>'install_min_sessions')::int or u.joined <= now() - interval '7 days') and idle_days <= 14 then
      select d.method into meth from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1;
      if meth is not null and meth <> 'none' then
        select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_install';
        lastm := greatest(lastm, (select r.sent_at from public.install_reminders r where r.user_id = u.id));
        if n < (cfg->>'install_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'install_every_days')::int)) then
          kind := 'msg_install'; chan_email := u.pref_email; chan_push := u.pref_push; msg := jsonb_build_object('method', meth);
        end if;
      end if;
    end if;

    -- (c) you use Parlé 7 a lot → Premium (free learners only, still active)
    if kind is null and p->>'tier' = 'free' and idle_days <= 7
       and ((p->>'practice_sessions')::int >= (cfg->>'upgrade_min_sessions')::int or (p->>'minutes_7d')::int >= (cfg->>'upgrade_min_minutes_7d')::int)
       and loc between '10:00' and '19:59' then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_upgrade';
      if n < (cfg->>'upgrade_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'upgrade_every_days')::int)) then
        kind := 'msg_upgrade'; chan_email := u.pref_email; chan_push := u.pref_push;
        msg := jsonb_build_object('free_sessions', (p->>'practice_sessions')::int, 'minutes_7d', (p->>'minutes_7d')::int);
      end if;
    end if;

    -- (d) the morning notification: everyone who hasn't practised today, once a day (paying or free), worded from what they do
    if kind is null and u.pref_push and idle_days between 0 and (cfg->>'winback_stop_days')::int
       and loc between (cfg->>'daily_push_from')::time and (cfg->>'daily_push_to')::time
       and coalesce((p->>'minutes_today')::int, 0) = 0
       and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind in ('msg_daily', 'msg_winback') and (e.data->>'push')::boolean
                       and e.created_at >= private.local_day_start(u.id)) then
      kind := 'msg_daily'; chan_push := true;
    end if;

    -- (e) come back: e-mail on days 2/4/7/14/21/30 away (not on a day a streak reminder e-mail already went out), and an evening
    --     notification for learners away 7+ days (the streak reminder no longer reaches them)
    if kind is null and idle_days between 1 and (cfg->>'winback_stop_days')::int then
      if idle_days >= (cfg->>'winback_evening_min_days')::int and loc between '19:00' and '20:59' and u.pref_push
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_winback' and (e.data->>'push')::boolean and e.created_at > now() - interval '6 hours') then
        kind := 'msg_winback'; chan_push := true;
      end if;
      if loc between '10:00' and '19:59' and u.pref_email and (cfg->'winback_email_days') @> to_jsonb(idle_days)
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_winback' and (e.data->>'email')::boolean
                         and e.created_at > now() - interval '20 hours')
         and not exists (select 1 from public.streak_reminders r where r.user_id = u.id and r.sent_at > now() - interval '20 hours') then
        kind := 'msg_winback'; chan_email := true;
      end if;
    end if;
    if kind in ('msg_winback', 'msg_daily') then
      msg := jsonb_build_object('idle_days', idle_days, 'paying', p->>'tier' <> 'free',
               'streak', (select case when st.last_day >= ((now() at time zone private.tz_of(u.id))::date - 1) then st.current else 0 end from public.streaks st where st.user_id = u.id),
               'sessions', (p->>'practice_sessions')::int);
    end if;

    if kind is not null and (chan_email or chan_push) then
      insert into public.engage_events (user_id, kind, data)
      values (u.id, kind, coalesce(msg, '{}'::jsonb) || jsonb_build_object('email', chan_email, 'push', chan_push, 'score', (p->>'score')::int, 'segment', p->>'segment'))
      returning id into ev;
      res := res || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.id, 'kind', kind,
               'email', case when chan_email then u.email end, 'push', chan_push, 'name', u.display_name, 'locale', u.ui_locale,
               'data', coalesce(msg, '{}'::jsonb)));
      claimed := claimed + 1;
    end if;
  end loop;
  return res;
end $$;

create or replace function public.engage_message_done(p_event bigint, p_result jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.engage_events set data = data || jsonb_build_object('result', p_result) where id = p_event;
$$;

-- 7. staff views ──────────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.admin_growth(p_segment text, p_limit int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare lim int := least(greatest(coalesce(p_limit, 50), 1), 300); seg text := nullif(coalesce(p_segment, ''), '');
begin
  perform private.admin_require('users.view');
  return (
    with people as (
      select pr.id, pr.display_name, private.user_email(pr.id) as email, private.engage_profile(pr.id) as p, au.created_at as joined
        from public.profiles pr join auth.users au on au.id = pr.id where pr.role::text = 'learner'
    )
    select jsonb_build_object(
      'rules', private.engage_cfg(),
      'segments', (select jsonb_object_agg(s, n) from (select p->>'segment' s, count(*) n from people group by 1) x),
      'events_7d', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.engage_events where created_at > now() - interval '7 days' group by 1) x),
      'events_today', (select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb) from (select kind, count(*) n from public.engage_events where created_at > now() - interval '24 hours' group by 1) x),
      'pauses_active', (select count(*) from public.engage_events where kind = 'cap' and (data->>'until')::timestamptz > now()),
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', display_name, 'email', email, 'joined', joined) || p order by (p->>'score')::int desc, (p->>'practice_sessions')::int desc)
                   from (select * from people where (seg is null and p->>'segment' <> 'paying') or p->>'segment' = seg order by (p->>'score')::int desc limit lim) y), '[]'::jsonb),
      'cancellations', coalesce((select jsonb_agg(jsonb_build_object('user_id', f.user_id, 'name', pr.display_name, 'email', private.user_email(f.user_id), 'reason', f.reason, 'details', f.details, 'created_at', f.created_at) order by f.created_at desc)
                   from (select * from public.cancel_feedback order by created_at desc limit 100) f join public.profiles pr on pr.id = f.user_id), '[]'::jsonb),
      'cancelling_now', (select count(*) from public.billing_subscriptions b where b.livemode and b.status in ('active', 'trialing') and b.cancel_at_period_end),
      'reasons', (select coalesce(jsonb_object_agg(reason, n), '{}'::jsonb) from (select reason, count(*) n from public.cancel_feedback group by 1) x)
    ) from (select 1) one
  );
end $$;

create or replace function public.admin_user_engagement(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return private.engage_profile(p_user) || jsonb_build_object(
    'events', coalesce((select jsonb_agg(jsonb_build_object('kind', e.kind, 'data', e.data, 'created_at', e.created_at) order by e.created_at desc)
                        from (select * from public.engage_events where user_id = p_user order by created_at desc limit 40) e), '[]'::jsonb),
    'cancel_feedback', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'details', details, 'created_at', created_at) order by created_at desc)
                        from public.cancel_feedback where user_id = p_user), '[]'::jsonb),
    'squad', (select jsonb_build_object('id', s.id, 'name', s.name, 'owner', s.owner_id = p_user) from public.squad_members m join public.squads s on s.id = m.squad_id where m.user_id = p_user limit 1));
end $$;

create or replace function public.admin_squads() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.id, 'name', s.name, 'exam', s.exam, 'created_at', s.created_at, 'max_members', s.max_members,
      'owner_id', s.owner_id, 'owner_name', op.display_name, 'owner_email', private.user_email(s.owner_id), 'owner_plan', private.plan_status(s.owner_id),
      'members', (select count(*) from public.squad_members m where m.squad_id = s.id),
      'minutes_week', (select coalesce(sum(st.minutes_week), 0) from public.squad_members m join public.squad_member_stats st on st.user_id = m.user_id where m.squad_id = s.id),
      'last_active', (select max(l.last_beat_at) from public.squad_members m join public.learning_sessions l on l.user_id = m.user_id where m.squad_id = s.id)
    ) order by s.created_at desc) from public.squads s left join public.profiles op on op.id = s.owner_id), '[]'::jsonb);
end $$;

create or replace function public.admin_squad(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare s record;
begin
  perform private.admin_require('users.view');
  select * into s from public.squads where id = p_id;
  if s.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'id', s.id, 'name', s.name, 'exam', s.exam, 'created_at', s.created_at, 'max_members', s.max_members, 'owner_id', s.owner_id,
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'name', coalesce(pr.display_name, st.name), 'email', private.user_email(m.user_id), 'plan', private.plan_status(m.user_id),
        'owner', m.user_id = s.owner_id, 'joined_at', m.joined_at, 'show_levels', m.show_levels,
        'level', st.level, 'best_skill', st.best_skill, 'minutes_today', case when st.stat_day = (now() at time zone private.tz_of(m.user_id))::date then st.minutes_today else 0 end,
        'minutes_week', st.minutes_week, 'streak', (select x.current from public.streaks x where x.user_id = m.user_id),
        'last_active', (select max(l.last_beat_at) from public.learning_sessions l where l.user_id = m.user_id)
      ) order by st.minutes_week desc nulls last, m.joined_at)
      from public.squad_members m left join public.profiles pr on pr.id = m.user_id left join public.squad_member_stats st on st.user_id = m.user_id
      where m.squad_id = s.id), '[]'::jsonb));
end $$;

-- 8. grants ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
revoke execute on function private.engage_cfg(), private.engage_stats(uuid), private.engage_profile(uuid) from public, anon, authenticated;
revoke execute on function public.engage_messages_claim(int), public.engage_message_done(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.engage_messages_claim(int), public.engage_message_done(bigint, jsonb) to service_role;
revoke execute on function public.engage_check(text), public.engage_seen(text, text), public.cancel_ask_state(), public.cancel_ask_dismiss(),
  public.cancel_feedback_submit(text, text), public.admin_growth(text, int), public.admin_user_engagement(uuid), public.admin_squads(), public.admin_squad(uuid) from public, anon;
grant execute on function public.engage_check(text), public.engage_seen(text, text), public.cancel_ask_state(), public.cancel_ask_dismiss(),
  public.cancel_feedback_submit(text, text), public.admin_growth(text, int), public.admin_user_engagement(uuid), public.admin_squads(), public.admin_squad(uuid) to authenticated;
