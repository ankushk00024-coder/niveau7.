-- Niveau 7 · 0001 · foundations + identity (PRD §7.1–7.2)
-- RLS is enabled on every table. Policies use (select auth.uid()) so it is evaluated once per statement.

create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ── enums ──────────────────────────────────────────────────────────────────────
create type public.exam_type as enum ('TEF_CANADA','TCF_CANADA','TCF_QUEBEC','TEFAQ','SLE','CITIZENSHIP');
create type public.skill as enum ('listening','reading','writing','speaking');
create type public.goal_type as enum ('EXPRESS_ENTRY','QUEBEC_PEQ','QUEBEC_PSTQ','CITIZENSHIP','SLE','CAREER','OTHER');
create type public.user_role as enum ('learner','examiner','content_editor','admin','b2b_admin');
create type public.attempt_status as enum ('draft','queued','processing','scored','failed','uncertain');
create type public.item_status as enum ('draft','in_review','live','retired');
create type public.plan_tier as enum ('free','sprint','exam_pack','pro_b2b');

-- ── shared trigger: updated_at ─────────────────────────────────────────────────
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ── profiles ───────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (length(display_name) <= 80),
  role public.user_role not null default 'learner',
  ui_locale text not null default 'en' check (ui_locale in ('en','fr')),
  l1 text check (length(l1) <= 12),
  country text check (length(country) <= 2),
  province text check (length(province) <= 4),
  timezone text not null default 'America/Toronto',
  birth_year int check (birth_year between 1900 and 2100),
  consent_voice boolean not null default false,
  consent_research boolean not null default false,
  consent_marketing boolean not null default false,
  audio_retention_days int not null default 90 check (audio_retention_days in (30, 90, 365)),
  ai_budget_cents int not null default 50,
  org_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- ── role helpers (security definer: they read profiles without recursing into its RLS) ──
create or replace function public.app_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('admin','content_editor','examiner') from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('admin','content_editor') from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role = 'admin' from public.profiles p where p.id = (select auth.uid())), false)
$$;
create or replace function public.is_examiner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.role in ('examiner','admin') from public.profiles p where p.id = (select auth.uid())), false)
$$;
revoke execute on function public.app_role(), public.is_staff(), public.is_editor(), public.is_admin(), public.is_examiner() from anon;

alter table public.profiles enable row level security;
create policy "profiles: read own or staff" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy "profiles: update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: admin updates any" on public.profiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
-- learners may change only these columns; role / org_id / ai_budget are server- or admin-controlled
revoke update on public.profiles from authenticated, anon;
grant update (display_name, ui_locale, l1, country, province, timezone, birth_year, consent_voice, consent_research,
  consent_marketing, audio_retention_days) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated, anon;

-- admins change roles through this function (column grants keep role out of plain UPDATEs)
create or replace function public.admin_set_role(target uuid, new_role public.user_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.profiles set role = new_role where id = target;
end $$;
revoke execute on function public.admin_set_role(uuid, public.user_role) from anon;

-- ── entitlements (written by billing webhooks / service role) ───────────────────
create table public.entitlements (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tier public.plan_tier not null default 'free',
  source text check (source in ('revenuecat','stripe','b2b','manual','guarantee')),
  product_id text,
  expires_at timestamptz,
  will_renew boolean not null default false,
  guarantee_active boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger entitlements_updated_at before update on public.entitlements for each row execute function public.set_updated_at();
alter table public.entitlements enable row level security;
create policy "entitlements: read own or staff" on public.entitlements for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

-- new auth user → profile + free entitlement (display name from the provider when present)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  insert into public.entitlements (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ── goals ──────────────────────────────────────────────────────────────────────
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal public.goal_type not null,
  exam public.exam_type,
  target_nclc jsonb not null default '{"listening":7,"reading":7,"writing":7,"speaking":7}',
  exam_date date,
  exam_booked boolean not null default false,
  hours_per_week numeric(4,1) not null default 5 check (hours_per_week between 0 and 80),
  practice_anchor text check (length(practice_anchor) <= 200),
  current_crs int check (current_crs between 0 and 1200),
  has_english_test boolean,
  english_clb_min int check (english_clb_min between 0 and 12),
  has_spouse boolean,
  french_estimate numeric(4,1),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index goals_one_active on public.goals(user_id) where is_active;
create index goals_user on public.goals(user_id);
alter table public.goals enable row level security;
create policy "goals: own" on public.goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "goals: staff read" on public.goals for select to authenticated using ((select public.is_staff()));

-- ── devices + notification preferences ─────────────────────────────────────────
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  push_token text unique,
  platform text check (platform in ('ios','android','web')),
  created_at timestamptz not null default now()
);
create index devices_user on public.devices(user_id);
alter table public.devices enable row level security;
create policy "devices: own" on public.devices for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.notification_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  enabled boolean not null default true,
  quiet_start smallint not null default 21 check (quiet_start between 0 and 23),
  quiet_end smallint not null default 8 check (quiet_end between 0 and 23),
  draw_alerts boolean not null default true,
  squad_alerts boolean not null default true,
  updated_at timestamptz not null default now()
);
create trigger notification_prefs_updated_at before update on public.notification_prefs for each row execute function public.set_updated_at();
alter table public.notification_prefs enable row level security;
create policy "notification_prefs: own" on public.notification_prefs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── leads (public CRS calculator) — anyone may submit, only staff read ──────────
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  consent boolean not null check (consent),
  crs_delta int,
  source text default 'crs_calculator',
  created_at timestamptz not null default now()
);
alter table public.leads enable row level security;
create policy "leads: anyone inserts with consent" on public.leads for insert to anon, authenticated with check (consent);
create policy "leads: staff read" on public.leads for select to authenticated using ((select public.is_staff()));

-- ── analytics events mirror (PostHog is primary) ───────────────────────────────
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  name text not null check (length(name) <= 64),
  props jsonb not null default '{}' check (pg_column_size(props) <= 4096),
  created_at timestamptz not null default now()
);
create index events_name_time on public.events(name, created_at desc);
create index events_user on public.events(user_id);
alter table public.events enable row level security;
create policy "events: insert own or anonymous" on public.events for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
create policy "events: staff read" on public.events for select to authenticated using ((select public.is_staff()));

-- ── support inbox (in-app “Help & feedback”) ───────────────────────────────────
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('bug','idea','praise','question')),
  message text not null check (length(message) between 1 and 2000),
  page text check (length(page) <= 200),
  status text not null default 'new' check (status in ('new','triaged','closed')),
  created_at timestamptz not null default now()
);
create index support_messages_user on public.support_messages(user_id);
create index support_messages_status on public.support_messages(status, created_at desc);
alter table public.support_messages enable row level security;
create policy "support: insert own" on public.support_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'new');
create policy "support: read own or staff" on public.support_messages for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "support: staff triage" on public.support_messages for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- ── account deletion requests (hard delete ≤ 30 days by the cron job) ─────────
create table public.deletion_requests (
  user_id uuid primary key,
  requested_at timestamptz not null default now(),
  hard_delete_by timestamptz not null default now() + interval '30 days',
  completed_at timestamptz
);
alter table public.deletion_requests enable row level security;
create policy "deletion: staff read" on public.deletion_requests for select to authenticated using ((select public.is_admin()));

create or replace function public.request_account_deletion() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); by_ts timestamptz;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.deletion_requests (user_id) values (uid)
  on conflict (user_id) do update set requested_at = now(), hard_delete_by = now() + interval '30 days'
  returning hard_delete_by into by_ts;
  -- personal data goes now; the auth account itself is removed by the nightly job
  delete from public.profiles where id = uid;
  return by_ts;
end $$;
revoke execute on function public.request_account_deletion() from anon;
