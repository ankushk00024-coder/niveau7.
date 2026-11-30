-- Parlé 7 · invite-link squads + leaderboard.
-- A Premium learner creates a squad and shares its link (up to 8 people). Anyone signed in who opens the link can join.
-- Members see each other's shared stats only: first name, overall NCLC, best skill, minutes today / this week, streak.
-- Nothing else (no answers, recordings, messages, payments or first language) is shared. One squad at a time.

alter table public.squads
  add column if not exists owner_id uuid references public.profiles(id) on delete set null,
  add column if not exists invite_token text unique check (invite_token ~ '^[0-9a-f]{32}$');
alter table public.squads drop constraint if exists squads_max_members_check;
alter table public.squads add constraint squads_max_members_check check (max_members between 2 and 8);
create index if not exists squads_owner on public.squads(owner_id);

create table public.squad_member_stats (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  level numeric(3,1) check (level is null or level between 0 and 12),
  best_skill text check (best_skill in ('listening','reading','writing','speaking')),
  minutes_today numeric(6,1) not null default 0 check (minutes_today between 0 and 1440),
  minutes_week numeric(7,1) not null default 0 check (minutes_week between 0 and 10080),
  streak int not null default 0 check (streak between 0 and 3650),
  stat_day date not null default current_date,
  updated_at timestamptz not null default now()
);

-- is `other` in a squad with the current user? (security definer avoids RLS recursion)
create or replace function public.shares_squad(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.squad_members a join public.squad_members b on a.squad_id = b.squad_id
                 where a.user_id = (select auth.uid()) and b.user_id = other)
$$;
revoke execute on function public.shares_squad(uuid) from public, anon;
grant execute on function public.shares_squad(uuid) to authenticated;

alter table public.squad_member_stats enable row level security;
create policy "squad stats: own or squadmates read" on public.squad_member_stats for select to authenticated
  using (user_id = (select auth.uid()) or (select public.shares_squad(user_id)) or (select public.is_staff()));
create policy "squad stats: write own" on public.squad_member_stats for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "squad stats: update own" on public.squad_member_stats for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- first word of the display name, else "Learner"
create or replace function private.squad_first_name(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(nullif(left(split_part(trim(coalesce(p.display_name, '')), ' ', 1), 40), ''), 'Learner')
  from public.profiles p where p.id = p_user
$$;

create or replace function private.squad_leave_all(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record; heir uuid;
begin
  for r in select m.squad_id from public.squad_members m where m.user_id = p_user loop
    delete from public.squad_members where squad_id = r.squad_id and user_id = p_user;
    select user_id into heir from public.squad_members where squad_id = r.squad_id order by joined_at limit 1;
    if heir is null then
      delete from public.squads where id = r.squad_id;
    else
      update public.squads set owner_id = heir where id = r.squad_id and owner_id = p_user;
    end if;
  end loop;
end $$;

create or replace function private.squad_seed_stats(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into public.squad_member_stats (user_id, name) values (p_user, private.squad_first_name(p_user))
  on conflict (user_id) do nothing
$$;

create or replace function public.squad_create(p_name text) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); sid uuid; nm text := left(trim(coalesce(p_name, '')), 40);
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not private.billing_has_access(uid) then raise exception 'premium_required' using errcode = 'P0001'; end if;
  select s.id into sid from public.squads s join public.squad_members m on m.squad_id = s.id and m.user_id = uid
   where s.owner_id = uid limit 1;
  if sid is not null then
    if nm <> '' then update public.squads set name = nm where id = sid; end if;
    return sid;
  end if;
  perform private.squad_leave_all(uid);
  insert into public.squads (name, max_members, owner_id, invite_token)
  values (case when nm = '' then private.squad_first_name(uid) || '’s squad' else nm end, 8, uid, replace(gen_random_uuid()::text, '-', ''))
  returning id into sid;
  insert into public.squad_members (squad_id, user_id, show_levels) values (sid, uid, true);
  perform private.squad_seed_stats(uid);
  return sid;
end $$;

create or replace function public.squad_invite_preview(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); s public.squads; n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into s from public.squads where invite_token = lower(trim(p_token));
  if s.id is null then return null; end if;
  select count(*) into n from public.squad_members where squad_id = s.id;
  return jsonb_build_object('name', s.name, 'owner_name', case when s.owner_id is null then null else private.squad_first_name(s.owner_id) end,
    'members', n, 'max_members', s.max_members, 'full', n >= s.max_members,
    'already_member', exists (select 1 from public.squad_members where squad_id = s.id and user_id = uid));
end $$;

create or replace function public.squad_join(p_token text) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); s public.squads; n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into s from public.squads where invite_token = lower(trim(p_token)) for update;
  if s.id is null then raise exception 'invite_not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.squad_members where squad_id = s.id and user_id = uid) then return s.id; end if;
  select count(*) into n from public.squad_members where squad_id = s.id;
  if n >= s.max_members then raise exception 'squad_full' using errcode = 'P0001'; end if;
  perform private.squad_leave_all(uid);
  insert into public.squad_members (squad_id, user_id, show_levels) values (s.id, uid, true);
  perform private.squad_seed_stats(uid);
  return s.id;
end $$;

create or replace function public.squad_leave() returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  perform private.squad_leave_all(uid);
end $$;

create or replace function public.squad_reset_link() returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); tok text := replace(gen_random_uuid()::text, '-', '');
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  update public.squads set invite_token = tok where owner_id = uid;
  if not found then raise exception 'not_owner' using errcode = '42501'; end if;
  return tok;
end $$;

revoke execute on function private.squad_first_name(uuid), private.squad_leave_all(uuid), private.squad_seed_stats(uuid) from public, anon, authenticated;
revoke execute on function public.squad_create(text), public.squad_invite_preview(text), public.squad_join(text), public.squad_leave(), public.squad_reset_link() from public, anon;
grant execute on function public.squad_create(text), public.squad_invite_preview(text), public.squad_join(text), public.squad_leave(), public.squad_reset_link() to authenticated;
