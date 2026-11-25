-- Niveau 7 · 0004 · learner model, plans, missions, streak ledger, mocks, MCQ sets (PRD §7.5)

create table public.skill_states (
  user_id uuid not null references public.profiles(id) on delete cascade,
  micro_skill_id text not null references public.micro_skills(id),
  p_mastery numeric not null check (p_mastery between 0 and 1),
  n_obs int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, micro_skill_id)
);
create index skill_states_micro on public.skill_states(micro_skill_id);

create table public.level_estimates (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill public.skill not null,
  nclc_mean numeric(4,2) not null,
  nclc_sd numeric(4,2) not null,
  p_at_target numeric,
  source text check (source in ('diagnostic','rolling','mock','self_report')),
  updated_at timestamptz not null default now(),
  primary key (user_id, skill)
);

create table public.level_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill public.skill not null,
  nclc_mean numeric(4,2) not null,
  nclc_sd numeric(4,2),
  at timestamptz not null default now()
);
create index level_history_user on public.level_history(user_id, skill, at);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  goal_id uuid references public.goals(id) on delete cascade,
  generated_at timestamptz not null default now(),
  horizon_end date,
  forecast jsonb,
  rationale text,
  rest_weekdays smallint[] not null default '{0,3}',
  version int not null default 1
);
create index plans_user on public.plans(user_id, generated_at desc);
create index plans_goal on public.plans(goal_id);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete cascade,
  for_date date not null,
  sort int not null default 0,
  type text not null check (type in ('examiner_session','xray','armour_drill','genome_review','listening_set','reading_set','mock','story_episode','shadowing','draw_challenge')),
  target_skill public.skill,
  target_micro_skill text,
  est_minutes int,
  payload jsonb not null default '{}',
  status text not null default 'todo' check (status in ('todo','done','skipped')),
  completed_at timestamptz,
  effort_minutes numeric
);
create index missions_user_date on public.missions(user_id, for_date);
create index missions_plan on public.missions(plan_id);

create table public.practice_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  effort_minutes numeric not null default 0,
  weakest_skill_minutes numeric not null default 0,
  by_skill jsonb not null default '{}',
  qualified boolean not null default false,
  rest_day boolean not null default false,
  primary key (user_id, day)
);

create table public.mocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam public.exam_type not null,
  kind text not null default 'full' check (kind in ('full','output')),
  persona text,
  sections jsonb not null default '[]',
  current smallint not null default 0,
  mission_id uuid references public.missions(id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  result jsonb
);
create index mocks_user on public.mocks(user_id, started_at desc);
create index mocks_mission on public.mocks(mission_id);

-- adaptive listening/reading sets (Gap Radar, practice, mock sections)
create table public.mcq_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill public.skill not null check (skill in ('listening','reading')),
  context text not null,
  mode text,
  accent text,
  item_ids text[] not null default '{}',
  responses jsonb not null default '[]',
  theta numeric, se numeric,
  mission_id uuid references public.missions(id) on delete set null,
  mock_id uuid references public.mocks(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  result jsonb
);
create index mcq_sets_user on public.mcq_sets(user_id, started_at desc);
create index mcq_sets_mission on public.mcq_sets(mission_id);
create index mcq_sets_mock on public.mcq_sets(mock_id);

-- one row per answered MCQ item — the IRT refit (JMLE) reads these
create table public.item_responses (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_ref text not null,
  set_id uuid references public.mcq_sets(id) on delete cascade,
  correct boolean not null,
  theta_before numeric,
  ms int,
  created_at timestamptz not null default now()
);
create index item_responses_item on public.item_responses(item_ref);
create index item_responses_user on public.item_responses(user_id);
create index item_responses_set on public.item_responses(set_id);

create table public.guarantee_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  evidence jsonb not null,
  extension_weeks int not null default 12,
  created_at timestamptz not null default now()
);
create unique index guarantee_one_claim on public.guarantee_claims(user_id);

-- ── RLS: everything here is owned by the learner; staff may read for support ──
do $$
declare t text;
begin
  foreach t in array array['skill_states','level_estimates','level_history','plans','missions','practice_days','mocks','mcq_sets','item_responses','guarantee_claims'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%s: read own or staff" on public.%I for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()))', t, t);
  end loop;
  -- learner-writable (the planner, sets, mocks and ledger run client-side until the workers exist)
  foreach t in array array['plans','missions','practice_days','mocks','mcq_sets','item_responses'] loop
    execute format('create policy "%s: write own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: update own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t, t);
  end loop;
  foreach t in array array['plans','missions'] loop
    execute format('create policy "%s: delete own" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t, t);
  end loop;
end $$;
-- skill_states, level_estimates, level_history and guarantee_claims are written by the service role only
