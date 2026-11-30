-- Parlé 7 · Admin Control Center (2/2)
-- Everything an administrator does goes through SECURITY DEFINER functions that check the caller's role and permission,
-- write an append-only audit row and never trust ids/roles/status sent by the browser. Tables have RLS; admins read
-- through the functions below. Learning time comes from server-clamped heartbeats (no idle time, no keystrokes).

-- ── staff roles & permissions ───────────────────────────────────────────────────────────────────
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('super_admin','admin','support','content_editor','examiner') from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('super_admin','admin','content_editor') from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('super_admin','admin') from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_examiner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('examiner','admin','super_admin') from public.profiles p where p.id = (select auth.uid())), false)
$$;

create or replace function private.role_perms(r text) returns text[]
language sql immutable as $$
  select case r
    when 'super_admin' then array['users.view','users.activity','users.manage','users.delete','premium.grant','premium.revoke','subs.view',
                                  'subs.finance','analytics.view','analytics.export','audit.view','admins.manage','settings.manage','notifications.view']
    when 'admin' then array['users.view','users.activity','users.manage','premium.grant','premium.revoke','subs.view','subs.finance',
                            'analytics.view','analytics.export','notifications.view']
    when 'support' then array['users.view','users.activity','subs.view','notifications.view']
    else array[]::text[] end
$$;
create or replace function private.role_rank(r text) returns int
language sql immutable as $$ select case r when 'super_admin' then 3 when 'admin' then 2 when 'support' then 1 else 0 end $$;

-- ── account suspensions / deactivations ─────────────────────────────────────────────────────────
create table public.account_suspensions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('suspension', 'deactivation')),
  reason text not null check (char_length(reason) between 3 and 500),
  notes text check (notes is null or char_length(notes) <= 2000),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  lifted_at timestamptz,
  lifted_by uuid references public.profiles(id) on delete set null,
  lift_reason text,
  check (ends_at is null or ends_at > starts_at)
);
create index account_suspensions_user on public.account_suspensions (user_id, starts_at desc);
create index account_suspensions_active on public.account_suspensions (user_id) where lifted_at is null;
alter table public.account_suspensions enable row level security;
create policy "suspensions: staff read" on public.account_suspensions for select to authenticated using ((select public.is_staff()));
revoke insert, update, delete, truncate on public.account_suspensions from anon, authenticated;

create or replace function private.active_block(p_user uuid) returns public.account_suspensions
language sql stable security definer set search_path = public, pg_temp as $$
  select s.* from public.account_suspensions s
   where s.user_id = p_user and s.lifted_at is null and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now())
   order by (s.kind = 'deactivation') desc, s.ends_at desc nulls first limit 1
$$;
create or replace function private.account_blocked(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.account_suspensions s where s.user_id = p_user and s.lifted_at is null
                 and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now()))
$$;

/** What the signed-in learner may know about their own account block (the app shows it and stops). */
create or replace function public.account_state() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); b public.account_suspensions;
begin
  if uid is null then return jsonb_build_object('blocked', false); end if;
  b := private.active_block(uid);
  if b.id is null then return jsonb_build_object('blocked', false); end if;
  return jsonb_build_object('blocked', true, 'kind', b.kind, 'ends_at', b.ends_at, 'reason', b.reason);
end $$;

/** Policy helper (public so RLS can call it as the signed-in user). */
create or replace function public.is_blocked() returns boolean
language sql stable security definer set search_path = public, private, pg_temp as $$ select private.account_blocked((select auth.uid())) $$;
revoke execute on function public.is_blocked() from anon;
grant execute on function public.is_blocked() to authenticated;

-- the learner's own writes stop while blocked (backend enforcement, not just the UI)
create policy "profiles: blocked accounts can't write" on public.profiles as restrictive for update to authenticated
  using (not (select public.is_blocked()));
create policy "goals: blocked accounts can't insert" on public.goals as restrictive for insert to authenticated
  with check (not (select public.is_blocked()));
create policy "goals: blocked accounts can't update" on public.goals as restrictive for update to authenticated
  using (not (select public.is_blocked()));
create policy "squad stats: blocked can't insert" on public.squad_member_stats as restrictive for insert to authenticated
  with check (not (select public.is_blocked()));
create policy "squad stats: blocked can't update" on public.squad_member_stats as restrictive for update to authenticated
  using (not (select public.is_blocked()));

-- AI, translation, trials and squads refuse blocked accounts
create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return false; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60 when 'pronunciation' then 15
                     when 'content' then case when public.is_editor() then 200 else 0 end else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;

-- ── learning activity tracking ──────────────────────────────────────────────────────────────────
create or replace function private.known_module(m text) returns text
language sql immutable as $$
  select case when m in ('home','plan','writing','speaking','listening','reading','pronunciation','mock','diagnostic','genome','opinion',
                         'story','duels','squad','ghost','tools','streak','results','topics','profile','notifications','premium')
              then m else 'other' end
$$;

create table public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  module text not null check (module ~ '^[a-z_]{2,24}$'),
  day date not null,
  started_at timestamptz not null default now(),
  last_beat_at timestamptz not null default now(),
  active_seconds int not null default 0 check (active_seconds between 0 and 86400),
  beats int not null default 0
);
create index learning_sessions_user on public.learning_sessions (user_id, last_beat_at desc);
create index learning_sessions_day on public.learning_sessions (day, user_id);
alter table public.learning_sessions enable row level security;
create policy "learning_sessions: own or staff read" on public.learning_sessions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.learning_sessions from anon, authenticated;

create table public.app_opens (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  opened_at timestamptz not null default now(),
  via text not null default 'open' check (via in ('sign_in', 'open'))
);
create index app_opens_user on public.app_opens (user_id, opened_at desc);
alter table public.app_opens enable row level security;
create policy "app_opens: staff read" on public.app_opens for select to authenticated using ((select public.is_staff()));
revoke insert, update, delete, truncate on public.app_opens from anon, authenticated;

create table public.practice_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('practice', 'exam', 'diagnostic')),
  module text not null check (module ~ '^[a-z_]{2,24}$'),
  skill text check (skill in ('listening', 'reading', 'writing', 'speaking')),
  exam text check (exam is null or exam ~ '^[A-Z_]{3,20}$'),
  score numeric(4,1) check (score is null or score between 0 and 12),
  correct int check (correct is null or correct >= 0),
  total int check (total is null or total between 0 and 500),
  duration_s int check (duration_s is null or duration_s between 0 and 21600),
  completed boolean not null default true,
  ref text check (ref is null or char_length(ref) <= 80),
  created_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index practice_results_user on public.practice_results (user_id, created_at desc);
create index practice_results_created on public.practice_results (created_at);
alter table public.practice_results enable row level security;
create policy "practice_results: own or staff read" on public.practice_results for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.practice_results from anon, authenticated;

-- learner model mirror (written only through learner_levels_sync)
create policy "level_estimates: no direct writes" on public.level_estimates as restrictive for insert to authenticated with check (false);

/** One heartbeat (every ~15 s while the learner is really active). Seconds are clamped to wall-clock time since the last beat. */
create or replace function public.activity_beat(p_module text, p_seconds int) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); m text := private.known_module(coalesce(p_module, 'other')); s int := least(greatest(coalesce(p_seconds, 0), 0), 60);
        r public.learning_sessions; tz text; d date; add int; today_s int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if s = 0 or private.account_blocked(uid) then return; end if;
  select coalesce(nullif(p.timezone, ''), 'America/Toronto') into tz from public.profiles p where p.id = uid;
  begin d := (now() at time zone tz)::date; exception when others then d := (now() at time zone 'America/Toronto')::date; end;
  select * into r from public.learning_sessions where user_id = uid order by last_beat_at desc limit 1 for update;
  if found and r.module = m and r.day = d and r.last_beat_at > now() - interval '3 minutes' then
    if r.last_beat_at > now() - interval '8 seconds' then return; end if;
    add := least(s, ceil(extract(epoch from now() - r.last_beat_at))::int + 2);
    update public.learning_sessions set active_seconds = least(86400, active_seconds + add), beats = beats + 1, last_beat_at = now() where id = r.id;
  else
    if found and r.last_beat_at > now() - interval '8 seconds' then return; end if;
    insert into public.learning_sessions (user_id, module, day, started_at, last_beat_at, active_seconds, beats)
    values (uid, m, d, now() - make_interval(secs => s), now(), s, 1);
  end if;
  -- unusual activity: more than 14 hours in one day (once per user per day)
  select coalesce(sum(active_seconds), 0) into today_s from public.learning_sessions where user_id = uid and day = d;
  if today_s > 14 * 3600 then
    perform private.admin_notify('unusual_activity', uid, 'Unusual activity', 'More than 14 hours of activity in one day.', jsonb_build_object('day', d), 'unusual:' || uid || ':' || d);
  end if;
end $$;

create or replace function public.app_open(p_via text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  -- at most one row per 30 minutes (refreshes and tabs don't inflate the count)
  if exists (select 1 from public.app_opens where user_id = uid and opened_at > now() - interval '30 minutes') then return; end if;
  insert into public.app_opens (user_id, via) values (uid, case when p_via = 'sign_in' then 'sign_in' else 'open' end);
end $$;

/** A finished practice / exam / diagnostic (scores only — never the learner's answers). */
create or replace function public.practice_record(p jsonb) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); k text := p->>'kind'; sk text := p->>'skill'; n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return; end if;
  if k not in ('practice', 'exam', 'diagnostic') then raise exception 'validation' using errcode = '22023'; end if;
  select count(*) into n from public.practice_results where user_id = uid and created_at > now() - interval '1 day';
  if n >= 400 then return; end if;
  insert into public.practice_results (user_id, kind, module, skill, exam, score, correct, total, duration_s, completed, ref)
  values (uid, k, private.known_module(coalesce(p->>'module', 'other')),
          case when sk in ('listening', 'reading', 'writing', 'speaking') then sk end,
          case when (p->>'exam') ~ '^[A-Z_]{3,20}$' then p->>'exam' end,
          case when (p->>'score') ~ '^[0-9]+(\.[0-9]+)?$' and (p->>'score')::numeric between 0 and 12 then round((p->>'score')::numeric, 1) end,
          case when (p->>'correct') ~ '^[0-9]{1,4}$' then (p->>'correct')::int end,
          case when (p->>'total') ~ '^[0-9]{1,3}$' and (p->>'total')::int <= 500 then (p->>'total')::int end,
          case when (p->>'duration_s') ~ '^[0-9]{1,5}$' and (p->>'duration_s')::int <= 21600 then (p->>'duration_s')::int end,
          coalesce((p->>'completed') <> 'false', true),
          left(p->>'ref', 80))
  on conflict (user_id, ref) do nothing;
end $$;

/** Mirrors the learner's current level estimates (and keeps a history point when a level moves). */
create or replace function public.learner_levels_sync(p jsonb) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); e jsonb; sk text; mean numeric; sd numeric; src text; prev numeric;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 4 then return; end if;
  for e in select * from jsonb_array_elements(p) loop
    sk := e->>'skill';
    continue when sk not in ('listening', 'reading', 'writing', 'speaking');
    begin mean := (e->>'nclc_mean')::numeric; sd := coalesce((e->>'nclc_sd')::numeric, 1); exception when others then continue; end;
    continue when mean is null or mean < 0 or mean > 12 or sd < 0 or sd > 6;
    src := case when e->>'source' in ('diagnostic', 'rolling', 'mock', 'self_report', 'placement') then e->>'source' else 'rolling' end;
    select nclc_mean into prev from public.level_estimates where user_id = uid and skill::text = sk;
    insert into public.level_estimates (user_id, skill, nclc_mean, nclc_sd, p_at_target, source, updated_at)
    values (uid, sk::public.skill, round(mean, 2), round(sd, 2), coalesce((e->>'p_at_target')::numeric, 0), src, now())
    on conflict (user_id, skill) do update set nclc_mean = excluded.nclc_mean, nclc_sd = excluded.nclc_sd,
      p_at_target = excluded.p_at_target, source = excluded.source, updated_at = now();
    if prev is null or abs(prev - mean) >= 0.05 then
      insert into public.level_history (user_id, skill, nclc_mean, nclc_sd, at) values (uid, sk::public.skill, round(mean, 2), round(sd, 2), now());
    end if;
  end loop;
end $$;

-- ── append-only admin audit log ─────────────────────────────────────────────────────────────────
create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid,
  admin_email text,
  admin_role text,
  action text not null check (action ~ '^[a-z_.]{3,60}$'),
  target_user_id uuid,
  target_email text,
  before jsonb,
  after jsonb,
  reason text,
  ref text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_created on public.admin_audit_logs (created_at desc);
create index admin_audit_admin on public.admin_audit_logs (admin_id, created_at desc);
create index admin_audit_target on public.admin_audit_logs (target_user_id, created_at desc);
create index admin_audit_action on public.admin_audit_logs (action, created_at desc);
alter table public.admin_audit_logs enable row level security;
create policy "audit: super admins read all, admins their own" on public.admin_audit_logs for select to authenticated
  using ((select public.app_role()) = 'super_admin' or admin_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.admin_audit_logs from anon, authenticated;

create or replace function private.audit_guard() returns trigger
language plpgsql as $$
begin
  -- the only permitted change is the redaction step of a permanent account deletion
  if tg_op = 'UPDATE' and current_setting('parle7.audit_redact', true) = 'on' then
    if new.id = old.id and new.action = old.action and new.admin_id is not distinct from old.admin_id and new.created_at = old.created_at
       and new.before is not distinct from old.before and new.after is not distinct from old.after and new.reason is not distinct from old.reason then
      return new;
    end if;
  end if;
  raise exception 'audit log is append-only' using errcode = '42501';
end $$;
create trigger admin_audit_append_only before update or delete on public.admin_audit_logs for each row execute function private.audit_guard();
create trigger admin_audit_no_truncate before truncate on public.admin_audit_logs for each statement execute function private.audit_guard();

create or replace function private.user_email(p_user uuid) returns text
language sql stable security definer set search_path = auth, pg_temp as $$ select email::text from auth.users where id = p_user $$;

create or replace function private.audit(p_action text, p_target uuid, p_before jsonb, p_after jsonb, p_reason text, p_ref text default null) returns bigint
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); hdr jsonb; id_ bigint;
begin
  begin hdr := current_setting('request.headers', true)::jsonb; exception when others then hdr := null; end;
  insert into public.admin_audit_logs (admin_id, admin_email, admin_role, action, target_user_id, target_email, before, after, reason, ref, meta)
  values (uid, private.user_email(uid), (select role::text from public.profiles where id = uid), p_action, p_target, private.user_email(p_target),
          p_before, p_after, left(p_reason, 1000), left(p_ref, 120),
          jsonb_strip_nulls(jsonb_build_object('ip', left(coalesce(hdr->>'x-forwarded-for', hdr->>'x-real-ip'), 80), 'ua', left(hdr->>'user-agent', 200))))
  returning id into id_;
  return id_;
end $$;

/** The caller's admin role; raises unless they hold `p_perm`. Blocked staff lose access too. */
create or replace function private.admin_require(p_perm text) returns text
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); r text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select role::text into r from public.profiles where id = uid;
  if r is null or not (p_perm = any (private.role_perms(r))) or private.account_blocked(uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return r;
end $$;

/** Sensitive actions: at most `p_max` of the same action per admin per minute. */
create or replace function private.admin_rate(p_action text, p_max int) returns void
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.admin_audit_logs where admin_id = auth.uid() and action = p_action and created_at > now() - interval '1 minute') >= p_max then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
end $$;

-- ── admin notifications ─────────────────────────────────────────────────────────────────────────
create table public.admin_notifications (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity')),
  user_id uuid references public.profiles(id) on delete set null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  dedupe text unique,
  created_at timestamptz not null default now()
);
create index admin_notifications_created on public.admin_notifications (created_at desc);
create table public.admin_notification_reads (
  admin_id uuid not null references public.profiles(id) on delete cascade,
  notification_id bigint not null references public.admin_notifications(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (admin_id, notification_id)
);
create table public.admin_notification_prefs (
  admin_id uuid primary key references public.profiles(id) on delete cascade,
  kinds text[] not null default array['registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity'],
  updated_at timestamptz not null default now()
);
alter table public.admin_notifications enable row level security;
alter table public.admin_notification_reads enable row level security;
alter table public.admin_notification_prefs enable row level security;
create policy "admin notifications: admins read" on public.admin_notifications for select to authenticated
  using ((select public.app_role()) in ('super_admin', 'admin', 'support'));
create policy "admin notification reads: own" on public.admin_notification_reads for select to authenticated using (admin_id = (select auth.uid()));
create policy "admin notification prefs: own" on public.admin_notification_prefs for select to authenticated using (admin_id = (select auth.uid()));
revoke insert, update, delete, truncate on public.admin_notifications, public.admin_notification_reads, public.admin_notification_prefs from anon, authenticated;

create or replace function private.admin_notify(p_kind text, p_user uuid, p_title text, p_body text, p_data jsonb, p_dedupe text) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.admin_notifications (kind, user_id, title, body, data, dedupe) values (p_kind, p_user, p_title, p_body, coalesce(p_data, '{}'::jsonb), p_dedupe)
  on conflict (dedupe) do nothing
$$;

create or replace function private.on_profile_created() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_notify('registration', new.id, 'New registration', coalesce(nullif(new.display_name, ''), private.user_email(new.id)), '{}'::jsonb, 'reg:' || new.id);
  return new;
end $$;
create trigger profiles_admin_notify after insert on public.profiles for each row execute function private.on_profile_created();

create or replace function private.on_subscription_change() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.user_id is null then return new; end if;
  if new.status in ('active', 'trialing') and (tg_op = 'INSERT' or old.status not in ('active', 'trialing')) then
    perform private.admin_notify('purchase', new.user_id, 'New Premium subscription', private.user_email(new.user_id),
      jsonb_build_object('subscription', new.stripe_subscription_id, 'livemode', new.livemode), 'purchase:' || new.stripe_subscription_id);
  end if;
  if tg_op = 'UPDATE' and ((new.cancel_at_period_end and not old.cancel_at_period_end) or (new.status = 'canceled' and old.status <> 'canceled')) then
    perform private.admin_notify('cancellation', new.user_id, 'Subscription cancelled', private.user_email(new.user_id),
      jsonb_build_object('subscription', new.stripe_subscription_id, 'ends', coalesce(new.ended_at, new.current_period_end)), 'cancel:' || new.stripe_subscription_id || ':' || new.status || ':' || new.cancel_at_period_end);
  end if;
  return new;
end $$;
create trigger billing_subscriptions_admin_notify after insert or update on public.billing_subscriptions for each row execute function private.on_subscription_change();

create or replace function private.on_payment_change() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if new.user_id is not null and new.status = 'failed' and (tg_op = 'INSERT' or old.status <> 'failed') then
    perform private.admin_notify('payment_failed', new.user_id, 'Payment failed', private.user_email(new.user_id),
      jsonb_build_object('amount', new.amount, 'currency', new.currency, 'reason', new.failure_reason), 'payfail:' || new.id);
  end if;
  return new;
end $$;
create trigger billing_payments_admin_notify after insert or update on public.billing_payments for each row execute function private.on_payment_change();

-- ── complimentary Premium (kept apart from Stripe: entitlement_type = 'manual', no payment, no invoice) ─────
alter table public.billing_entitlements
  add column if not exists granted_by uuid references public.profiles(id) on delete set null,
  add column if not exists grant_reason text,
  add column if not exists revoked_by uuid references public.profiles(id) on delete set null;

/** Summary row now says where access comes from: 'stripe' (paid) or 'manual' (complimentary). B2B/guarantee rows are never overwritten. */
create or replace function private.billing_refresh_summary(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; renew boolean := false; src text;
begin
  select e.* into g from public.billing_entitlements e
   where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.starts_at <= now()
     and (e.expires_at is null or e.expires_at > now())
   order by (e.entitlement_type <> 'manual') desc, e.expires_at desc nulls first limit 1;
  if found then
    src := case when g.entitlement_type = 'manual' then 'manual' else 'stripe' end;
    if g.source_subscription_id is not null then
      select s.status in ('active', 'trialing') and not s.cancel_at_period_end and not s.collection_paused into renew
        from public.billing_subscriptions s where s.id = g.source_subscription_id;
    end if;
    insert into public.entitlements as x (user_id, tier, source, product_id, expires_at, will_renew, updated_at)
    values (p_user, 'premium', src, g.product_id, g.expires_at, coalesce(renew, false), now())
    on conflict (user_id) do update set tier = 'premium', source = excluded.source, product_id = excluded.product_id,
      expires_at = excluded.expires_at, will_renew = excluded.will_renew, updated_at = now()
    where x.source is null or x.source in ('stripe', 'manual') or x.tier = 'free'
       or (x.expires_at is not null and x.expires_at < now());
  else
    update public.entitlements set tier = 'free', will_renew = false, updated_at = now()
     where user_id = p_user and source in ('stripe', 'manual') and tier <> 'free';
  end if;
end $$;

/** Access = an active grant (paid or complimentary) or a B2B / guarantee summary. Manual summaries alone no longer count. */
create or replace function private.billing_has_access(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now()))
      or exists (select 1 from public.entitlements x where x.user_id = p_user and x.tier <> 'free'
                   and coalesce(x.source, '') in ('b2b', 'guarantee') and (x.expires_at is null or x.expires_at > now())) $$;

-- financial records outlive a deleted account (anonymised: the user link becomes null)
do $$
declare t text;
begin
  foreach t in array array['billing_subscriptions', 'billing_invoices', 'billing_payments', 'billing_refunds', 'billing_disputes'] loop
    execute format('alter table public.%I alter column user_id drop not null', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_user_id_fkey');
    execute format('alter table public.%I add constraint %I foreign key (user_id) references public.profiles(id) on delete set null', t, t || '_user_id_fkey');
  end loop;
end $$;

-- ── read API for the admin console ──────────────────────────────────────────────────────────────

create or replace function public.admin_me() returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare uid uuid := auth.uid(); r text; u auth.users;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select role::text into r from public.profiles where id = uid;
  select * into u from auth.users where id = uid;
  return jsonb_build_object(
    'id', uid, 'role', r, 'perms', to_jsonb(private.role_perms(r)), 'blocked', private.account_blocked(uid),
    'email', u.email, 'name', (select display_name from public.profiles where id = uid),
    'avatar', coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
    'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
    'recent', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'target_email', a.target_email, 'target_user_id', a.target_user_id,
                 'reason', a.reason, 'created_at', a.created_at) order by a.created_at desc)
               from (select * from public.admin_audit_logs where admin_id = uid order by created_at desc limit 15) a), '[]'::jsonb));
end $$;

-- status helpers used by the lists
create or replace function private.account_status(p_user uuid) returns text
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce((select case b.kind when 'deactivation' then 'deactivated' else 'suspended' end from private.active_block(p_user) b where b.id is not null), 'active')
$$;
create or replace function private.plan_status(p_user uuid) returns text
language sql stable security definer set search_path = public, private, pg_temp as $$
  select case
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.entitlement_type <> 'manual'
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())) then 'premium_paid'
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.entitlement_type = 'manual'
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())) then 'premium_comp'
    when private.billing_has_access(p_user) then 'premium_other'
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user) then 'expired'
    else 'free' end
$$;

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
           (select max(coalesce(e.expires_at, 'infinity'::timestamptz)) from public.billing_entitlements e where e.user_id = p.id and e.status = 'active' and e.revoked_at is null) as expiry
      from public.profiles p join auth.users u on u.id = p.id
      left join lateral (select sum(s.active_seconds) secs, count(*) sessions, max(s.last_beat_at) last_active from public.learning_sessions s where s.user_id = p.id) ls on true
      left join lateral (select count(*) exams from public.practice_results r where r.user_id = p.id and r.kind in ('exam', 'diagnostic')) pr on true
     where (q is null or p.display_name ilike '%' || q || '%' or u.email ilike '%' || q || '%' or p.id::text = q)
  ), f as (
    select * from base b where case coalesce(p_filter, 'all')
      when 'free' then b.plan in ('free', 'expired')
      when 'premium' then b.plan like 'premium%'
      when 'active' then b.last_active > now() - interval '7 days'
      when 'inactive' then b.last_active is null or b.last_active < now() - interval '14 days'
      when 'suspended' then b.status <> 'active'
      when 'recent' then b.created_at > now() - interval '7 days'
      when 'expired' then b.plan = 'expired'
      when 'staff' then b.role in ('super_admin', 'admin', 'support', 'content_editor', 'examiner')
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
         when 'active' then exists (select 1 from public.learning_sessions s where s.user_id = p.id and s.last_beat_at > now() - interval '7 days')
         when 'inactive' then not exists (select 1 from public.learning_sessions s where s.user_id = p.id and s.last_beat_at > now() - interval '14 days')
         when 'suspended' then private.account_blocked(p.id)
         when 'recent' then u.created_at > now() - interval '7 days'
         when 'expired' then private.plan_status(p.id) = 'expired'
         when 'staff' then p.role in ('super_admin', 'admin', 'support', 'content_editor', 'examiner')
         else true end) c;
  return jsonb_build_object('total', total, 'rows', res);
end $$;

create or replace function public.admin_find_user(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare q text := nullif(trim(coalesce(p_q, '')), '');
begin
  perform private.admin_require('users.view');
  if q is null or char_length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select p.id, p.display_name as name, u.email, private.account_status(p.id) as status, private.plan_status(p.id) as plan,
           coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as avatar
      from public.profiles p join auth.users u on u.id = p.id
     where lower(u.email) = lower(q) or u.email ilike q || '%' or p.display_name ilike '%' || q || '%' or p.id::text = q
     order by (lower(u.email) = lower(q)) desc, u.created_at desc limit 8) x), '[]'::jsonb);
end $$;

create or replace function public.admin_user_detail(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare u auth.users; p public.profiles; r text; tz text; fin boolean;
begin
  r := private.admin_require('users.view');
  fin := 'subs.finance' = any (private.role_perms(r));
  select * into u from auth.users where id = p_user;
  select * into p from public.profiles where id = p_user;
  if p.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  tz := coalesce(nullif(p.timezone, ''), 'America/Toronto');
  return jsonb_build_object(
    'profile', jsonb_build_object('id', p.id, 'name', p.display_name, 'email', u.email, 'role', p.role, 'l1', p.l1, 'country', p.country, 'province', p.province,
       'timezone', tz, 'ui_locale', p.ui_locale, 'birth_year', p.birth_year, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
       'email_confirmed_at', u.email_confirmed_at, 'provider', u.raw_app_meta_data->>'provider', 'providers', u.raw_app_meta_data->'providers',
       'avatar', coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'),
       'consents', jsonb_build_object('voice', p.consent_voice, 'research', p.consent_research, 'marketing', p.consent_marketing)),
    'status', private.account_status(p_user),
    'plan', private.plan_status(p_user),
    'block', (select to_jsonb(b) from private.active_block(p_user) b where b.id is not null),
    'last_active', (select max(last_beat_at) from public.learning_sessions where user_id = p_user),
    'goals', coalesce((select jsonb_agg(to_jsonb(g) order by g.is_active desc, g.created_at desc) from public.goals g where g.user_id = p_user), '[]'::jsonb),
    'levels', coalesce((select jsonb_agg(to_jsonb(l)) from public.level_estimates l where l.user_id = p_user), '[]'::jsonb),
    'level_history', coalesce((select jsonb_agg(jsonb_build_object('skill', h.skill, 'mean', h.nclc_mean, 'at', h.at) order by h.at) from public.level_history h where h.user_id = p_user), '[]'::jsonb),
    'opens', jsonb_build_object(
       'last_30d', (select count(*) from public.app_opens o where o.user_id = p_user and o.opened_at > now() - interval '30 days'),
       'sign_ins_30d', (select count(*) from public.app_opens o where o.user_id = p_user and o.via = 'sign_in' and o.opened_at > now() - interval '30 days'),
       'days_30d', (select count(distinct (o.opened_at at time zone tz)::date) from public.app_opens o where o.user_id = p_user and o.opened_at > now() - interval '30 days')),
    'entitlement', (select to_jsonb(x) from public.entitlements x where x.user_id = p_user),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.entitlement_type, 'product_id', e.product_id, 'status', e.status, 'starts_at', e.starts_at,
                  'expires_at', e.expires_at, 'revoked_at', e.revoked_at, 'revoke_reason', e.revoke_reason, 'created_at', e.created_at, 'reason', e.grant_reason,
                  'granted_by', private.user_email(e.granted_by), 'revoked_by', private.user_email(e.revoked_by),
                  'active', e.status = 'active' and e.revoked_at is null and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())) order by e.created_at desc)
               from public.billing_entitlements e where e.user_id = p_user), '[]'::jsonb),
    'subscriptions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'stripe_subscription_id', s.stripe_subscription_id, 'stripe_customer_id', s.stripe_customer_id,
                  'plan_id', s.plan_id, 'status', s.status, 'currency', s.currency, 'interval', s.billing_interval, 'current_period_start', s.current_period_start,
                  'current_period_end', s.current_period_end, 'cancel_at_period_end', s.cancel_at_period_end, 'canceled_at', s.canceled_at, 'ended_at', s.ended_at,
                  'livemode', s.livemode, 'created_at', s.created_at) order by s.created_at desc) from public.billing_subscriptions s where s.user_id = p_user), '[]'::jsonb),
    'payments', case when fin then coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'amount', x.amount, 'refunded', x.amount_refunded, 'currency', x.currency,
                  'status', x.status, 'type', x.payment_type, 'paid_at', x.paid_at, 'created_at', x.created_at, 'failure', x.failure_reason, 'disputed', x.disputed,
                  'invoice', x.stripe_invoice_id, 'livemode', x.livemode) order by x.created_at desc) from public.billing_payments x where x.user_id = p_user), '[]'::jsonb) else null end,
    'refunds', case when fin then coalesce((select jsonb_agg(jsonb_build_object('amount', f.amount, 'currency', f.currency, 'status', f.status, 'reason', f.reason, 'created_at', f.created_at) order by f.created_at desc)
                  from public.billing_refunds f where f.user_id = p_user), '[]'::jsonb) else null end,
    'customer_id', (select c.stripe_customer_id from public.billing_customers c where c.user_id = p_user order by c.created_at desc limit 1),
    'suspensions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'reason', s.reason, 'notes', s.notes, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
                  'created_at', s.created_at, 'created_by', private.user_email(s.created_by), 'lifted_at', s.lifted_at, 'lifted_by', private.user_email(s.lifted_by),
                  'lift_reason', s.lift_reason) order by s.created_at desc) from public.account_suspensions s where s.user_id = p_user), '[]'::jsonb),
    'audit', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'admin_email', a.admin_email, 'reason', a.reason, 'created_at', a.created_at) order by a.created_at desc)
               from (select * from public.admin_audit_logs where target_user_id = p_user order by created_at desc limit 50) a), '[]'::jsonb),
    'squad', (select jsonb_build_object('name', q.name, 'members', (select count(*) from public.squad_members m2 where m2.squad_id = q.id), 'owner', q.owner_id = p_user)
               from public.squad_members m join public.squads q on q.id = m.squad_id where m.user_id = p_user limit 1),
    'translations', (select n from public.translation_uses where user_id = p_user)
  );
end $$;

/** Learning sessions + practice results of one learner in a window (default: last 30 days), in the learner's own time zone. */
create or replace function public.admin_user_activity(p_user uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare tz text; f date; t date;
begin
  perform private.admin_require('users.activity');
  select coalesce(nullif(timezone, ''), 'America/Toronto') into tz from public.profiles where id = p_user;
  if tz is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  t := coalesce(p_to, (now() at time zone tz)::date);
  f := greatest(coalesce(p_from, t - 29), t - 400);
  return jsonb_build_object(
    'tz', tz, 'from', f, 'to', t, 'today', (now() at time zone tz)::date,
    'sessions', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'module', s.module, 'day', s.day, 'started_at', s.started_at, 'ended_at', s.last_beat_at,
                  'seconds', s.active_seconds) order by s.started_at desc)
                 from (select * from public.learning_sessions where user_id = p_user and day between f and t order by started_at desc limit 1500) s), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'seconds', d.secs, 'sessions', d.n) order by d.day)
                 from (select day, sum(active_seconds) secs, count(*) n from public.learning_sessions where user_id = p_user and day > t - 400 group by day) d), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'module', r.module, 'skill', r.skill, 'exam', r.exam, 'score', r.score,
                  'correct', r.correct, 'total', r.total, 'duration_s', r.duration_s, 'completed', r.completed, 'at', r.created_at,
                  'day', (r.created_at at time zone tz)::date) order by r.created_at desc)
                 from (select * from public.practice_results where user_id = p_user order by created_at desc limit 1000) r), '[]'::jsonb),
    'totals', (select jsonb_build_object('seconds', coalesce(sum(active_seconds), 0), 'sessions', count(*), 'first', min(started_at), 'last', max(last_beat_at))
                 from public.learning_sessions where user_id = p_user)
  );
end $$;

/** Platform overview for a date window. Money is in minor units; test-mode payments are reported separately. */
create or replace function public.admin_overview(p_from date, p_to date, p_tz text) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare tz text := coalesce(nullif(p_tz, ''), 'America/Toronto'); t date; f date; today date; total_users int; prem int; res jsonb;
begin
  perform private.admin_require('analytics.view');
  begin today := (now() at time zone tz)::date; exception when others then tz := 'America/Toronto'; today := (now() at time zone tz)::date; end;
  t := least(coalesce(p_to, today), today); f := greatest(coalesce(p_from, t - 29), t - 400);
  select count(*) into total_users from public.profiles;
  select count(*) into prem from public.profiles p where private.billing_has_access(p.id);
  with days as (select generate_series(f, t, interval '1 day')::date d),
  reg as (select (u.created_at at time zone tz)::date d, count(*) n from auth.users u join public.profiles p on p.id = u.id group by 1),
  act as (select day d, count(distinct user_id) n, sum(active_seconds) secs from public.learning_sessions where day between f and t group by 1),
  rev as (select (coalesce(paid_at, created_at) at time zone tz)::date d, sum(amount - coalesce(amount_refunded, 0)) filter (where livemode) live,
                 sum(amount - coalesce(amount_refunded, 0)) filter (where not livemode) test
            from public.billing_payments where status = 'succeeded' group by 1),
  ex as (select (created_at at time zone tz)::date d, count(*) n from public.practice_results where kind in ('exam', 'diagnostic') group by 1),
  conv as (select (created_at at time zone tz)::date d, count(*) n from public.billing_subscriptions where status not in ('incomplete', 'incomplete_expired') group by 1)
  select jsonb_agg(jsonb_build_object('day', days.d, 'registrations', coalesce(reg.n, 0), 'active', coalesce(act.n, 0), 'minutes', round(coalesce(act.secs, 0) / 60.0, 1),
           'revenue', coalesce(rev.live, 0), 'revenue_test', coalesce(rev.test, 0), 'exams', coalesce(ex.n, 0), 'new_paid', coalesce(conv.n, 0)) order by days.d)
    into res from days left join reg on reg.d = days.d left join act on act.d = days.d left join rev on rev.d = days.d left join ex on ex.d = days.d left join conv on conv.d = days.d;
  return jsonb_build_object(
    'from', f, 'to', t, 'tz', tz, 'series', coalesce(res, '[]'::jsonb),
    'users', jsonb_build_object(
      'total', total_users,
      'dau', (select count(distinct user_id) from public.learning_sessions where day = today),
      'wau', (select count(distinct user_id) from public.learning_sessions where day > today - 7),
      'mau', (select count(distinct user_id) from public.learning_sessions where day > today - 30),
      'active_in_range', (select count(distinct user_id) from public.learning_sessions where day between f and t),
      'new_today', (select count(*) from auth.users u join public.profiles p on p.id = u.id where (u.created_at at time zone tz)::date = today),
      'new_week', (select count(*) from auth.users u join public.profiles p on p.id = u.id where (u.created_at at time zone tz)::date > today - 7),
      'new_in_range', (select count(*) from auth.users u join public.profiles p on p.id = u.id where (u.created_at at time zone tz)::date between f and t),
      'premium', prem, 'free', total_users - prem,
      'paid', (select count(distinct user_id) from public.billing_subscriptions where status in ('active', 'trialing', 'past_due')),
      'complimentary', (select count(distinct user_id) from public.billing_entitlements where entitlement_type = 'manual' and status = 'active' and revoked_at is null
                          and starts_at <= now() and (expires_at is null or expires_at > now())),
      'suspended', (select count(distinct user_id) from public.account_suspensions where kind = 'suspension' and lifted_at is null and starts_at <= now() and (ends_at is null or ends_at > now())),
      'deactivated', (select count(distinct user_id) from public.account_suspensions where kind = 'deactivation' and lifted_at is null and starts_at <= now() and (ends_at is null or ends_at > now())),
      'deleted', (select count(*) from public.admin_audit_logs where action = 'account.delete') + (select count(*) from public.deletion_requests where completed_at is not null)),
    'revenue', jsonb_build_object(
      'currency', coalesce((select currency from public.billing_payments where status = 'succeeded' order by created_at desc limit 1), 'cad'),
      'in_range', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from public.billing_payments where status = 'succeeded' and livemode
                     and (coalesce(paid_at, created_at) at time zone tz)::date between f and t),
      'in_range_test', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from public.billing_payments where status = 'succeeded' and not livemode
                     and (coalesce(paid_at, created_at) at time zone tz)::date between f and t),
      'all_time', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from public.billing_payments where status = 'succeeded' and livemode),
      'all_time_test', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from public.billing_payments where status = 'succeeded' and not livemode),
      'mrr', (select coalesce(sum(lp.amount), 0) from public.billing_subscriptions s
                cross join lateral (select x.amount from public.billing_payments x where x.stripe_subscription_id = s.stripe_subscription_id and x.status = 'succeeded'
                                     order by x.created_at desc limit 1) lp
               where s.status in ('active', 'trialing', 'past_due') and s.livemode),
      'mrr_test', (select coalesce(sum(lp.amount), 0) from public.billing_subscriptions s
                cross join lateral (select x.amount from public.billing_payments x where x.stripe_subscription_id = s.stripe_subscription_id and x.status = 'succeeded'
                                     order by x.created_at desc limit 1) lp
               where s.status in ('active', 'trialing', 'past_due') and not s.livemode),
      'cancellations', (select count(*) from public.billing_subscriptions where (canceled_at at time zone tz)::date between f and t
                          or (cancel_at_period_end and (updated_at at time zone tz)::date between f and t)),
      'failed_payments', (select count(*) from public.billing_payments where status = 'failed' and (created_at at time zone tz)::date between f and t),
      'ever_paid', (select count(distinct user_id) from public.billing_payments where status = 'succeeded')),
    'learning', jsonb_build_object(
      'seconds_all', (select coalesce(sum(active_seconds), 0) from public.learning_sessions),
      'seconds_range', (select coalesce(sum(active_seconds), 0) from public.learning_sessions where day between f and t),
      'sessions_range', (select count(*) from public.learning_sessions where day between f and t),
      'practice_range', (select count(*) from public.practice_results where (created_at at time zone tz)::date between f and t),
      'exams_range', (select count(*) from public.practice_results where kind in ('exam', 'diagnostic') and (created_at at time zone tz)::date between f and t),
      'exams_all', (select count(*) from public.practice_results where kind in ('exam', 'diagnostic')),
      'avg_exam_score', (select round(avg(score), 2) from public.practice_results where kind in ('exam', 'diagnostic') and score is not null and (created_at at time zone tz)::date between f and t),
      'modules', coalesce((select jsonb_agg(jsonb_build_object('module', m.module, 'seconds', m.secs, 'users', m.users, 'sessions', m.n) order by m.secs desc)
                   from (select module, sum(active_seconds) secs, count(distinct user_id) users, count(*) n from public.learning_sessions where day between f and t group by 1) m), '[]'::jsonb),
      'activities', coalesce((select jsonb_agg(jsonb_build_object('module', a.module, 'kind', a.kind, 'n', a.n) order by a.n desc)
                   from (select module, kind, count(*) n from public.practice_results where (created_at at time zone tz)::date between f and t group by 1, 2 limit 20) a), '[]'::jsonb),
      'retention_7d', (select case when count(*) = 0 then null else round(100.0 * count(*) filter (where exists (
                         select 1 from public.learning_sessions s where s.user_id = u.id and s.day > today - 7)) / count(*), 1) end
                       from auth.users u join public.profiles p on p.id = u.id where u.created_at < now() - interval '7 days'))
  );
end $$;

create or replace function public.admin_learning(p_from date, p_to date, p_tz text) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare tz text := coalesce(nullif(p_tz, ''), 'America/Toronto'); t date; f date; today date;
begin
  perform private.admin_require('analytics.view');
  begin today := (now() at time zone tz)::date; exception when others then tz := 'America/Toronto'; today := (now() at time zone tz)::date; end;
  t := least(coalesce(p_to, today), today); f := greatest(coalesce(p_from, t - 29), t - 400);
  return jsonb_build_object(
    'from', f, 'to', t,
    'series', coalesce((select jsonb_agg(jsonb_build_object('day', d.d, 'learners', coalesce(a.n, 0), 'minutes', round(coalesce(a.secs, 0) / 60.0, 1),
                 'sessions', coalesce(a.sessions, 0), 'completions', coalesce(c.n, 0), 'exams', coalesce(c.ex, 0), 'avg_score', c.score) order by d.d)
               from (select generate_series(f, t, interval '1 day')::date d) d
               left join (select day, count(distinct user_id) n, sum(active_seconds) secs, count(*) sessions from public.learning_sessions where day between f and t group by 1) a on a.day = d.d
               left join (select (created_at at time zone tz)::date as day, count(*) n, count(*) filter (where kind in ('exam', 'diagnostic')) ex,
                                 round(avg(score) filter (where kind in ('exam', 'diagnostic')), 2) score
                            from public.practice_results group by 1) c on c.day = d.d), '[]'::jsonb),
    'modules', coalesce((select jsonb_agg(jsonb_build_object('module', m.module, 'seconds', m.secs, 'learners', m.users, 'sessions', m.n,
                  'completions', coalesce(c.n, 0), 'avg_score', c.score) order by m.secs desc)
               from (select module, sum(active_seconds) secs, count(distinct user_id) users, count(*) n from public.learning_sessions where day between f and t group by 1) m
               left join (select module, count(*) n, round(avg(score), 2) score from public.practice_results where (created_at at time zone tz)::date between f and t group by 1) c
                 on c.module = m.module), '[]'::jsonb),
    'completions', coalesce((select jsonb_agg(jsonb_build_object('module', c.module, 'kind', c.kind, 'n', c.n, 'done', c.done) order by c.n desc)
               from (select module, kind, count(*) n, count(*) filter (where completed) done from public.practice_results
                      where (created_at at time zone tz)::date between f and t group by 1, 2) c), '[]'::jsonb),
    'totals', jsonb_build_object(
      'seconds', (select coalesce(sum(active_seconds), 0) from public.learning_sessions where day between f and t),
      'sessions', (select count(*) from public.learning_sessions where day between f and t),
      'learners', (select count(distinct user_id) from public.learning_sessions where day between f and t),
      'dau', (select count(distinct user_id) from public.learning_sessions where day = today),
      'wau', (select count(distinct user_id) from public.learning_sessions where day > today - 7),
      'mau', (select count(distinct user_id) from public.learning_sessions where day > today - 30)),
    'streaks', (with d as (select distinct user_id, day from public.learning_sessions where day > today - 400),
                g as (select user_id, day, day - (row_number() over (partition by user_id order by day))::int grp from d),
                runs as (select user_id, count(*) len, max(day) last_day from g group by user_id, grp),
                cur as (select user_id, max(len) filter (where last_day >= today - 1) cur, max(len) best from runs group by user_id)
                select jsonb_build_object('learners', count(*), 'with_streak', count(*) filter (where cur >= 2), 'avg_current', round(avg(coalesce(cur, 0)), 1),
                         'best', coalesce(max(best), 0), 'buckets', jsonb_build_object('1', count(*) filter (where coalesce(cur, 0) <= 1),
                         '2-6', count(*) filter (where cur between 2 and 6), '7-29', count(*) filter (where cur between 7 and 29), '30+', count(*) filter (where cur >= 30)))
                  from cur),
    'cohorts', coalesce((select jsonb_agg(jsonb_build_object('week', c.wk, 'size', c.size, 'w1', c.w1, 'w2', c.w2, 'w4', c.w4) order by c.wk)
               from (select date_trunc('week', u.created_at at time zone tz)::date wk, count(*) size,
                            count(*) filter (where exists (select 1 from public.learning_sessions s where s.user_id = u.id and s.day between (u.created_at at time zone tz)::date + 7 and (u.created_at at time zone tz)::date + 13)) w1,
                            count(*) filter (where exists (select 1 from public.learning_sessions s where s.user_id = u.id and s.day between (u.created_at at time zone tz)::date + 14 and (u.created_at at time zone tz)::date + 20)) w2,
                            count(*) filter (where exists (select 1 from public.learning_sessions s where s.user_id = u.id and s.day between (u.created_at at time zone tz)::date + 28 and (u.created_at at time zone tz)::date + 34)) w4
                       from auth.users u join public.profiles p on p.id = u.id where u.created_at > now() - interval '12 weeks' group by 1) c), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_exams(p_from date, p_to date, p_tz text) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare tz text := coalesce(nullif(p_tz, ''), 'America/Toronto'); t date; f date; today date;
begin
  perform private.admin_require('analytics.view');
  begin today := (now() at time zone tz)::date; exception when others then tz := 'America/Toronto'; today := (now() at time zone tz)::date; end;
  t := least(coalesce(p_to, today), today); f := greatest(coalesce(p_from, t - 29), t - 400);
  return jsonb_build_object(
    'from', f, 'to', t,
    'goals', coalesce((select jsonb_agg(jsonb_build_object('exam', g.exam, 'goal', g.goal, 'n', g.n) order by g.n desc)
               from (select exam::text, goal::text, count(*) n from public.goals where is_active group by 1, 2) g), '[]'::jsonb),
    'exam_months', coalesce((select jsonb_agg(jsonb_build_object('month', m.mo, 'n', m.n) order by m.mo)
               from (select to_char(exam_date, 'YYYY-MM') mo, count(*) n from public.goals where is_active and exam_date is not null group by 1) m), '[]'::jsonb),
    'by_module', coalesce((select jsonb_agg(jsonb_build_object('module', x.module, 'kind', x.kind, 'skill', x.skill, 'n', x.n, 'avg', x.avg, 'best', x.best) order by x.n desc)
               from (select module, kind, skill, count(*) n, round(avg(score), 2) avg, max(score) best from public.practice_results
                      where kind in ('exam', 'diagnostic') and (created_at at time zone tz)::date between f and t group by 1, 2, 3) x), '[]'::jsonb),
    'series', coalesce((select jsonb_agg(jsonb_build_object('day', d.d, 'attempts', coalesce(x.n, 0), 'learners', coalesce(x.u, 0), 'avg', x.avg) order by d.d)
               from (select generate_series(f, t, interval '1 day')::date d) d
               left join (select (created_at at time zone tz)::date as day, count(*) n, count(distinct user_id) u, round(avg(score), 2) avg from public.practice_results
                           where kind in ('exam', 'diagnostic') group by 1) x on x.day = d.d), '[]'::jsonb),
    'prep_seconds', (select coalesce(sum(active_seconds), 0) from public.learning_sessions where module in ('mock', 'diagnostic', 'ghost') and day between f and t),
    'totals', jsonb_build_object('attempts', (select count(*) from public.practice_results where kind in ('exam', 'diagnostic') and (created_at at time zone tz)::date between f and t),
       'learners', (select count(distinct user_id) from public.practice_results where kind in ('exam', 'diagnostic') and (created_at at time zone tz)::date between f and t),
       'avg', (select round(avg(score), 2) from public.practice_results where kind in ('exam', 'diagnostic') and (created_at at time zone tz)::date between f and t))
  );
end $$;

create or replace function public.admin_subscriptions(p_status text, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
declare r text; fin boolean; lim int := least(greatest(coalesce(p_limit, 25), 1), 100); off int := greatest(coalesce(p_offset, 0), 0);
begin
  r := private.admin_require('subs.view');
  fin := 'subs.finance' = any (private.role_perms(r));
  return jsonb_build_object(
    'stats', jsonb_build_object(
      'paying', (select count(distinct user_id) from public.billing_subscriptions where status in ('active', 'trialing', 'past_due')),
      'paying_live', (select count(distinct user_id) from public.billing_subscriptions where status in ('active', 'trialing', 'past_due') and livemode),
      'complimentary', (select count(distinct user_id) from public.billing_entitlements where entitlement_type = 'manual' and status = 'active' and revoked_at is null
                          and starts_at <= now() and (expires_at is null or expires_at > now())),
      'active', (select count(*) from public.billing_subscriptions where status in ('active', 'trialing')),
      'past_due', (select count(*) from public.billing_subscriptions where status = 'past_due'),
      'cancelling', (select count(*) from public.billing_subscriptions where status in ('active', 'trialing') and cancel_at_period_end),
      'cancelled', (select count(*) from public.billing_subscriptions where status = 'canceled'),
      'expired', (select count(*) from public.billing_entitlements where status = 'expired' or (status = 'active' and expires_at is not null and expires_at < now())),
      'failed_payments_30d', (select count(*) from public.billing_payments where status = 'failed' and created_at > now() - interval '30 days'),
      'mrr', case when fin then (select coalesce(sum(lp.amount), 0) from public.billing_subscriptions s
                cross join lateral (select x.amount from public.billing_payments x where x.stripe_subscription_id = s.stripe_subscription_id and x.status = 'succeeded'
                                     order by x.created_at desc limit 1) lp where s.status in ('active', 'trialing', 'past_due') and s.livemode) end,
      'mrr_test', case when fin then (select coalesce(sum(lp.amount), 0) from public.billing_subscriptions s
                cross join lateral (select x.amount from public.billing_payments x where x.stripe_subscription_id = s.stripe_subscription_id and x.status = 'succeeded'
                                     order by x.created_at desc limit 1) lp where s.status in ('active', 'trialing', 'past_due') and not s.livemode) end,
      'users', (select count(*) from public.profiles),
      'ever_paid', (select count(distinct user_id) from public.billing_payments where status = 'succeeded'),
      'by_plan', case when fin then coalesce((select jsonb_agg(jsonb_build_object('plan', x.plan_id, 'subs', x.n, 'revenue', x.rev, 'livemode', x.livemode))
                   from (select s.plan_id, s.livemode, count(distinct s.id) n,
                                (select coalesce(sum(p.amount - coalesce(p.amount_refunded, 0)), 0) from public.billing_payments p where p.plan_id = s.plan_id and p.status = 'succeeded' and p.livemode = s.livemode) rev
                           from public.billing_subscriptions s group by 1, 2) x), '[]'::jsonb) end),
    'rows', coalesce((select jsonb_agg(x) from (
        select 'stripe' as source, s.id, s.user_id, private.user_email(s.user_id) as email, s.plan_id, s.status, s.current_period_end as ends_at,
               s.cancel_at_period_end, s.created_at, s.livemode, s.stripe_subscription_id as ref, s.stripe_customer_id as customer, null::text as reason
          from public.billing_subscriptions s
         where coalesce(p_status, 'all') in ('all', 'paid') or (p_status = 'cancelled' and (s.status = 'canceled' or s.cancel_at_period_end))
               or (p_status = 'failed' and s.status in ('past_due', 'unpaid', 'incomplete'))
        union all
        select 'complimentary', e.id, e.user_id, private.user_email(e.user_id), e.product_id,
               case when e.revoked_at is not null then 'revoked' when e.expires_at is not null and e.expires_at < now() then 'expired'
                    when e.starts_at > now() then 'scheduled' else 'active' end,
               e.expires_at, false, e.created_at, true, e.id::text, null, e.grant_reason
          from public.billing_entitlements e
         where e.entitlement_type = 'manual' and coalesce(p_status, 'all') in ('all', 'complimentary')
        order by created_at desc limit lim offset off) x), '[]'::jsonb),
    'expiring', coalesce((select jsonb_agg(x) from (
        select 'stripe' as source, s.user_id, private.user_email(s.user_id) as email, s.current_period_end as ends_at from public.billing_subscriptions s
         where s.status in ('active', 'trialing') and s.cancel_at_period_end and s.current_period_end between now() and now() + interval '7 days'
        union all
        select 'complimentary', e.user_id, private.user_email(e.user_id), e.expires_at from public.billing_entitlements e
         where e.entitlement_type = 'manual' and e.status = 'active' and e.revoked_at is null and e.expires_at between now() and now() + interval '7 days'
        order by ends_at limit 50) x), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_audit_list(p_admin uuid, p_user uuid, p_action text, p_from timestamptz, p_to timestamptz, p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare r text; lim int := least(greatest(coalesce(p_limit, 50), 1), 200); off int := greatest(coalesce(p_offset, 0), 0);
begin
  r := private.admin_require('users.view');
  return jsonb_build_object(
    'total', (select count(*) from public.admin_audit_logs a where (r = 'super_admin' or a.admin_id = auth.uid())
                and (p_admin is null or a.admin_id = p_admin) and (p_user is null or a.target_user_id = p_user)
                and (p_action is null or a.action like p_action || '%') and (p_from is null or a.created_at >= p_from) and (p_to is null or a.created_at < p_to)),
    'rows', coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from (
        select * from public.admin_audit_logs a where (r = 'super_admin' or a.admin_id = auth.uid())
           and (p_admin is null or a.admin_id = p_admin) and (p_user is null or a.target_user_id = p_user)
           and (p_action is null or a.action like p_action || '%') and (p_from is null or a.created_at >= p_from) and (p_to is null or a.created_at < p_to)
         order by a.created_at desc limit lim offset off) a), '[]'::jsonb),
    'admins', coalesce((select jsonb_agg(distinct jsonb_build_object('id', a.admin_id, 'email', a.admin_email)) from public.admin_audit_logs a
                          where r = 'super_admin' or a.admin_id = auth.uid()), '[]'::jsonb)
  );
end $$;

create or replace function public.admin_staff_list() returns jsonb
language plpgsql stable security definer set search_path = public, private, auth, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(x order by x.rank desc, x.created_at) from (
    select p.id, p.display_name as name, u.email, p.role::text as role, private.role_rank(p.role::text) as rank, u.created_at, u.last_sign_in_at,
           coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as avatar, private.account_status(p.id) as status,
           (select max(created_at) from public.admin_audit_logs a where a.admin_id = p.id) as last_action
      from public.profiles p join auth.users u on u.id = p.id where p.role in ('super_admin', 'admin', 'support', 'content_editor', 'examiner')) x), '[]'::jsonb);
end $$;

-- ── write API (each: permission → validation → change → audit) ─────────────────────────────────

create or replace function private.guard_target(p_user uuid, p_caller_role text) returns public.profiles
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare t public.profiles;
begin
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if t.id = auth.uid() then raise exception 'not_on_yourself' using errcode = '42501'; end if;
  if private.role_rank(t.role::text) >= private.role_rank(p_caller_role) then raise exception 'forbidden_target' using errcode = '42501'; end if;
  return t;
end $$;

create or replace function public.admin_grant_premium(p_user uuid, p_days int, p_starts_at timestamptz, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; t public.profiles; st timestamptz := coalesce(p_starts_at, now()); ex timestamptz; gid uuid;
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('premium.grant', 20);
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if private.user_email(p_user) is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if p_days is not null and p_days not in (7, 15, 30, 90, 180, 365) then raise exception 'invalid_duration' using errcode = '22023'; end if;
  if p_days is null and r <> 'super_admin' then raise exception 'lifetime_super_admin_only' using errcode = '42501'; end if;
  if st < now() - interval '1 day' or st > now() + interval '365 days' then raise exception 'invalid_start' using errcode = '22023'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  ex := case when p_days is null then null else st + make_interval(days => p_days) end;
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at, granted_by, grant_reason)
  values (p_user, 'premium_complimentary', 'manual', 'active', st, ex, auth.uid(), left(trim(p_reason), 500))
  returning id into gid;
  perform private.billing_refresh_summary(p_user);
  perform private.audit('premium.grant', p_user, jsonb_build_object('plan', private.plan_status(p_user)),
    jsonb_build_object('grant_id', gid, 'days', p_days, 'starts_at', st, 'expires_at', ex), p_reason, gid::text);
  perform private.admin_notify('premium_grant', p_user, 'Complimentary Premium granted', private.user_email(p_user),
    jsonb_build_object('days', p_days, 'by', private.user_email(auth.uid())), 'grant:' || gid);
  return jsonb_build_object('id', gid, 'starts_at', st, 'expires_at', ex);
end $$;

create or replace function public.admin_revoke_grant(p_grant uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare g public.billing_entitlements;
begin
  perform private.admin_require('premium.revoke');
  perform private.admin_rate('premium.revoke', 20);
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into g from public.billing_entitlements where id = p_grant for update;
  -- only complimentary grants: a paid Stripe subscription is never touched from here
  if g.id is null or g.entitlement_type <> 'manual' then raise exception 'not_complimentary' using errcode = '42501'; end if;
  if g.status <> 'active' or g.revoked_at is not null then raise exception 'already_inactive' using errcode = '22023'; end if;
  update public.billing_entitlements set status = 'revoked', revoked_at = now(), revoke_reason = left(trim(p_reason), 500), revoked_by = auth.uid(), updated_at = now()
   where id = p_grant;
  perform private.billing_refresh_summary(g.user_id);
  perform private.audit('premium.revoke', g.user_id, jsonb_build_object('grant_id', g.id, 'expires_at', g.expires_at), jsonb_build_object('status', 'revoked'), p_reason, g.id::text);
end $$;

create or replace function public.admin_suspend(p_user uuid, p_kind text, p_reason text, p_notes text, p_starts_at timestamptz, p_ends_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public, private, auth, pg_temp as $$
declare r text; t public.profiles; st timestamptz := coalesce(p_starts_at, now()); sid uuid; prev text;
begin
  r := private.admin_require('users.manage');
  perform private.admin_rate('account.' || coalesce(p_kind, 'x'), 20);
  if p_kind not in ('suspension', 'deactivation') then raise exception 'validation' using errcode = '22023'; end if;
  t := private.guard_target(p_user, r);
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  if st < now() - interval '1 hour' or st > now() + interval '90 days' then raise exception 'invalid_start' using errcode = '22023'; end if;
  if p_kind = 'deactivation' and p_ends_at is not null then raise exception 'validation' using errcode = '22023'; end if;
  if p_ends_at is not null and (p_ends_at <= st or p_ends_at > st + interval '3650 days') then raise exception 'invalid_end' using errcode = '22023'; end if;
  prev := private.account_status(p_user);
  insert into public.account_suspensions (user_id, kind, reason, notes, starts_at, ends_at, created_by)
  values (p_user, p_kind, left(trim(p_reason), 500), nullif(left(trim(coalesce(p_notes, '')), 2000), ''), st, p_ends_at, auth.uid()) returning id into sid;
  -- end the learner's current sessions now (refresh tokens stop working; the app re-checks on its next request)
  if st <= now() then
    delete from auth.refresh_tokens where user_id::text = p_user::text;
    delete from auth.sessions where user_id = p_user;
  end if;
  perform private.audit(case when p_kind = 'deactivation' then 'account.deactivate' else 'account.suspend' end, p_user,
    jsonb_build_object('status', prev), jsonb_build_object('suspension_id', sid, 'starts_at', st, 'ends_at', p_ends_at), p_reason, sid::text);
  perform private.admin_notify('suspension', p_user, case when p_kind = 'deactivation' then 'Account deactivated' else 'Account suspended' end,
    private.user_email(p_user), jsonb_build_object('ends_at', p_ends_at, 'by', private.user_email(auth.uid())), 'susp:' || sid);
  return jsonb_build_object('id', sid, 'starts_at', st, 'ends_at', p_ends_at);
end $$;

create or replace function public.admin_lift(p_user uuid, p_reason text) returns int
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; n int; prev text;
begin
  r := private.admin_require('users.manage');
  perform private.admin_rate('account.restore', 20);
  perform private.guard_target(p_user, r);
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  prev := private.account_status(p_user);
  update public.account_suspensions set lifted_at = now(), lifted_by = auth.uid(), lift_reason = left(trim(p_reason), 500)
   where user_id = p_user and lifted_at is null and (ends_at is null or ends_at > now());
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not_blocked' using errcode = '22023'; end if;
  perform private.audit('account.restore', p_user, jsonb_build_object('status', prev), jsonb_build_object('status', private.account_status(p_user)), p_reason);
  return n;
end $$;

/** Super admins only. Refuses while a paid subscription is live (cancel it in Stripe first). Writes the audit row and redacts
    earlier audit e-mails; the server route then deletes stored files and the auth identity (which cascades the learner's data). */
create or replace function public.admin_delete_prepare(p_user uuid, p_confirm_email text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; t public.profiles; em text;
begin
  r := private.admin_require('users.delete');
  perform private.admin_rate('account.delete', 5);
  t := private.guard_target(p_user, r);
  em := private.user_email(p_user);
  if em is null or lower(trim(coalesce(p_confirm_email, ''))) <> lower(em) then raise exception 'confirmation_mismatch' using errcode = '22023'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  if exists (select 1 from public.billing_subscriptions s where s.user_id = p_user and s.status in ('active', 'trialing', 'past_due', 'unpaid')) then
    raise exception 'active_subscription' using errcode = '22023';
  end if;
  perform private.audit('account.delete', p_user, jsonb_build_object('email_sha256', encode(extensions.digest(lower(em), 'sha256'), 'hex'),
    'created_at', (select created_at from public.profiles where id = p_user), 'plan', private.plan_status(p_user)), jsonb_build_object('status', 'deleted'), p_reason);
  perform set_config('parle7.audit_redact', 'on', true);
  update public.admin_audit_logs set target_email = '(deleted account)' where target_user_id = p_user;
  perform set_config('parle7.audit_redact', 'off', true);
  insert into public.deletion_requests (user_id, requested_at, hard_delete_by, completed_at) values (p_user, now(), now(), now())
  on conflict (user_id) do update set completed_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_set_staff_role(p_user uuid, p_role text, p_reason text) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare t public.profiles; prev text;
begin
  perform private.admin_require('admins.manage');
  perform private.admin_rate('admin.role', 10);
  if p_role not in ('learner', 'support', 'admin', 'super_admin', 'content_editor', 'examiner') then raise exception 'validation' using errcode = '22023'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_required' using errcode = '22023'; end if;
  select * into t from public.profiles where id = p_user;
  if t.id is null then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if t.id = auth.uid() then raise exception 'not_on_yourself' using errcode = '42501'; end if;
  prev := t.role::text;
  if prev = 'super_admin' and p_role <> 'super_admin' and (select count(*) from public.profiles where role = 'super_admin') <= 1 then
    raise exception 'last_super_admin' using errcode = '42501';
  end if;
  update public.profiles set role = p_role::public.user_role where id = p_user;
  perform private.audit('admin.role', p_user, jsonb_build_object('role', prev), jsonb_build_object('role', p_role), p_reason);
end $$;

-- the old helper now follows the same rules
create or replace function public.admin_set_role(target uuid, new_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_set_staff_role(target, new_role::text, 'role change (staff console)');
end $$;

/** Server-side provisioning of the first super admin (SQL editor / service role only — never exposed to the browser). */
create or replace function private.provision_super_admin(p_email text) returns uuid
language plpgsql security definer set search_path = public, private, auth, pg_temp as $$
declare uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'user_not_found: sign in to Parlé 7 once with this e-mail first'; end if;
  update public.profiles set role = 'super_admin' where id = uid;
  insert into public.admin_audit_logs (admin_id, admin_email, admin_role, action, target_user_id, target_email, after, reason)
  values (null, 'server', 'system', 'admin.provision', uid, lower(trim(p_email)), jsonb_build_object('role', 'super_admin'), 'first super admin provisioned server-side');
  return uid;
end $$;

-- notifications API
create or replace function public.admin_notifications_list(p_limit int) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); ks text[];
begin
  perform private.admin_require('notifications.view');
  select kinds into ks from public.admin_notification_prefs where admin_id = uid;
  ks := coalesce(ks, array['registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity']);
  return jsonb_build_object(
    'kinds', to_jsonb(ks),
    'unread', (select count(*) from public.admin_notifications n where n.kind = any (ks)
                 and not exists (select 1 from public.admin_notification_reads r where r.admin_id = uid and r.notification_id = n.id)),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'user_id', n.user_id, 'title', n.title, 'body', n.body, 'data', n.data,
                 'created_at', n.created_at, 'read', exists (select 1 from public.admin_notification_reads r where r.admin_id = uid and r.notification_id = n.id)) order by n.created_at desc)
               from (select * from public.admin_notifications where kind = any (ks) order by created_at desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) n), '[]'::jsonb));
end $$;

create or replace function public.admin_notifications_read(p_ids bigint[]) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('notifications.view');
  insert into public.admin_notification_reads (admin_id, notification_id)
  select auth.uid(), n.id from public.admin_notifications n where p_ids is null or n.id = any (p_ids)
  on conflict do nothing;
end $$;

create or replace function public.admin_notification_prefs_set(p_kinds text[]) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('notifications.view');
  insert into public.admin_notification_prefs (admin_id, kinds, updated_at)
  values (auth.uid(), array(select k from unnest(coalesce(p_kinds, '{}')) k where k in ('registration','purchase','cancellation','payment_failed','suspension','premium_grant','unusual_activity')), now())
  on conflict (admin_id) do update set kinds = excluded.kinds, updated_at = now();
end $$;

/** For the server route that syncs Supabase Auth bans with suspensions (secret key only). */
create or replace function public.admin_block_state(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce((select jsonb_build_object('blocked', true, 'kind', b.kind, 'ends_at', b.ends_at) from private.active_block(p_user) b where b.id is not null),
                  jsonb_build_object('blocked', false))
$$;
/** Can the caller (by JWT) perform `p_perm`? Used by server routes before they use the secret key. */
create or replace function public.admin_can(p_perm text) returns boolean
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require(p_perm);
  return true;
exception when others then return false;
end $$;


-- ── blocked accounts can't start squads, translations, AI calls or free tries (covers SECURITY DEFINER paths too) ──
create or replace function private.block_guard() returns trigger
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  if private.account_blocked(new.user_id) then raise exception 'account_blocked' using errcode = '42501'; end if;
  return new;
end $$;
create trigger squad_members_block_guard before insert on public.squad_members for each row execute function private.block_guard();
create trigger translation_uses_block_guard before insert or update on public.translation_uses for each row execute function private.block_guard();
create trigger ai_usage_block_guard before insert or update on public.ai_usage for each row execute function private.block_guard();
create trigger feature_trials_block_guard before insert on public.feature_trials for each row execute function private.block_guard();

-- ── grants ──────────────────────────────────────────────────────────────────────────────────────
revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on function public.account_state(), public.activity_beat(text, int), public.app_open(text), public.practice_record(jsonb), public.learner_levels_sync(jsonb),
  public.admin_me(), public.admin_users(text, text, text, text, int, int), public.admin_find_user(text), public.admin_user_detail(uuid),
  public.admin_user_activity(uuid, date, date), public.admin_overview(date, date, text), public.admin_learning(date, date, text), public.admin_exams(date, date, text),
  public.admin_subscriptions(text, int, int), public.admin_audit_list(uuid, uuid, text, timestamptz, timestamptz, int, int), public.admin_staff_list(),
  public.admin_grant_premium(uuid, int, timestamptz, text), public.admin_revoke_grant(uuid, text), public.admin_suspend(uuid, text, text, text, timestamptz, timestamptz),
  public.admin_lift(uuid, text), public.admin_delete_prepare(uuid, text, text), public.admin_set_staff_role(uuid, text, text),
  public.admin_notifications_list(int), public.admin_notifications_read(bigint[]), public.admin_notification_prefs_set(text[]), public.admin_can(text),
  public.admin_block_state(uuid)
  from public, anon;
grant execute on function public.account_state(), public.activity_beat(text, int), public.app_open(text), public.practice_record(jsonb), public.learner_levels_sync(jsonb),
  public.admin_me(), public.admin_users(text, text, text, text, int, int), public.admin_find_user(text), public.admin_user_detail(uuid),
  public.admin_user_activity(uuid, date, date), public.admin_overview(date, date, text), public.admin_learning(date, date, text), public.admin_exams(date, date, text),
  public.admin_subscriptions(text, int, int), public.admin_audit_list(uuid, uuid, text, timestamptz, timestamptz, int, int), public.admin_staff_list(),
  public.admin_grant_premium(uuid, int, timestamptz, text), public.admin_revoke_grant(uuid, text), public.admin_suspend(uuid, text, text, text, timestamptz, timestamptz),
  public.admin_lift(uuid, text), public.admin_delete_prepare(uuid, text, text), public.admin_set_staff_role(uuid, text, text),
  public.admin_notifications_list(int), public.admin_notifications_read(bigint[]), public.admin_notification_prefs_set(text[]), public.admin_can(text)
  to authenticated;
grant execute on function public.admin_block_state(uuid) to service_role;
revoke execute on function public.admin_block_state(uuid) from authenticated;
