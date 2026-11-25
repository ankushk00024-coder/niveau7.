-- Niveau 7 · 0005 · speaking, community, notifications, bandit, story, shadow, L1 glossaries (PRD §7.6–7.7)

-- ── speaking ───────────────────────────────────────────────────────────────────
create table public.speaking_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  blueprint_id text references public.task_blueprints(id),
  scenario_ref text,
  persona text,
  accent text,
  mode text not null default 'exam' check (mode in ('exam','confidence','story','duel')),
  pressure_level smallint not null default 3 check (pressure_level between 1 and 5),
  voice_provider text check (voice_provider in ('turn','realtime')),
  private_no_score boolean not null default false,
  state jsonb,
  attempt_id uuid references public.attempts(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  mock_id uuid references public.mocks(id) on delete set null,
  status text not null default 'active' check (status in ('active','ended','abandoned')),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index speaking_sessions_user on public.speaking_sessions(user_id, started_at desc);
create index speaking_sessions_attempt on public.speaking_sessions(attempt_id);
create index speaking_sessions_blueprint on public.speaking_sessions(blueprint_id);
create index speaking_sessions_mission on public.speaking_sessions(mission_id);
create index speaking_sessions_mock on public.speaking_sessions(mock_id);

create table public.speaking_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.speaking_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  idx int not null,
  speaker text not null check (speaker in ('examiner','learner')),
  text text check (length(text) <= 5000),
  input text check (input in ('voice','typed')),
  audio_path text,
  started_ms int, ended_ms int,
  stt_confidence numeric,
  words jsonb,
  created_at timestamptz not null default now(),
  unique (session_id, idx)
);
create index speaking_turns_user on public.speaking_turns(user_id);

create table public.latency_logs (
  id bigint generated always as identity primary key,
  session_id uuid references public.speaking_sessions(id) on delete cascade,
  blueprint_id text,
  provider text check (provider in ('turn','realtime')),
  stt_ms int, llm_ms int, tts_ms int, total_ms int,
  at timestamptz not null default now()
);
create index latency_logs_session on public.latency_logs(session_id);
create index latency_logs_time on public.latency_logs(at desc);

-- ── squads ─────────────────────────────────────────────────────────────────────
create table public.squads (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  exam public.exam_type,
  exam_window_start date, exam_window_end date,
  max_members smallint not null default 6 check (max_members between 2 and 6),
  created_at timestamptz not null default now()
);
create table public.squad_members (
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  show_levels boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (squad_id, user_id)
);
create index squad_members_user on public.squad_members(user_id);
create table public.squad_messages (
  id bigint generated always as identity primary key,
  squad_id uuid not null references public.squads(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  body text not null check (length(body) between 1 and 1000),
  kind text not null default 'chat' check (kind in ('chat','system','clip')),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index squad_messages_squad on public.squad_messages(squad_id, created_at);
create index squad_messages_user on public.squad_messages(user_id);

create table public.user_blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);
create index user_blocks_blocked on public.user_blocks(blocked);

-- reports from learners + automatic moderator flags (squad chat, duels, theme notes)
create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles(id) on delete set null,
  target_kind text not null check (target_kind in ('squad_message','duel_submission','theme_report','profile')),
  target_id text not null,
  reasons text[] not null default '{}',
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at timestamptz not null default now()
);
create index moderation_reports_reporter on public.moderation_reports(reporter);
create index moderation_reports_status on public.moderation_reports(status, created_at desc);

-- helper: is the current user in this squad? (security definer avoids RLS recursion)
create or replace function public.in_squad(sq uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.squad_members m where m.squad_id = sq and m.user_id = (select auth.uid()))
$$;
revoke execute on function public.in_squad(uuid) from anon;

-- ── notifications, nudges, bandit ──────────────────────────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title_en text, title_fr text, body_en text, body_fr text,
  href text,
  arm text,
  bucket text,
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  opened_at timestamptz,
  reward numeric
);
create index notifications_user on public.notifications(user_id, sent_at desc);

create table public.bandit_state (
  arm text not null,
  bucket text not null,
  alpha numeric not null default 1,
  beta numeric not null default 1,
  pulls int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (arm, bucket)
);

-- ── Canada Life story, Shadow Studio, L1 glossary reviews ─────────────────────
create table public.story_episodes (
  id text primary key,
  season int not null, number int not null,
  city text, title_fr text, title_en text,
  graph jsonb not null,
  live boolean not null default false,
  version int not null default 1,
  updated_at timestamptz not null default now()
);
create trigger story_episodes_updated_at before update on public.story_episodes for each row execute function public.set_updated_at();

create table public.story_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  episode_id text not null references public.story_episodes(id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress','completed')),
  node text,
  history text[] not null default '{}',
  tasks jsonb not null default '{}',
  started_at timestamptz, completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, episode_id)
);
create index story_progress_episode on public.story_progress(episode_id);
create table public.story_memory (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  facts jsonb not null default '{}',
  bonds jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.shadow_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  sentence_ref text not null,
  input text not null check (input in ('voice','typed')),
  heard text,
  accuracy numeric check (accuracy between 0 and 100),
  phonemes jsonb, words jsonb,
  duration_ms int, model_ms int, pace numeric, wpm numeric,
  created_at timestamptz not null default now()
);
create index shadow_attempts_user on public.shadow_attempts(user_id, created_at desc);

create table public.glossary_reviews (
  l1 text not null,
  key text not null,
  status text not null default 'draft' check (status in ('draft','approved','needs_fix')),
  note text,
  reviewer uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  primary key (l1, key)
);
create index glossary_reviews_reviewer on public.glossary_reviews(reviewer);

-- ── RLS ────────────────────────────────────────────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['speaking_sessions','speaking_turns','notifications','story_progress','story_memory','shadow_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "%s: read own or staff" on public.%I for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()))', t, t);
    execute format('create policy "%s: insert own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t, t);
    execute format('create policy "%s: update own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t, t);
  end loop;
end $$;

alter table public.latency_logs enable row level security;
create policy "latency: staff read" on public.latency_logs for select to authenticated using ((select public.is_staff()));

alter table public.squads enable row level security;
create policy "squads: members or staff read" on public.squads for select to authenticated using ((select public.in_squad(id)) or (select public.is_staff()));
alter table public.squad_members enable row level security;
create policy "squad members: co-members read" on public.squad_members for select to authenticated using ((select public.in_squad(squad_id)) or (select public.is_staff()));
create policy "squad members: leave" on public.squad_members for delete to authenticated using (user_id = (select auth.uid()));
create policy "squad members: own visibility" on public.squad_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.squad_members from authenticated;
grant update (show_levels) on public.squad_members to authenticated;
alter table public.squad_messages enable row level security;
create policy "squad messages: members read" on public.squad_messages for select to authenticated
  using (((select public.in_squad(squad_id)) and not hidden) or (select public.is_staff()));
create policy "squad messages: members post" on public.squad_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and kind = 'chat' and (select public.in_squad(squad_id)));
create policy "squad messages: staff moderate" on public.squad_messages for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

alter table public.user_blocks enable row level security;
create policy "blocks: own" on public.user_blocks for all to authenticated using (blocker = (select auth.uid())) with check (blocker = (select auth.uid()));
alter table public.moderation_reports enable row level security;
create policy "reports: file own" on public.moderation_reports for insert to authenticated with check (reporter = (select auth.uid()) and status = 'open');
create policy "reports: staff read" on public.moderation_reports for select to authenticated using ((select public.is_staff()));
create policy "reports: staff action" on public.moderation_reports for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

alter table public.bandit_state enable row level security;
create policy "bandit: staff read" on public.bandit_state for select to authenticated using ((select public.is_staff()));

alter table public.story_episodes enable row level security;
create policy "episodes: read live or staff" on public.story_episodes for select to authenticated using (live or (select public.is_staff()));
create policy "episodes: editors write" on public.story_episodes for all to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));

alter table public.glossary_reviews enable row level security;
create policy "glossary: read" on public.glossary_reviews for select to authenticated using (true);
create policy "glossary: staff review" on public.glossary_reviews for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
