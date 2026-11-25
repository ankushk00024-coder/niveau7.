-- Niveau 7 · 0002 · content: micro-skills, rubrics, task blueprints, items, stimuli, draws, settings, flags (PRD §7.3)

create table public.micro_skills (
  id text primary key,
  skill public.skill not null,
  name_en text not null, name_fr text not null,
  description text,
  prior_mastery numeric not null default 0.3 check (prior_mastery between 0 and 1),
  p_learn numeric not null default 0.1 check (p_learn between 0 and 1),
  p_slip numeric not null default 0.1 check (p_slip between 0 and 1),
  p_guess numeric not null default 0.2 check (p_guess between 0 and 1)
);

create table public.rubrics (
  id text primary key,
  exam public.exam_type not null,
  skill public.skill not null,
  criteria jsonb not null,
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create trigger rubrics_updated_at before update on public.rubrics for each row execute function public.set_updated_at();

create table public.task_blueprints (
  id text primary key,
  exam public.exam_type not null,
  skill public.skill not null,
  name text not null,
  short_en text, short_fr text,
  instructions_en text, instructions_fr text,
  time_limit_sec int, prep_time_sec int, min_words int, max_words int,
  rubric_id text references public.rubrics(id),
  meta jsonb not null default '{}'
);
create index task_blueprints_rubric on public.task_blueprints(rubric_id);

-- listening scripts / reading passages shared by several MCQ items
create table public.stimuli (
  id text primary key,
  skill public.skill not null check (skill in ('listening','reading')),
  level numeric(4,2),
  theme text,
  accent text,
  title text,
  content jsonb not null,
  audio_path text,
  status public.item_status not null default 'live',
  source text not null default 'human_written' check (source in ('ai_generated','human_written')),
  created_at timestamptz not null default now()
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,                   -- stable id used by the app (e.g. 'w-tef-b-01', 'L01-q1')
  blueprint_id text references public.task_blueprints(id),
  stimulus_id text references public.stimuli(id) on delete cascade,
  skill public.skill not null,
  exam public.exam_type,
  level_target numeric(4,2),
  micro_skills text[] not null default '{}',
  theme text,
  accent text,
  content jsonb not null,
  audio_path text,
  irt_b numeric, irt_a numeric not null default 1, irt_n int not null default 0,
  status public.item_status not null default 'draft',
  source text not null default 'ai_generated' check (source in ('ai_generated','human_written')),
  qa_notes text[] not null default '{}',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  embedding extensions.vector(1536),
  created_at timestamptz not null default now()
);
create index items_lookup on public.items(skill, status, level_target);
create index items_blueprint on public.items(blueprint_id);
create index items_stimulus on public.items(stimulus_id);
create index items_reviewed_by on public.items(reviewed_by);

create table public.draw_events (
  id uuid primary key default gen_random_uuid(),
  draw_date date not null,
  category text not null,
  invitations int check (invitations >= 0),
  crs_cutoff int check (crs_cutoff between 0 and 1200),
  source_url text,
  created_at timestamptz not null default now()
);
create index draw_events_date on public.draw_events(draw_date desc);

-- small key/value settings edited by admins (trust rewards, review price, theme bias …)
create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create trigger app_settings_updated_at before update on public.app_settings for each row execute function public.set_updated_at();

create table public.feature_flags (
  key text primary key,
  enabled boolean not null default false,
  description text,
  rollout numeric not null default 1 check (rollout between 0 and 1),
  updated_at timestamptz not null default now()
);
create trigger feature_flags_updated_at before update on public.feature_flags for each row execute function public.set_updated_at();

-- ── RLS: reference content is readable (live rows), writable by editors ─────────
alter table public.micro_skills enable row level security;
alter table public.rubrics enable row level security;
alter table public.task_blueprints enable row level security;
alter table public.stimuli enable row level security;
alter table public.items enable row level security;
alter table public.draw_events enable row level security;
alter table public.app_settings enable row level security;
alter table public.feature_flags enable row level security;

create policy "micro_skills: read" on public.micro_skills for select to anon, authenticated using (true);
create policy "micro_skills: editors write" on public.micro_skills for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "rubrics: read" on public.rubrics for select to authenticated using (true);
create policy "rubrics: editors write" on public.rubrics for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "blueprints: read" on public.task_blueprints for select to anon, authenticated using (true);
create policy "blueprints: editors write" on public.task_blueprints for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "stimuli: read live or staff" on public.stimuli for select to authenticated using (status = 'live' or (select public.is_staff()));
create policy "stimuli: editors write" on public.stimuli for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "items: read live or staff" on public.items for select to authenticated using (status = 'live' or (select public.is_staff()));
create policy "items: editors write" on public.items for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "draws: public read" on public.draw_events for select to anon, authenticated using (true);
create policy "draws: editors write" on public.draw_events for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "settings: read" on public.app_settings for select to authenticated using (true);
create policy "settings: admins write" on public.app_settings for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "flags: read" on public.feature_flags for select to anon, authenticated using (true);
create policy "flags: admins write" on public.feature_flags for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
