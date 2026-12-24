-- Smarter reminder e-mails inside the 5,000 a month (nobody gets more than one reminder e-mail a day):
--   1. a streak that can still be saved: every day (sent by the app from streak_reminders_claim, first in line);
--   2. practising with notifications off: "turn on notifications + home screen" every 2 days;
--   3. away for 2 days or more: come-back e-mail on days 2, 4, 7, 9, 12, 14 and 30, carrying the same steps; a full day moves it
--      by up to 2 days instead of losing it; people who were here in the last 4 days go first.
-- One-tap "stop these e-mails" (reminder_emails_off), and the review card at the top of Home.

update private.engage_config set rules = rules || jsonb_build_object(
  'push_on_every_days', 2, 'push_on_idle_below', 2,
  'winback_email_days', jsonb_build_array(2, 4, 7, 9, 12, 14, 30), 'winback_grace_days', 2);

/** A streak that ends (or uses a freeze) tonight: alive and not practised yet today, in the learner's own time zone. */
create or replace function private.streak_open(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.streaks s cross join lateral (select (now() at time zone private.tz_of(uid))::date as d) t
     where s.user_id = uid and s.current > 0 and s.last_day < t.d and t.d - s.last_day - 1 <= s.freezes)
$$;

create or replace function public.engage_messages_claim(p_limit integer default 200, p_emails integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare cfg jsonb := private.engage_cfg(); res jsonb := '[]'::jsonb; u record; p jsonb; loc time; kind text; email_ok boolean; push_ok boolean;
        n int; lastm timestamptz; idle_days int; msg jsonb; claimed int := 0; meth text; ev bigint; chan_email boolean; chan_push boolean; cs jsonb;
        active_days int := coalesce((cfg->>'reminder_active_days')::int, 30); per_day int := coalesce((cfg->>'engage_max_per_day')::int, 2);
  room int := coalesce(p_emails, 2147483647);
  mail_ok boolean; capped boolean; ms int; grace int := coalesce((cfg->>'winback_grace_days')::int, 2);
begin
  for u in
    select pr.id, pr.display_name, pr.ui_locale, au.email, au.created_at as joined,
           coalesce(rp.email, true) as pref_email, coalesce(rp.push, true) as pref_push, coalesce(rp.enabled, true) as pref_streak
      from public.profiles pr join auth.users au on au.id = pr.id
      left join public.reminder_prefs rp on rp.user_id = pr.id
     where pr.role::text = 'learner' and not private.account_blocked(pr.id)
       and exists (select 1 from public.learning_sessions l where l.user_id = pr.id)
     -- people who were here in the last 4 days first (the best time to bring someone back), then whoever waited longest
     order by (select max(l.started_at) from public.learning_sessions l where l.user_id = pr.id) < now() - interval '4 days',
              (select max(e.created_at) from public.engage_events e where e.user_id = pr.id and e.data->'result'->>'email' = 'sent') nulls first, pr.id
  loop
    exit when claimed >= greatest(1, least(coalesce(p_limit, 200), 1000));
    -- at most `per_day` notifications / in-app messages per learner per local day; the one reminder e-mail has its own limit (mail_ok)
    capped := (select count(*) from public.engage_events e where e.user_id = u.id and e.kind like 'msg_%' and e.created_at >= private.local_day_start(u.id)) >= per_day;
    loc := (now() at time zone private.tz_of(u.id))::time;
    p := private.engage_profile(u.id);
    idle_days := floor(coalesce((p->>'idle_days')::numeric, 999))::int;
    kind := null; msg := null; chan_email := false; chan_push := false;
    -- one reminder e-mail a day per person: not if one went out in the last 20 hours, nor when tonight's streak e-mail is on its way
    mail_ok := u.pref_email and room > 0
      and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind like 'msg_%' and (e.data->>'email')::boolean
                      and e.created_at > now() - interval '20 hours')
      and not exists (select 1 from public.streak_reminders r where r.user_id = u.id and r.result->>'email' = 'sent' and r.sent_at > now() - interval '20 hours')
      and not (u.pref_streak and private.streak_open(u.id));
    continue when capped and not mail_ok;

    cs := private.cancel_state(u.id, true);
    if cs is not null and not capped and loc between '10:00' and '20:59' then
      select count(*), max(created_at) into n, lastm from public.engage_events
       where user_id = u.id and kind = 'msg_cancel' and data->>'stage' = cs->>'state' and data->>'sub' = cs->>'sub';
      if cs->>'state' = 'autopay_off'
         and (cs->>'at')::timestamptz <= now() - interval '20 hours'
         and (cs->>'ends_at')::timestamptz > now() + interval '12 hours'
         and n < (cfg->>'cancel_max')::int
         and (lastm is null or lastm < now() - make_interval(days => (cfg->>'cancel_every_days')::int)) then
        kind := 'msg_cancel';
      elsif cs->>'state' = 'cancelled'
         and n < 3 and (cfg->'cancel_ended_days') @> to_jsonb(floor(extract(epoch from now() - (cs->>'at')::timestamptz) / 86400)::int)
         and (lastm is null or lastm < now() - interval '3 days') then
        kind := 'msg_cancel';
      end if;
      if kind is not null then
        chan_email := u.pref_email; chan_push := u.pref_push;
        msg := jsonb_build_object('stage', cs->>'state', 'sub', cs->>'sub', 'ends_at', cs->>'ends_at', 'plan', cs->>'plan', 'nth', n + 1);
      end if;
    end if;

    -- (a) not on the home screen: push + in-app message every 2 days
    if kind is null and not capped and not (p->>'installed')::boolean and loc between '10:00' and '19:59'
       and u.joined <= now() - interval '1 day' and idle_days <= active_days then
      select d.method into meth from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1;
      if meth is not null and meth <> 'none' then
        select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_install';
        lastm := greatest(lastm, (select r.sent_at from public.install_reminders r where r.user_id = u.id));
        if n < (cfg->>'install_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'install_every_days')::int)) then
          kind := 'msg_install'; chan_push := u.pref_push; msg := jsonb_build_object('method', meth, 'nth', n + 1, 'inbox', true);
        end if;
      end if;
    end if;

    -- (b2) practising, but notifications off on every device: e-mail (with the home-screen steps) + in-app message every 2 days.
    -- From the second day away the come-back e-mail takes over; it carries the same steps.
    if kind is null and mail_ok and idle_days < coalesce((cfg->>'push_on_idle_below')::int, 2) and loc between '10:00' and '19:59'
       and u.joined <= now() - interval '1 day'
       and not exists (select 1 from public.push_subscriptions ps where ps.user_id = u.id) then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_push';
      if n < (cfg->>'push_on_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'push_on_every_days')::int) + interval '3 hours') then
        select d.method into meth from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1;
        kind := 'msg_push'; chan_email := true;
        msg := jsonb_build_object('method', meth, 'installed', (p->>'installed')::boolean, 'nth', n + 1, 'inbox', true);
      end if;
    end if;

    -- (c) heavy free users: push + in-app message every 4 days (e-mail only the first time)
    if kind is null and not capped and p->>'tier' = 'free' and idle_days <= 7
       and ((p->>'practice_sessions')::int >= (cfg->>'upgrade_min_sessions')::int or (p->>'minutes_7d')::int >= (cfg->>'upgrade_min_minutes_7d')::int)
       and loc between '10:00' and '19:59' then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_upgrade';
      if n < (cfg->>'upgrade_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'upgrade_every_days')::int)) then
        kind := 'msg_upgrade'; chan_email := mail_ok and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_upgrade' and e.data->'result'->>'email' = 'sent'); chan_push := u.pref_push;
        msg := jsonb_build_object('free_sessions', (p->>'practice_sessions')::int, 'minutes_7d', (p->>'minutes_7d')::int, 'nth', n + 1, 'inbox', true);
      end if;
    end if;

    if kind is null and not capped and u.pref_push and idle_days between 0 and (cfg->>'winback_stop_days')::int
       and loc between (cfg->>'daily_push_from')::time and (cfg->>'daily_push_to')::time
       and coalesce((p->>'minutes_today')::int, 0) = 0
       and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind in ('msg_daily', 'msg_winback') and (e.data->>'push')::boolean
                       and e.created_at >= private.local_day_start(u.id)) then
      kind := 'msg_daily'; chan_push := true;
    end if;

    if kind is null and idle_days between 1 and (cfg->>'winback_stop_days')::int then
      if not capped and idle_days >= (cfg->>'winback_evening_min_days')::int and loc between '19:00' and '20:59' and u.pref_push
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_winback' and (e.data->>'push')::boolean and e.created_at > now() - interval '6 hours') then
        kind := 'msg_winback'; chan_push := true;
      end if;
      -- the last come-back day reached; a full day can push the e-mail back by up to `grace` days instead of losing it
      select max(x::int) into ms from jsonb_array_elements_text(cfg->'winback_email_days') x where x::int <= idle_days;
      if loc between '10:00' and '19:59' and mail_ok and ms is not null and idle_days - ms <= grace
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_winback' and (e.data->>'email')::boolean
                         and e.created_at > now() - make_interval(hours => ((p->>'idle_days')::numeric * 24)::int - ms * 24 + 1)) then
        kind := 'msg_winback'; chan_email := true;
      end if;
    end if;
    if kind in ('msg_winback', 'msg_daily') then
      msg := jsonb_build_object('idle_days', idle_days, 'paying', p->>'tier' <> 'free',
               'streak', (select case when st.last_day >= ((now() at time zone private.tz_of(u.id))::date - 1) then st.current else 0 end from public.streaks st where st.user_id = u.id),
               'sessions', (p->>'practice_sessions')::int,
               'installed', (p->>'installed')::boolean,
               'method', (select d.method from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1),
               'notifications', exists (select 1 from public.push_subscriptions ps where ps.user_id = u.id));
    end if;

    -- in-app copy: always delivered, even when push and e-mail are off
    if kind in ('msg_push', 'msg_install', 'msg_upgrade') then
      perform private.engage_inbox(u.id, kind, u.display_name);
    end if;

    if kind is not null and (chan_email or chan_push or kind in ('msg_push', 'msg_install', 'msg_upgrade')) then
      insert into public.engage_events (user_id, kind, data)
      values (u.id, kind, coalesce(msg, '{}'::jsonb) || jsonb_build_object('email', chan_email, 'push', chan_push, 'score', (p->>'score')::int, 'segment', p->>'segment'))
      returning id into ev;
      res := res || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.id, 'kind', kind,
               'email', case when chan_email then u.email end, 'push', chan_push, 'name', u.display_name, 'locale', u.ui_locale,
               'data', coalesce(msg, '{}'::jsonb)));
      claimed := claimed + 1;
      if chan_email then room := room - 1; end if;
    end if;
  end loop;
  return res;
end $$;
revoke execute on function public.engage_messages_claim(integer, integer) from public, anon, authenticated;
grant execute on function public.engage_messages_claim(integer, integer) to service_role;

/** The "stop these e-mails" link in reminder e-mails (server only; the link is signed). Codes and payment e-mails are not affected. */
create or replace function public.reminder_emails_off(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.reminder_prefs (user_id, email) select p.id, false from public.profiles p where p.id = p_user
  on conflict (user_id) do update set email = false, updated_at = now()
$$;
revoke execute on function public.reminder_emails_off(uuid) from public, anon, authenticated;
grant execute on function public.reminder_emails_off(uuid) to service_role;

-- streak reminders: same rules, now also says whose reminder it is (for the "stop" link)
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
           'id', ins.id, 'user_id', ins.user_id, 'kind', ins.kind, 'current', d.alive_streak, 'freezes_left', d.freezes_left,
           'email', case when d.email then au.email end, 'name', p.display_name, 'locale', p.ui_locale,
           'push', case when d.push then (select coalesce(jsonb_agg(jsonb_build_object('id', ps.id, 'endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth)), '[]'::jsonb)
                                         from public.push_subscriptions ps where ps.user_id = ins.user_id) else '[]'::jsonb end)), '[]'::jsonb)
    into res
    from ins join due d on d.user_id = ins.user_id
    join public.profiles p on p.id = ins.user_id
    left join auth.users au on au.id = ins.user_id;
  return res;
end $$;

-- review card on Home
alter table public.app_reviews drop constraint if exists app_reviews_source_check;
alter table public.app_reviews add constraint app_reviews_source_check check (source in ('popup', 'email', 'profile', 'home'));

create or replace function public.review_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); r public.app_reviews%rowtype; p public.review_prompts%rowtype; days int; elig boolean;
begin
  if uid is null then return jsonb_build_object('eligible', false, 'show', false); end if;
  select * into r from public.app_reviews where user_id = uid;
  select * into p from public.review_prompts where user_id = uid;
  days := private.active_days(uid);
  elig := private.review_eligible(uid);
  return jsonb_build_object(
    'eligible', elig,
    'active_days', days,
    'reviewed', r.id is not null,
    'rating', r.rating,
    'comment', r.comment,
    'dismissed', coalesce(p.dismissed_count, 0),
    -- the card at the top of Home: from the second day someone uses the app, until they send a review
    'card', days >= 2 and r.id is null and not private.account_blocked(uid),
    'show', elig and r.id is null and not private.account_blocked(uid)
            and coalesce(p.dismissed_count, 0) < 2
            and (p.last_dismissed_at is null or p.last_dismissed_at < now() - interval '7 days'));
end $$;

create or replace function public.review_submit(p_rating int, p_comment text, p_source text, p_platform text, p_locale text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); prev public.app_reviews%rowtype; c text := nullif(btrim(coalesce(p_comment, '')), ''); nm text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'validation' using errcode = '22023'; end if;
  if c is not null and char_length(c) > 2000 then raise exception 'validation' using errcode = '22023'; end if;
  select * into prev from public.app_reviews where user_id = uid;
  if prev.id is not null and prev.updated_at > now() - interval '30 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.app_reviews (user_id, rating, comment, source, platform, locale, active_days)
  values (uid, p_rating, c,
          case when p_source in ('popup', 'email', 'profile', 'home') then p_source else 'popup' end,
          case when p_platform ~ '^[a-z_]{2,20}$' then p_platform end,
          case when p_locale in ('en', 'fr') then p_locale end,
          private.active_days(uid))
  on conflict (user_id) do update set rating = excluded.rating, comment = excluded.comment, source = excluded.source,
    platform = excluded.platform, locale = excluded.locale, active_days = excluded.active_days, updated_at = now();
  select coalesce(nullif(p.display_name, ''), private.user_email(uid)) into nm from public.profiles p where p.id = uid;
  perform private.admin_notify('review', uid, 'New review: ' || p_rating || '/5', left(coalesce(nm, 'Learner') || coalesce(' — ' || c, ''), 300),
                               jsonb_build_object('rating', p_rating, 'updated', prev.id is not null), 'review:' || uid || ':' || extract(epoch from now())::bigint);
  return jsonb_build_object('ok', true, 'rating', p_rating);
end $$;
