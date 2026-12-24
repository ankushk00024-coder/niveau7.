-- NOT APPLIED YET (24 Dec): waiting for the owner's approval. The app works with or without it.
-- Reminder e-mails and the monthly allowance: the server says how many e-mails it may still send (p_emails); a message that needs an
-- e-mail is only claimed while there is room, so nobody loses their turn (or gets an in-app copy) for an e-mail that was skipped.
-- Whoever waited longest for an e-mail goes first. Win-back for cancelled subscriptions always goes.
drop function if exists public.engage_messages_claim(integer);
create or replace function public.engage_messages_claim(p_limit integer default 200, p_emails integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare cfg jsonb := private.engage_cfg(); res jsonb := '[]'::jsonb; u record; p jsonb; loc time; kind text; email_ok boolean; push_ok boolean;
        n int; lastm timestamptz; idle_days int; msg jsonb; claimed int := 0; meth text; ev bigint; chan_email boolean; chan_push boolean; cs jsonb;
        active_days int := coalesce((cfg->>'reminder_active_days')::int, 30); per_day int := coalesce((cfg->>'engage_max_per_day')::int, 2);
  room int := coalesce(p_emails, 2147483647);
begin
  for u in
    select pr.id, pr.display_name, pr.ui_locale, au.email, au.created_at as joined,
           coalesce(rp.email, true) as pref_email, coalesce(rp.push, true) as pref_push
      from public.profiles pr join auth.users au on au.id = pr.id
      left join public.reminder_prefs rp on rp.user_id = pr.id
     where pr.role::text = 'learner' and not private.account_blocked(pr.id)
       and exists (select 1 from public.learning_sessions l where l.user_id = pr.id)
     order by (select max(e.created_at) from public.engage_events e where e.user_id = pr.id and e.data->'result'->>'email' = 'sent') nulls first, pr.id
  loop
    exit when claimed >= greatest(1, least(coalesce(p_limit, 200), 1000));
    -- at most `per_day` engagement messages per learner per local day
    continue when (select count(*) from public.engage_events e where e.user_id = u.id and e.kind like 'msg_%' and e.created_at >= private.local_day_start(u.id)) >= per_day;
    loc := (now() at time zone private.tz_of(u.id))::time;
    p := private.engage_profile(u.id);
    idle_days := floor(coalesce((p->>'idle_days')::numeric, 999))::int;
    kind := null; msg := null; chan_email := false; chan_push := false;

    cs := private.cancel_state(u.id, true);
    if cs is not null and loc between '10:00' and '20:59' then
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
    if kind is null and not (p->>'installed')::boolean and loc between '10:00' and '19:59'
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

    -- (b2) notifications off on every device: e-mail + in-app message every 2 days
    if kind is null and u.pref_email and room > 0 and idle_days <= active_days and loc between '10:00' and '19:59'
       and u.joined <= now() - interval '1 day'
       and not exists (select 1 from public.push_subscriptions ps where ps.user_id = u.id) then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_push';
      if n < (cfg->>'push_on_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'push_on_every_days')::int))
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind like 'msg_%' and (e.data->>'email')::boolean
                         and e.created_at > now() - interval '20 hours') then
        select d.method into meth from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1;
        kind := 'msg_push'; chan_email := true;
        msg := jsonb_build_object('method', meth, 'installed', (p->>'installed')::boolean, 'nth', n + 1, 'inbox', true);
      end if;
    end if;

    -- (c) heavy free users: push + in-app message every 4 days (e-mail only the first time)
    if kind is null and p->>'tier' = 'free' and idle_days <= 7
       and ((p->>'practice_sessions')::int >= (cfg->>'upgrade_min_sessions')::int or (p->>'minutes_7d')::int >= (cfg->>'upgrade_min_minutes_7d')::int)
       and loc between '10:00' and '19:59' then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_upgrade';
      if n < (cfg->>'upgrade_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'upgrade_every_days')::int)) then
        kind := 'msg_upgrade'; chan_email := u.pref_email and room > 0 and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_upgrade' and e.data->'result'->>'email' = 'sent'); chan_push := u.pref_push;
        msg := jsonb_build_object('free_sessions', (p->>'practice_sessions')::int, 'minutes_7d', (p->>'minutes_7d')::int, 'nth', n + 1, 'inbox', true);
      end if;
    end if;

    if kind is null and u.pref_push and idle_days between 0 and (cfg->>'winback_stop_days')::int
       and loc between (cfg->>'daily_push_from')::time and (cfg->>'daily_push_to')::time
       and coalesce((p->>'minutes_today')::int, 0) = 0
       and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind in ('msg_daily', 'msg_winback') and (e.data->>'push')::boolean
                       and e.created_at >= private.local_day_start(u.id)) then
      kind := 'msg_daily'; chan_push := true;
    end if;

    if kind is null and idle_days between 1 and (cfg->>'winback_stop_days')::int then
      if idle_days >= (cfg->>'winback_evening_min_days')::int and loc between '19:00' and '20:59' and u.pref_push
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind = 'msg_winback' and (e.data->>'push')::boolean and e.created_at > now() - interval '6 hours') then
        kind := 'msg_winback'; chan_push := true;
      end if;
      if loc between '10:00' and '19:59' and u.pref_email and room > 0 and (cfg->'winback_email_days') @> to_jsonb(idle_days)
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
