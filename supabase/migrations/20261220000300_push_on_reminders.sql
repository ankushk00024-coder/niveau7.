-- 2026-12-20 (c) "Turn on notifications" e-mail for learners with notifications off on every device (user request: every 2 days).
-- engage_messages_claim step (b2): active in the last 14 days, joined at least a day ago, e-mail reminders on, no push device;
-- every 2 days, at most 4, 10:00–19:59 their time, never on a day another engagement e-mail went out. The in-app pop-up's "Later"
-- now waits 2 days too (PushPrompt), and the e-mail's button opens /app?push=1 which always shows it.

alter table public.engage_events drop constraint if exists engage_events_kind_check;
alter table public.engage_events add constraint engage_events_kind_check check (kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss', 'cap',
  'msg_install', 'msg_upgrade', 'msg_winback', 'msg_daily', 'msg_cancel', 'msg_push', 'cancel_ask'));
update private.engage_config set rules = rules || jsonb_build_object('push_on_every_days', 2, 'push_on_max', 4);

create or replace function public.engage_messages_claim(p_limit int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare cfg jsonb := private.engage_cfg(); res jsonb := '[]'::jsonb; u record; p jsonb; loc time; kind text; email_ok boolean; push_ok boolean;
        n int; lastm timestamptz; idle_days int; msg jsonb; claimed int := 0; meth text; ev bigint; chan_email boolean; chan_push boolean; cs jsonb;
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

    -- (a) cancellations (live Stripe only), e-mail + push, 10:00–20:59 their time:
    --     auto-pay off (still has access): from day 1 after turning it off, every 3 days, at most 3, while access lasts;
    --     cancelled (access ended, not paying again): on days 1, 7 and 21 after it ended, then never again.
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

    -- (b2) notifications are off on every device: e-mail how to turn them on (every 2 days, at most 4, active learners only,
    --      never on a day another engagement e-mail went out); stops by itself once a device is registered for push
    if kind is null and u.pref_email and idle_days <= 14 and loc between '10:00' and '19:59'
       and u.joined <= now() - interval '1 day'
       and not exists (select 1 from public.push_subscriptions ps where ps.user_id = u.id) then
      select count(*), max(created_at) into n, lastm from public.engage_events where user_id = u.id and kind = 'msg_push';
      if n < (cfg->>'push_on_max')::int and (lastm is null or lastm < now() - make_interval(days => (cfg->>'push_on_every_days')::int))
         and not exists (select 1 from public.engage_events e where e.user_id = u.id and e.kind like 'msg_%' and (e.data->>'email')::boolean
                         and e.created_at > now() - interval '20 hours') then
        select d.method into meth from public.user_devices d where d.user_id = u.id order by d.last_seen desc limit 1;
        kind := 'msg_push'; chan_email := true;
        msg := jsonb_build_object('method', meth, 'installed', (p->>'installed')::boolean, 'nth', n + 1);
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
revoke execute on function public.engage_messages_claim(int) from public, anon, authenticated;
grant execute on function public.engage_messages_claim(int) to service_role;
