-- Parlé 7 · Duolingo-style daily streak, beginner course module, streak reminders (email + web push).
-- Rules mirror apps/web/lib/engage/duo-streak.ts: any completed practice on a local day keeps the streak; freezes (start 1,
-- +1 every 7 streak days, max 2) cover missed days automatically; otherwise the streak restarts at the next practice.

-- 1. the beginner course counts as a module
create or replace function private.known_module(m text) returns text
language sql immutable set search_path = '' as $$
  select case when m in ('home','plan','writing','speaking','listening','reading','pronunciation','mock','diagnostic','genome','opinion',
                         'story','duels','squad','ghost','tools','streak','results','topics','profile','notifications','premium','basics')
              then m else 'other' end
$$;

-- 2. streak state (written only by the trigger below)
create table public.streaks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  current int not null default 0 check (current >= 0),
  longest int not null default 0 check (longest >= 0),
  last_day date,
  freezes int not null default 1 check (freezes between 0 and 2),
  frozen_days date[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.streaks enable row level security;
create policy "streaks: own or staff read" on public.streaks for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.streaks from anon, authenticated;

create or replace function private.tz_of(uid uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce((select p.timezone from public.profiles p where p.id = uid and exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p.timezone)), 'America/Toronto')
$$;

create or replace function private.streak_touch(uid uuid, at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare d date := (at at time zone private.tz_of(uid))::date; s public.streaks%rowtype; cur int; fr int; fd date[]; missed int;
begin
  insert into public.streaks (user_id) values (uid) on conflict (user_id) do nothing;
  select * into s from public.streaks where user_id = uid for update;
  if s.last_day is not null and d <= s.last_day then return; end if;
  cur := s.current; fr := s.freezes; fd := s.frozen_days;
  if s.last_day is null then cur := 1;
  else
    missed := d - s.last_day - 1;
    if missed <= 0 then cur := cur + 1;
    elsif missed <= fr then
      fr := fr - missed;
      fd := fd || array(select (s.last_day + g) from generate_series(1, missed) g);
      cur := cur + 1;
    else cur := 1;
    end if;
  end if;
  if cur > 0 and cur % 7 = 0 and fr < 2 then fr := fr + 1; end if;
  update public.streaks set current = cur, longest = greatest(longest, cur), last_day = d, freezes = fr,
    frozen_days = coalesce(fd[greatest(1, coalesce(array_length(fd, 1), 0) - 59):], '{}'), updated_at = now()
   where user_id = uid;
end $$;

create or replace function private.streak_on_practice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.completed then perform private.streak_touch(new.user_id, new.created_at); end if;
  return new;
end $$;
create trigger practice_results_streak after insert on public.practice_results for each row execute function private.streak_on_practice();

-- backfill from practice already recorded (oldest first)
do $$
declare r record;
begin
  for r in select user_id, created_at from public.practice_results where completed order by created_at loop
    perform private.streak_touch(r.user_id, r.created_at);
  end loop;
end $$;

/** Learner: streak state + practised local days (last 50 days). The app turns this into the view with the same TS rules. */
create or replace function public.streak_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tz text; s public.streaks%rowtype;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  tz := private.tz_of(uid);
  select * into s from public.streaks where user_id = uid;
  return jsonb_build_object(
    'tz', tz,
    'today', (now() at time zone tz)::date,
    'state', jsonb_build_object('current', coalesce(s.current, 0), 'longest', coalesce(s.longest, 0), 'last_day', s.last_day,
                                'freezes', coalesce(s.freezes, 1), 'frozen_days', coalesce(to_jsonb(s.frozen_days), '[]'::jsonb)),
    'days', coalesce((select jsonb_agg(distinct (r.created_at at time zone tz)::date) from public.practice_results r
                       where r.user_id = uid and r.completed and r.created_at > now() - interval '50 days'), '[]'::jsonb));
end $$;

-- 3. beginner course progress (lessons completed, from the practice records; works across devices).
-- Each completion is its own row (ref basics:<lesson>:<stamp>) so repeating a lesson still counts for the streak.
create or replace function public.basics_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(x.lesson, jsonb_build_object('score', x.score, 'correct', x.correct, 'total', x.total, 'at', x.created_at, 'times', x.times)), '{}'::jsonb)
    from (select split_part(r.ref, ':', 2) as lesson, max(r.score) as score,
                 max(r.correct) as correct, max(r.total) as total, min(r.created_at) as created_at, count(*) as times
            from public.practice_results r
           where r.user_id = auth.uid() and r.module = 'basics' and r.completed and r.ref like 'basics:%'
           group by 1) x
   where x.lesson ~ '^(u[1-9]l[1-9]|final)$'
$$;

-- 4. web push subscriptions (one per browser / phone)
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 10 and 60),
  created_at timestamptz not null default now(),
  last_ok timestamptz,
  failures int not null default 0
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions: own read" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.push_subscriptions from anon, authenticated;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values (uid, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = uid, p256dh = excluded.p256dh, auth = excluded.auth, failures = 0;
end $$;

create or replace function public.push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- 5. reminder preferences
create table public.reminder_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  remind_at time not null default '19:00',
  email boolean not null default true,
  push boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.reminder_prefs enable row level security;
create policy "reminder_prefs: own read" on public.reminder_prefs for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.reminder_prefs from anon, authenticated;

create or replace function public.reminder_prefs_get() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', coalesce(p.enabled, true), 'remind_at', to_char(coalesce(p.remind_at, '19:00'::time), 'HH24:MI'),
                            'email', coalesce(p.email, true), 'push', coalesce(p.push, true),
                            'push_devices', (select count(*) from public.push_subscriptions s where s.user_id = auth.uid()))
    from (select 1) one left join public.reminder_prefs p on p.user_id = auth.uid()
$$;

create or replace function public.reminder_prefs_set(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t time;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  t := coalesce(nullif(p->>'remind_at', '')::time, '19:00');
  if t < '06:00' or t > '22:00' then raise exception 'validation' using errcode = '22023'; end if;
  insert into public.reminder_prefs (user_id, enabled, remind_at, email, push)
  values (uid, coalesce((p->>'enabled')::boolean, true), t, coalesce((p->>'email')::boolean, true), coalesce((p->>'push')::boolean, true))
  on conflict (user_id) do update set enabled = excluded.enabled, remind_at = excluded.remind_at, email = excluded.email, push = excluded.push, updated_at = now();
  return public.reminder_prefs_get();
end $$;

-- 6. reminder outbox: at most one of each kind per learner per local day
create table public.streak_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('practice', 'at_risk')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  result jsonb,
  unique (user_id, day, kind)
);
alter table public.streak_reminders enable row level security;
create policy "streak_reminders: staff read" on public.streak_reminders for select to authenticated using ((select public.is_staff()));
revoke insert, update, delete, truncate on public.streak_reminders from anon, authenticated;

/**
 * Server (every 15 min): who should get a reminder right now, in their own time zone. Never after they practised today,
 * never before 06:00 or after 23:00 local, at most one "practice" (at their reminder time) and one "at_risk" (21:30) per day.
 */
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
      -- an at-risk nudge within 90 min of the practice reminder would be one too many
      and not (d.kind = 'at_risk' and exists (select 1 from public.streak_reminders x where x.user_id = d.user_id and x.day = d.ld and x.kind = 'practice' and x.created_at > now() - interval '90 minutes'))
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

create or replace function public.streak_reminder_done(p_id uuid, p_result jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.streak_reminders set sent_at = now(), result = p_result where id = p_id
$$;

create or replace function public.push_result(p_id uuid, p_ok boolean, p_gone boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_gone then delete from public.push_subscriptions where id = p_id;
  elsif p_ok then update public.push_subscriptions set last_ok = now(), failures = 0 where id = p_id;
  else update public.push_subscriptions set failures = failures + 1 where id = p_id;
       delete from public.push_subscriptions where id = p_id and failures >= 5;
  end if;
end $$;

-- 7. server secrets kept in Vault (never leave the database except to the server's service role)
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'p7_cron_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'p7_cron_key', 'pg_cron → /api/streak/remind');
  end if;
end $$;

create or replace function public.cron_key_ok(k text) returns boolean
language sql stable security definer set search_path = '' as $$
  select k is not null and char_length(k) = 64 and k = (select decrypted_secret from vault.decrypted_secrets where name = 'p7_cron_key')
$$;

create or replace function public.push_vapid_get() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'p7_vapid'
$$;

create or replace function public.push_vapid_set(v text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from vault.secrets where name = 'p7_vapid') then
    perform vault.create_secret(v, 'p7_vapid', 'Web Push VAPID key pair (JWK)');
  end if;
  return (select decrypted_secret from vault.decrypted_secrets where name = 'p7_vapid');
end $$;

-- 8. grants
revoke execute on function public.streak_reminders_claim(int), public.streak_reminder_done(uuid, jsonb), public.push_result(uuid, boolean, boolean),
  public.cron_key_ok(text), public.push_vapid_get(), public.push_vapid_set(text) from public, anon, authenticated;
grant execute on function public.streak_reminders_claim(int), public.streak_reminder_done(uuid, jsonb), public.push_result(uuid, boolean, boolean),
  public.cron_key_ok(text), public.push_vapid_get(), public.push_vapid_set(text) to service_role;
revoke execute on function public.streak_me(), public.basics_progress(), public.reminder_prefs_get(), public.reminder_prefs_set(jsonb),
  public.push_subscribe(text, text, text), public.push_unsubscribe(text) from public, anon;
grant execute on function public.streak_me(), public.basics_progress(), public.reminder_prefs_get(), public.reminder_prefs_set(jsonb),
  public.push_subscribe(text, text, text), public.push_unsubscribe(text) to authenticated;

-- 9. every 15 minutes: ask the app to send whatever reminders are due (the request carries the Vault key)
create extension if not exists pg_net with schema extensions;
select cron.unschedule('streak-reminders') where exists (select 1 from cron.job where jobname = 'streak-reminders');
select cron.schedule('streak-reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://www.parle7.com/api/streak/remind',
    headers := jsonb_build_object('content-type', 'application/json', 'x-p7-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'p7_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000)
$job$);
