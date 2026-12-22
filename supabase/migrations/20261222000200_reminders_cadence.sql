-- Reminder cadence (team request 22 Dec) + server messages in the in-app inbox.
--  • notifications off everywhere → e-mail + in-app message every 2 days (at most 15, active in the last 30 days)
--  • app not on the home screen  → push + in-app message every 2 days (at most 15, from day 1, active in the last 30 days)
--  • heavy free users            → push + in-app message every 4 days (at most 10; the e-mail only the first time)
--  • never more than 2 of these engagement messages per learner per local day.

update private.engage_config set rules = rules || jsonb_build_object(
  'install_every_days', 2, 'install_max', 15, 'install_min_sessions', 1,
  'push_on_every_days', 2, 'push_on_max', 15,
  'upgrade_every_days', 4, 'upgrade_max', 10,
  'reminder_active_days', 30, 'engage_max_per_day', 2);

-- the learner's own server messages (the app merges them into its inbox)
create or replace function public.my_notifications() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'title_en', n.title_en, 'title_fr', n.title_fr,
           'body_en', n.body_en, 'body_fr', n.body_fr, 'href', n.href, 'sent_at', n.sent_at, 'read_at', n.read_at) order by n.sent_at desc), '[]'::jsonb)
    from (select * from public.notifications where user_id = auth.uid() order by sent_at desc limit 40) n
$$;
create or replace function public.my_notification_read(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = coalesce(read_at, now()), opened_at = coalesce(opened_at, now()) where id = p_id and user_id = auth.uid();
$$;
revoke execute on function public.my_notifications(), public.my_notification_read(uuid) from public, anon;
grant execute on function public.my_notifications(), public.my_notification_read(uuid) to authenticated;

/** In-app copy of an engagement message (EN/FR), shown in the learner's inbox. */
create or replace function private.engage_inbox(p_user uuid, p_kind text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare f text := nullif(split_part(btrim(coalesce(p_name, '')), ' ', 1), '');
begin
  if p_kind = 'msg_push' then
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href) values (p_user, 'reminder',
      'Turn on notifications 🔔', 'Activez les notifications 🔔',
      coalesce(f || ', ', '') || 'get your daily reminder and keep your streak alive. It takes one tap.',
      coalesce(f || ', ', '') || 'recevez votre rappel quotidien et gardez votre série. Un seul geste suffit.', '/app?push=1');
  elsif p_kind = 'msg_install' then
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href) values (p_user, 'reminder',
      'Add Parlé 7 to your home screen 📲', 'Ajoutez Parlé 7 à votre écran d’accueil 📲',
      'Open your French practice in one tap, like an app. We’ll show you exactly where to tap.',
      'Ouvrez votre pratique du français d’un seul geste, comme une appli. On vous montre où appuyer.', '/app?install=1');
  elsif p_kind = 'msg_upgrade' then
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href) values (p_user, 'reminder',
      'You’re practising a lot 💪', 'Vous pratiquez beaucoup 💪',
      coalesce(f || ', ', '') || 'Premium opens every feature with no daily limit, so nothing slows you down on the way to NCLC 7.',
      coalesce(f || ', ', '') || 'Premium ouvre toutes les fonctions sans limite quotidienne, pour avancer sans frein vers le NCLC 7.', '/app/plans');
  end if;
end $$;
revoke execute on function private.engage_inbox(uuid, text, text) from public, anon, authenticated;

create or replace function public.engage_messages_claim(p_limit integer DEFAULT 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare cfg jsonb := private.engage_cfg(); res jsonb := '[]'::jsonb; u record; p jsonb; loc time; kind text; email_ok boolean; push_ok boolean;
        n int; lastm timestamptz; idle_days int; msg jsonb; claimed int := 0; meth text; ev bigint; chan_email boolean; chan_push boolean; cs jsonb;
        active_days int := coalesce((cfg->>'reminder_active_days')::int, 30); per_day int := coalesce((cfg->>'engage_max_per_day')::int, 2);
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
    if kind is null and u.pref_email and idle_days <= active_days and loc between '10:00' and '19:59'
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
        kind := 'msg_upgrade'; chan_email := u.pref_email and n = 0; chan_push := u.pref_push;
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
    end if;
  end loop;
  return res;
end $$;
revoke execute on function public.engage_messages_claim(integer) from public, anon, authenticated;
grant execute on function public.engage_messages_claim(integer) to service_role;
