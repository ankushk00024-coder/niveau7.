-- 2026-12-16 Home-screen app: which devices a learner uses and whether Parlé 7 is on their home screen.
--  1. user_devices: one row per browser (random id kept on the device), its kind (os / browser / phone-tablet-desktop) and
--     whether Parlé 7 was opened from the home screen (or the browser said "installed"). No user agent string, no IP.
--  2. device_ping(): the app reports this browser once per app session (signed-in learner only, validated, ≤ 20 devices).
--  3. install_reminders: one reminder (push + e-mail) a week after joining when no device has the app; claimed by the
--     15-minute reminder cron route, at 10:00–19:59 in the learner's time zone, once ever.
--  4. admin_user_devices() (users.view) + admin_users gains `app` and the filters "app" / "no_app".

-- 1.
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_key uuid not null,
  os text not null check (os in ('ios','ipados','android','mac','windows','linux','chromeos','other')),
  browser text not null check (browser in ('safari','chrome','edge','firefox','samsung','opera','inapp','other')),
  form text not null check (form in ('phone','tablet','desktop')),
  method text not null check (method ~ '^[a-z0-9_]{2,24}$'),
  browser_version int check (browser_version between 1 and 999),
  -- Android phone/tablet model when the browser shares it (e.g. "Pixel 8", "SM-S918B"); iPhone and computers never do
  model text check (model is null or model ~ '^[A-Za-z0-9 ._()+-]{1,60}$'),
  installed boolean not null default false,
  installed_at timestamptz,
  opens int not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  unique (user_id, device_key)
);
create index if not exists user_devices_user on public.user_devices (user_id, last_seen desc);
alter table public.user_devices enable row level security;
drop policy if exists "user_devices: own read" on public.user_devices;
create policy "user_devices: own read" on public.user_devices for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.user_devices from anon, authenticated;

-- 2.
create or replace function public.device_ping(p_key uuid, p_os text, p_browser text, p_form text, p_method text, p_version int, p_installed boolean, p_model text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); m text := nullif(btrim(coalesce(p_model, '')), '');
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if m is not null and m !~ '^[A-Za-z0-9 ._()+-]{1,60}$' then m := null; end if;
  if p_key is null or p_os is null or p_browser is null or p_form is null
     or p_os not in ('ios','ipados','android','mac','windows','linux','chromeos','other')
     or p_browser not in ('safari','chrome','edge','firefox','samsung','opera','inapp','other')
     or p_form not in ('phone','tablet','desktop') or coalesce(p_method, '') !~ '^[a-z0-9_]{2,24}$'
     or (p_version is not null and (p_version < 1 or p_version > 999)) then
    raise exception 'validation' using errcode = '22023';
  end if;
  insert into public.user_devices as d (user_id, device_key, os, browser, form, method, browser_version, model, installed, installed_at)
  values (uid, p_key, p_os, p_browser, p_form, p_method, p_version, m, coalesce(p_installed, false), case when p_installed then now() end)
  on conflict (user_id, device_key) do update set
    os = excluded.os, browser = excluded.browser, form = excluded.form, method = excluded.method, browser_version = excluded.browser_version,
    model = coalesce(excluded.model, d.model),
    installed = d.installed or excluded.installed,
    installed_at = coalesce(d.installed_at, excluded.installed_at),
    opens = least(d.opens + 1, 1000000), last_seen = now();
  -- keep the 20 most recent browsers (installed ones first)
  delete from public.user_devices x where x.user_id = uid and x.id not in (
    select y.id from public.user_devices y where y.user_id = uid order by y.installed desc, y.last_seen desc limit 20);
end $$;

-- 3.
create table if not exists public.install_reminders (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  sent_at timestamptz not null default now(),
  result jsonb
);
alter table public.install_reminders enable row level security;
revoke all on public.install_reminders from anon, authenticated;

-- Learners due their one "add Parlé 7 to your home screen" reminder: joined ≥ 7 days ago, used the app in a browser that can
-- install it, no device has it yet, never reminded, 10:00–19:59 their time, account not blocked. Claiming marks them.
create or replace function public.install_reminders_claim(p_limit int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  with cand as (
    select p.id as user_id, p.display_name, p.ui_locale, au.email, coalesce(pref.email, true) as email_ok,
           (select d.method from public.user_devices d where d.user_id = p.id order by d.last_seen desc limit 1) as method
      from public.profiles p
      join auth.users au on au.id = p.id
      left join public.reminder_prefs pref on pref.user_id = p.id
     where p.role::text = 'learner'
       and au.created_at <= now() - interval '7 days'
       and exists (select 1 from public.user_devices d where d.user_id = p.id)
       and not exists (select 1 from public.user_devices d where d.user_id = p.id and d.installed)
       and not exists (select 1 from public.install_reminders r where r.user_id = p.id)
       and not private.account_blocked(p.id)
       and (now() at time zone private.tz_of(p.id))::time between '10:00' and '19:59'
  ), keep as (
    select * from cand where method is not null and method <> 'none'
     limit greatest(1, least(coalesce(p_limit, 200), 1000))
  ), mark as (
    insert into public.install_reminders (user_id) select user_id from keep on conflict (user_id) do nothing returning user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('user_id', k.user_id, 'email', case when k.email_ok then k.email end, 'name', k.display_name,
                                               'locale', k.ui_locale, 'method', k.method)), '[]'::jsonb)
    into res from keep k join mark m on m.user_id = k.user_id;
  return res;
end $$;

create or replace function public.install_reminder_done(p_user uuid, p_result jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.install_reminders set result = p_result where user_id = p_user;
$$;

-- 4.
create or replace function public.admin_user_devices(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return jsonb_build_object(
    'devices', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'os', d.os, 'browser', d.browser, 'form', d.form, 'method', d.method,
                  'browser_version', d.browser_version, 'model', d.model, 'installed', d.installed, 'installed_at', d.installed_at, 'opens', d.opens,
                  'first_seen', d.first_seen, 'last_seen', d.last_seen) order by d.installed desc, d.last_seen desc)
               from public.user_devices d where d.user_id = p_user), '[]'::jsonb),
    'reminded_at', (select r.sent_at from public.install_reminders r where r.user_id = p_user),
    'push_devices', (select count(*) from public.push_subscriptions s where s.user_id = p_user));
end $$;

-- admin_users: `app` (has the home-screen app? latest device) + filters "app" / "no_app"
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
           dv.app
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
         else true end) c;
  return jsonb_build_object('total', total, 'rows', res);
end $$;

revoke execute on function public.install_reminders_claim(int), public.install_reminder_done(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.install_reminders_claim(int), public.install_reminder_done(uuid, jsonb) to service_role;
revoke execute on function public.device_ping(uuid, text, text, text, text, int, boolean, text), public.admin_user_devices(uuid) from public, anon;
grant execute on function public.device_ping(uuid, text, text, text, text, int, boolean, text), public.admin_user_devices(uuid) to authenticated;
