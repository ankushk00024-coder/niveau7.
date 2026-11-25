-- Niveau 7 · 0003 · attempts, scoring, feedback, Error Genome, gold set, models, agent runs (PRD §7.4, §7.8)
-- Scoring outputs (scores, feedback, error_events, model_versions, agent_runs) are written by the service role
-- (job workers); learners only read their own rows.

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid references public.items(id) on delete set null,
  item_ref text,                               -- app-level item id (seed prompts, story items)
  blueprint_id text references public.task_blueprints(id),
  context text not null check (context in ('diagnostic','practice','mission','mock','story','duel','gold')),
  context_id uuid,
  mission_id uuid,
  mock_id uuid,
  ghost_of uuid,
  skill public.skill not null,
  response_text text check (length(response_text) <= 20000),
  response_audio_path text,
  selected_option text, is_correct boolean,
  duration_ms int check (duration_ms >= 0),
  word_count int check (word_count >= 0),
  status public.attempt_status not null default 'draft',
  error_message text,
  created_at timestamptz not null default now(),
  scored_at timestamptz
);
create index attempts_user_time on public.attempts(user_id, skill, created_at desc);
create index attempts_item on public.attempts(item_id);
create index attempts_blueprint on public.attempts(blueprint_id);
create index attempts_status on public.attempts(status) where status in ('queued','processing');

create table public.scores (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  criterion text not null,
  nclc numeric(4,2) not null,
  raw_nclc numeric(4,2),                       -- judge consensus before the calibrator
  ci_low numeric(4,2), ci_high numeric(4,2),
  grader_votes jsonb,
  disagreement numeric(4,2),
  model_version text not null,
  created_at timestamptz not null default now(),
  unique (attempt_id, criterion)
);
create index scores_user on public.scores(user_id);

create table public.feedback (
  attempt_id uuid primary key references public.attempts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  summary_l1 text, summary_en text, summary_fr text,
  top_fix jsonb, highlights jsonb, rewrite_text text, drills jsonb, signals jsonb,
  moments jsonb, say_it_better jsonb,
  created_at timestamptz not null default now()
);
create index feedback_user on public.feedback(user_id);

create table public.error_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete cascade,
  error_type text not null,
  severity smallint check (severity between 1 and 3),
  excerpt text, correction text,
  micro_skill_id text references public.micro_skills(id),
  created_at timestamptz not null default now()
);
create index error_events_user on public.error_events(user_id, created_at desc);
create index error_events_attempt on public.error_events(attempt_id);
create index error_events_micro on public.error_events(micro_skill_id);

create table public.error_genome (
  user_id uuid not null references public.profiles(id) on delete cascade,
  error_type text not null,
  count int not null default 0,
  last_seen timestamptz,
  fsrs_card jsonb,
  due_at timestamptz,
  primary key (user_id, error_type)
);
create index error_genome_due on public.error_genome(user_id, due_at);

-- ── gold set (examiner-marked samples) ─────────────────────────────────────────
create table public.gold_samples (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,
  attempt_id uuid references public.attempts(id) on delete set null,
  skill public.skill not null,
  blueprint_id text references public.task_blueprints(id),
  l1 text,
  text text not null,
  prompt_fr text,
  ai_overall numeric(4,2),                     -- RAW consensus (never calibrated) — used for fits
  status text not null default 'open' check (status in ('open','marked_once','marked_twice','adjudicated')),
  assigned_to uuid[] not null default '{}',
  adjudicated_nclc numeric(4,2),
  created_at timestamptz not null default now()
);
create index gold_samples_attempt on public.gold_samples(attempt_id);
create index gold_samples_blueprint on public.gold_samples(blueprint_id);

create table public.gold_marks (
  id uuid primary key default gen_random_uuid(),
  sample_id uuid not null references public.gold_samples(id) on delete cascade,
  examiner_id uuid not null references public.profiles(id) on delete cascade,
  criteria jsonb not null,
  overall_nclc numeric(4,2) not null check (overall_nclc between 1 and 12),
  notes text,
  seconds_spent int,
  created_at timestamptz not null default now(),
  unique (sample_id, examiner_id)
);
create index gold_marks_examiner on public.gold_marks(examiner_id);

-- ── model versions (calibrators, readiness, IRT) ───────────────────────────────
create table public.model_versions (
  id text primary key,
  kind text not null,
  version text,
  params jsonb not null,
  metrics jsonb,
  status text not null default 'candidate' check (status in ('candidate','shadow','active','retired')),
  simulated boolean not null default false,
  data_from date, data_to date,
  promoted_at timestamptz, promoted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index model_versions_one_active on public.model_versions(kind) where status = 'active';
create unique index model_versions_one_shadow on public.model_versions(kind) where status = 'shadow';
create index model_versions_promoted_by on public.model_versions(promoted_by);

create table public.calib_shadow_log (
  id bigint generated always as identity primary key,
  attempt_id uuid references public.attempts(id) on delete cascade,
  skill public.skill not null,
  l1 text,
  raw numeric(4,2), active numeric(4,2), active_id text, shadow numeric(4,2), shadow_id text,
  created_at timestamptz not null default now()
);
create index calib_shadow_attempt on public.calib_shadow_log(attempt_id);

create table public.agent_runs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles(id) on delete set null,
  agent text not null, prompt_version text, provider text, model text, input_hash text,
  tokens_in int, tokens_out int, cost_cents numeric(10,4), latency_ms int,
  status text, error text, trace jsonb,
  created_at timestamptz not null default now()
);
create index agent_runs_agent_time on public.agent_runs(agent, created_at desc);
create index agent_runs_user on public.agent_runs(user_id);

-- ── RLS ────────────────────────────────────────────────────────────────────────
alter table public.attempts enable row level security;
alter table public.scores enable row level security;
alter table public.feedback enable row level security;
alter table public.error_events enable row level security;
alter table public.error_genome enable row level security;
alter table public.gold_samples enable row level security;
alter table public.gold_marks enable row level security;
alter table public.model_versions enable row level security;
alter table public.calib_shadow_log enable row level security;
alter table public.agent_runs enable row level security;

create policy "attempts: read own or staff" on public.attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "attempts: insert own draft/queued" on public.attempts for insert to authenticated
  with check (user_id = (select auth.uid()) and status in ('draft','queued'));
create policy "attempts: update own draft/queued" on public.attempts for update to authenticated
  using (user_id = (select auth.uid()) and status in ('draft','queued'))
  with check (user_id = (select auth.uid()) and status in ('draft','queued'));

create policy "scores: read own or staff" on public.scores for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "feedback: read own or staff" on public.feedback for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "error_events: read own" on public.error_events for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "genome: read own" on public.error_genome for select to authenticated using (user_id = (select auth.uid()));
-- reviewing a card (FSRS) updates only scheduling fields of one's own rows
create policy "genome: update own" on public.error_genome for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.error_genome from authenticated;
grant update (fsrs_card, due_at) on public.error_genome to authenticated;

-- gold set: examiners/admins only; learners have no access (blind marking)
create policy "gold: examiners read" on public.gold_samples for select to authenticated using ((select public.is_examiner()));
create policy "gold: editors write" on public.gold_samples for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "gold marks: examiners read" on public.gold_marks for select to authenticated using ((select public.is_examiner()));
create policy "gold marks: insert own" on public.gold_marks for insert to authenticated
  with check (examiner_id = (select auth.uid()) and (select public.is_examiner()));
create policy "gold marks: update own" on public.gold_marks for update to authenticated
  using (examiner_id = (select auth.uid())) with check (examiner_id = (select auth.uid()));

create policy "models: staff read" on public.model_versions for select to authenticated using ((select public.is_staff()));
create policy "models: admins write" on public.model_versions for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "shadow log: staff read" on public.calib_shadow_log for select to authenticated using ((select public.is_staff()));
create policy "agent runs: staff read" on public.agent_runs for select to authenticated using ((select public.is_staff()));
