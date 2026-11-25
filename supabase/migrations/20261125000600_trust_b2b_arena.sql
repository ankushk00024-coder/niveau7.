-- Niveau 7 · 0006 · trust (certificates, Results Loop, accuracy, human review), B2B, duels, Theme Radar (PRD §7.8, M9–M10)

-- ── certificates + Results Loop ────────────────────────────────────────────────
create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam public.exam_type not null,
  test_date date not null check (test_date <= current_date),
  raw_scores jsonb not null,
  nclc jsonb not null,
  file_path text,
  file_name text, file_type text, file_size int,
  verification text not null default 'self_reported' check (verification in ('self_reported','document_checked','rejected')),
  reject_reason text,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  consent_research boolean not null default false,
  wall_opt_in boolean not null default false,
  reward_choice text check (reward_choice in ('free_month','donation')),
  reward_status text not null default 'pending' check (reward_status in ('pending','applied','none')),
  reward_note text,
  prefill_fields smallint not null default 0,
  upload_ms int,
  l1 text,
  created_at timestamptz not null default now()
);
create index certificates_user on public.certificates(user_id);
create index certificates_queue on public.certificates(verification, created_at desc);
create index certificates_verified_by on public.certificates(verified_by);

create table public.result_pairs (
  id uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill public.skill not null,
  exam public.exam_type not null,
  l1 text,
  predicted numeric(4,2), predicted_sd numeric(4,2), predicted_at timestamptz,
  target numeric(4,2), p_at_target numeric, hit smallint check (hit in (0,1)),
  actual numeric(4,2) not null,
  abs_err numeric(4,2),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index result_pairs_cert on public.result_pairs(certificate_id);
create index result_pairs_user on public.result_pairs(user_id);

create table public.accuracy_reports (
  id uuid primary key default gen_random_uuid(),
  generated_at timestamptz not null default now(),
  date_from date, date_to date,
  body jsonb not null,
  published boolean not null default true
);

create table public.human_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mock_id uuid references public.mocks(id) on delete set null,
  exam public.exam_type not null,
  l1 text,
  items jsonb not null,
  price_cents int not null check (price_cents >= 0),
  status text not null default 'requested' check (status in ('requested','assigned','done','cancelled')),
  examiner_id uuid references public.profiles(id) on delete set null,
  consent_gold boolean not null default false,
  gold_sample_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  assigned_at timestamptz, due_at timestamptz, done_at timestamptz
);
create index human_reviews_user on public.human_reviews(user_id);
create index human_reviews_examiner on public.human_reviews(examiner_id, status);
create index human_reviews_mock on public.human_reviews(mock_id);

-- Results Wall: verified + opted-in only, no names (view runs with the caller's rights)
create view public.results_wall with (security_invoker = true) as
  select c.id, c.exam, c.l1, c.nclc, c.test_date, c.verified_at
  from public.certificates c
  where c.verification = 'document_checked' and c.wall_opt_in;

alter table public.certificates enable row level security;
create policy "certificates: read own or staff" on public.certificates for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "certificates: submit own" on public.certificates for insert to authenticated
  with check (user_id = (select auth.uid()) and verification = 'self_reported' and reward_status in ('pending','none'));
create policy "certificates: own sharing toggles" on public.certificates for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "certificates: staff verify" on public.certificates for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
revoke update on public.certificates from authenticated;
grant update (wall_opt_in, consent_research, verification, reject_reason, verified_at, verified_by, reward_status, reward_note) on public.certificates to authenticated;
-- learners may only flip the two sharing toggles: verification fields are guarded by a trigger
create or replace function public.guard_certificate_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not public.is_staff() and (new.verification is distinct from old.verification or new.reward_status is distinct from old.reward_status
     or new.verified_by is distinct from old.verified_by or new.verified_at is distinct from old.verified_at
     or new.reject_reason is distinct from old.reject_reason or new.reward_note is distinct from old.reward_note) then
    raise exception 'only staff can verify certificates' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger certificates_guard before update on public.certificates for each row execute function public.guard_certificate_update();

alter table public.result_pairs enable row level security;
create policy "pairs: read own or staff" on public.result_pairs for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "pairs: insert own unverified" on public.result_pairs for insert to authenticated with check (user_id = (select auth.uid()) and not verified);

alter table public.accuracy_reports enable row level security;
create policy "accuracy: public read published" on public.accuracy_reports for select to anon, authenticated using (published);
create policy "accuracy: admins write" on public.accuracy_reports for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

alter table public.human_reviews enable row level security;
create policy "reviews: owner, assigned examiner or editors read" on public.human_reviews for select to authenticated
  using (user_id = (select auth.uid()) or examiner_id = (select auth.uid()) or (select public.is_editor()));
create policy "reviews: book own" on public.human_reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and status in ('requested','assigned') and gold_sample_ids = '{}');
create policy "reviews: owner cancels" on public.human_reviews for update to authenticated
  using (user_id = (select auth.uid()) and status in ('requested','assigned')) with check (user_id = (select auth.uid()) and status = 'cancelled');
create policy "reviews: examiner marks" on public.human_reviews for update to authenticated
  using (examiner_id = (select auth.uid()) and status = 'assigned') with check (examiner_id = (select auth.uid()));
create policy "reviews: editors assign" on public.human_reviews for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));

-- ── B2B: orgs, members (consent scope), invites, invoices ─────────────────────
create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  kind text not null default 'consultancy' check (kind in ('consultancy','school','employer')),
  seats int not null default 10 check (seats between 1 and 500),
  seat_price_cents int not null default 1500,
  brand_color text not null default '#14213d' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_path text,
  stripe_customer_id text,
  created_at timestamptz not null default now()
);
create index orgs_owner on public.orgs(owner_id);
alter table public.profiles add constraint profiles_org_fk foreign key (org_id) references public.orgs(id) on delete set null;
create index profiles_org on public.profiles(org_id);

create table public.org_members (
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  scope jsonb not null default '{"levels":true,"readiness":true,"activity":true,"samples":false}',
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index org_members_user on public.org_members(user_id);

create table public.org_invites (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete set null
);
create index org_invites_org on public.org_invites(org_id);
create index org_invites_accepted_by on public.org_invites(accepted_by);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  seats int not null,
  subtotal_cents int not null, tax_cents int not null, total_cents int not null,
  status text not null default 'draft' check (status in ('draft','open','paid','void')),
  stripe_invoice_id text,
  issued_at timestamptz not null default now(),
  unique (org_id, month)
);

create or replace function public.owns_org(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.orgs g where g.id = o and g.owner_id = (select auth.uid()))
$$;
revoke execute on function public.owns_org(uuid) from anon;

alter table public.orgs enable row level security;
create policy "orgs: owner or member or admin read" on public.orgs for select to authenticated
  using (owner_id = (select auth.uid()) or exists(select 1 from public.org_members m where m.org_id = id and m.user_id = (select auth.uid())) or (select public.is_admin()));
create policy "orgs: consultants create own" on public.orgs for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.app_role()) in ('b2b_admin','admin'));
create policy "orgs: owner updates" on public.orgs for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke update on public.orgs from authenticated;
grant update (name, seats, brand_color, logo_path) on public.orgs to authenticated;

alter table public.org_members enable row level security;
create policy "members: self or org owner read" on public.org_members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.owns_org(org_id)));
create policy "members: self updates scope" on public.org_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "members: self leaves" on public.org_members for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.org_members from authenticated;
grant update (scope) on public.org_members to authenticated;

alter table public.org_invites enable row level security;
create policy "invites: org owner all" on public.org_invites for all to authenticated
  using ((select public.owns_org(org_id))) with check ((select public.owns_org(org_id)));

alter table public.invoices enable row level security;
create policy "invoices: org owner read" on public.invoices for select to authenticated using ((select public.owns_org(org_id)) or (select public.is_admin()));

-- invite preview (branding only) for the /join page — anyone holding the token
create or replace function public.get_invite(invite_token text)
returns table (status text, org_name text, brand_color text, logo_path text, kind text)
language sql stable security definer set search_path = '' as $$
  select i.status, o.name, o.brand_color, o.logo_path, o.kind
  from public.org_invites i join public.orgs o on o.id = i.org_id
  where i.token = invite_token
$$;

-- accept an invite with the learner's chosen consent scope
create or replace function public.accept_invite(invite_token text, share_scope jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); inv public.org_invites%rowtype; clean jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into inv from public.org_invites where token = invite_token for update;
  if not found or inv.status <> 'pending' then raise exception 'invalid invite' using errcode = '22023'; end if;
  clean := jsonb_build_object(
    'levels', coalesce((share_scope ->> 'levels')::boolean, true),
    'readiness', coalesce((share_scope ->> 'readiness')::boolean, true),
    'activity', coalesce((share_scope ->> 'activity')::boolean, true),
    'samples', coalesce((share_scope ->> 'samples')::boolean, false));
  insert into public.org_members (org_id, user_id, scope) values (inv.org_id, uid, clean)
  on conflict (org_id, user_id) do update set scope = excluded.scope;
  update public.org_invites set status = 'accepted', accepted_at = now(), accepted_by = uid where id = inv.id;
  update public.profiles set org_id = inv.org_id where id = uid;
  return inv.org_id;
end $$;
revoke execute on function public.accept_invite(text, jsonb) from anon;

-- consultant cohort view: only fields each client agreed to share (RLS on the base tables stays private)
create or replace function public.org_clients(target_org uuid)
returns table (user_id uuid, display_name text, scope jsonb, joined_at timestamptz, exam public.exam_type, exam_date date,
               target_nclc jsonb, levels jsonb, last_active date, minutes_7d numeric, samples jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.owns_org(target_org) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select m.user_id, p.display_name, m.scope, m.joined_at, g.exam, g.exam_date, g.target_nclc,
    case when (m.scope ->> 'levels')::boolean then (select jsonb_object_agg(le.skill, jsonb_build_object('mean', le.nclc_mean, 'sd', le.nclc_sd)) from public.level_estimates le where le.user_id = m.user_id) end,
    case when (m.scope ->> 'activity')::boolean then (select max(d.day) from public.practice_days d where d.user_id = m.user_id and d.effort_minutes > 0) end,
    case when (m.scope ->> 'activity')::boolean then (select coalesce(sum(d.effort_minutes), 0) from public.practice_days d where d.user_id = m.user_id and d.day >= current_date - 7) end,
    case when (m.scope ->> 'samples')::boolean then (select jsonb_agg(x) from (select a.id, left(a.response_text, 140) as excerpt, a.created_at, s.nclc
        from public.attempts a left join public.scores s on s.attempt_id = a.id and s.criterion = 'overall'
        where a.user_id = m.user_id and a.skill = 'writing' and a.status = 'scored' order by a.created_at desc limit 3) x) end
  from public.org_members m
  join public.profiles p on p.id = m.user_id
  left join public.goals g on g.user_id = m.user_id and g.is_active
  where m.org_id = target_org;
end $$;
revoke execute on function public.org_clients(uuid) from anon;

-- ── Examiner Duels + Theme Radar ───────────────────────────────────────────────
create table public.duel_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  prompt_ref text not null,
  week_index int not null,
  league text not null,
  alias text,
  text text not null check (length(text) between 1 and 5000),
  input text not null check (input in ('voice','typed')),
  ai_nclc numeric(4,2),
  hidden boolean not null default false,
  flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, week_index)
);
create index duel_submissions_field on public.duel_submissions(week_index, league);

create table public.duel_votes (
  id uuid primary key default gen_random_uuid(),
  voter uuid not null references public.profiles(id) on delete cascade,
  a uuid not null references public.duel_submissions(id) on delete cascade,
  b uuid not null references public.duel_submissions(id) on delete cascade,
  winner uuid not null references public.duel_submissions(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (a < b and (winner = a or winner = b)),
  unique (voter, a, b)
);
create index duel_votes_a on public.duel_votes(a);
create index duel_votes_b on public.duel_votes(b);
create index duel_votes_winner on public.duel_votes(winner);

create table public.theme_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam public.exam_type not null,
  test_date date not null check (test_date <= current_date),
  task text not null,
  theme text not null,
  difficulty smallint not null check (difficulty between 1 and 5),
  note text check (length(note) <= 300),
  status text not null default 'accepted' check (status in ('accepted','rejected')),
  reasons text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index theme_reports_user on public.theme_reports(user_id);
create index theme_reports_time on public.theme_reports(created_at desc);

alter table public.duel_submissions enable row level security;
create policy "duels: read league field (not hidden) or own or staff" on public.duel_submissions for select to authenticated
  using (user_id = (select auth.uid()) or not hidden or (select public.is_staff()));
create policy "duels: submit own" on public.duel_submissions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "duels: staff moderate" on public.duel_submissions for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

alter table public.duel_votes enable row level security;
create policy "votes: own" on public.duel_votes for select to authenticated using (voter = (select auth.uid()) or (select public.is_staff()));
-- you can't vote on a pair that contains your own answer
create policy "votes: cast" on public.duel_votes for insert to authenticated with check (
  voter = (select auth.uid())
  and not exists (select 1 from public.duel_submissions s where s.id in (a, b) and s.user_id = (select auth.uid())));

alter table public.theme_reports enable row level security;
create policy "themes: read own or staff" on public.theme_reports for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "themes: submit own" on public.theme_reports for insert to authenticated with check (user_id = (select auth.uid()));

-- aggregate theme weights are public (counts only, never notes)
create or replace function public.theme_weights(half_life_weeks numeric default 4)
returns table (theme text, mass numeric, reports bigint, this_week bigint)
language sql stable security definer set search_path = '' as $$
  select t.theme,
         sum(power(0.5, extract(epoch from (now() - t.created_at)) / (604800 * half_life_weeks)))::numeric + 1,
         count(*), count(*) filter (where t.created_at > now() - interval '7 days')
  from public.theme_reports t where t.status = 'accepted'
  group by t.theme
$$;
