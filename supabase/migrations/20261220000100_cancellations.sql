-- 2026-12-20 Cancellations you can see and act on.
--  1. private.cancel_state(user, live_only): 'autopay_off' = a paid subscription that will not renew (auto-pay turned off, access
--     until ends_at) or 'cancelled' = the paid subscription ended and the learner is not paying again; with when it happened.
--  2. admin_users: `cancel` on every row, filters autopay_off / cancelled / cancelled_any, and typing "cancelled" or "auto-pay off" in
--     the search box finds them.
--  3. engage_messages_claim: warm e-mail + push to people who turned auto-pay off (from day 1, every 3 days, at most 3, while they
--     still have access) and to people whose subscription ended (days 1, 7 and 21). Respects e-mail/push preferences.
--     Also fixes engage_messages_claim never sending anything since 19 Dec: its variable `kind` clashed with the column
--     engage_events.kind ("column reference is ambiguous"), so every 15-minute run failed. `#variable_conflict use_column` fixes it.
--  4. admin_cancellations: everyone with auto-pay off or cancelled, with their reason when they gave one and the messages sent.

update private.engage_config set rules = rules || jsonb_build_object('cancel_every_days', 3, 'cancel_max', 3, 'cancel_ended_days', jsonb_build_array(1, 7, 21));

create or replace function private.cancel_state(p_user uuid, p_live_only boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  with subs as (
    select s.* from public.billing_subscriptions s
     where s.user_id = p_user and (s.livemode or not coalesce(p_live_only, true))
  ), live as (
    select * from subs where status in ('active', 'trialing', 'past_due') order by created_at desc limit 1
  ), last_ended as (
    select * from subs where status in ('canceled', 'incomplete_expired', 'unpaid') and coalesce(ended_at, canceled_at) is not null
     order by coalesce(ended_at, canceled_at) desc limit 1
  )
  select case
    when exists (select 1 from live where cancel_at_period_end or (cancel_at is not null and ended_at is null)) then
      (select jsonb_build_object('state', 'autopay_off', 'sub', l.stripe_subscription_id, 'plan', l.plan_id, 'live', l.livemode,
                                 'at', coalesce(l.canceled_at, l.updated_at), 'ends_at', coalesce(l.cancel_at, l.current_period_end)) from live l)
    when not exists (select 1 from live) and exists (select 1 from last_ended) then
      (select jsonb_build_object('state', 'cancelled', 'sub', e.stripe_subscription_id, 'plan', e.plan_id, 'live', e.livemode,
                                 'at', coalesce(e.ended_at, e.canceled_at), 'turned_off_at', e.canceled_at) from last_ended e)
  end
$$;
revoke execute on function private.cancel_state(uuid, boolean) from public, anon, authenticated;

create or replace function public.admin_users(p_q text, p_filter text, p_sort text, p_dir text, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare q text := nullif(trim(coalesce(p_q, '')), ''); flt text := coalesce(p_filter, 'all'); lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_offset, 0), 0);
        res jsonb; total int;
begin
  perform private.admin_require('users.view');
  -- typing "cancelled" / "auto-pay off" in the search box finds those people (no need to know the filter)
  if q is not null and lower(q) ~ '^(cancel|cancelled|canceled|cancellation|cancellations|churn|churned)$' then flt := 'cancelled_any'; q := null;
  elsif q is not null and lower(q) ~ '^(auto ?-?pay|auto ?-?pay off|auto ?-?renew|auto ?-?renew off|renewal off|not renewing)$' then flt := 'autopay_off'; q := null;
  end if;
  with base as (
    select p.id, p.display_name as name, u.email::text as email, p.role::text as role,
           coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as avatar,
           u.created_at, u.last_sign_in_at,
           private.account_status(p.id) as status, private.plan_status(p.id) as plan,
           coalesce(ls.secs, 0) as secs, coalesce(ls.sessions, 0) as sessions, ls.last_active,
           coalesce(pr.exams, 0) as exams,
           (select max(coalesce(e.expires_at, 'infinity'::timestamptz)) from public.billing_entitlements e where e.user_id = p.id and e.status = 'active' and e.revoked_at is null) as expiry,
           dv.app,
           (select count(*) from public.push_subscriptions ps where ps.user_id = p.id)::int as push,
           private.cancel_state(p.id, false) as cancel
      from public.profiles p join auth.users u on u.id = p.id
      left join lateral (select sum(s.active_seconds) secs, count(*) sessions, max(s.last_beat_at) last_active from public.learning_sessions s where s.user_id = p.id) ls on true
      left join lateral (select count(*) exams from public.practice_results r where r.user_id = p.id and r.kind in ('exam', 'diagnostic')) pr on true
      left join lateral (select case when count(*) = 0 then null else jsonb_build_object(
                                  'installed', bool_or(d.installed), 'devices', count(*),
                                  'os', (array_agg(d.os order by d.last_seen desc))[1], 'model', (array_agg(d.model order by d.last_seen desc))[1], 'browser', (array_agg(d.browser order by d.last_seen desc))[1]) end app
                           from public.user_devices d where d.user_id = p.id) dv on true
     where (q is null or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.id::text = q)
  ), f as (
    select * from base b where case flt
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
      when 'autopay_off' then b.cancel->>'state' = 'autopay_off'
      when 'cancelled' then b.cancel->>'state' = 'cancelled'
      when 'cancelled_any' then b.cancel is not null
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
       and case flt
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
         when 'autopay_off' then private.cancel_state(p.id, false)->>'state' = 'autopay_off'
         when 'cancelled' then private.cancel_state(p.id, false)->>'state' = 'cancelled'
         when 'cancelled_any' then private.cancel_state(p.id, false) is not null
         else true end) c;
  return jsonb_build_object('total', total, 'rows', res);
end $$;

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

create or replace function public.admin_cancellations() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(x order by (x->>'at') desc nulls last) from (
    select jsonb_build_object('user_id', pr.id, 'name', pr.display_name, 'email', private.user_email(pr.id),
             'plan_now', private.plan_status(pr.id), 'cancel', cs,
             'at', cs->>'at', 'reason', (select jsonb_build_object('reason', f.reason, 'details', f.details) from public.cancel_feedback f where f.user_id = pr.id order by f.created_at desc limit 1),
             'messages', (select count(*) from public.engage_events e where e.user_id = pr.id and e.kind = 'msg_cancel'),
             'paid', (select coalesce(sum(p.amount - coalesce(p.amount_refunded, 0)), 0) from public.billing_payments p where p.user_id = pr.id and p.status = 'succeeded')) x
      from public.profiles pr cross join lateral (select private.cancel_state(pr.id, false) cs) c
     where c.cs is not null) t), '[]'::jsonb);
end $$;
revoke execute on function public.admin_cancellations() from public, anon;
grant execute on function public.admin_cancellations() to authenticated;
revoke execute on function public.engage_messages_claim(int) from public, anon, authenticated;
grant execute on function public.engage_messages_claim(int) to service_role;
