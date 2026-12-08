-- Parlé 7 · Soya AI, the French tutor (8 Dec 2026).
-- Conversations and messages belong to one learner (RLS: own rows only). The server route works as the learner
-- (their JWT): soya_prepare stores the question and returns the context; soya_reply stores the answer.
-- Nothing here is readable by other learners; staff see only counts (no message content) through admin functions.

create table if not exists public.soya_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Nouvelle conversation' check (char_length(title) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists soya_conversations_user_idx on public.soya_conversations (user_id, updated_at desc);

create table if not exists public.soya_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.soya_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);
create index if not exists soya_messages_conv_idx on public.soya_messages (conversation_id, id);
create index if not exists soya_messages_user_day_idx on public.soya_messages (user_id, created_at) where role = 'user';

create table if not exists public.soya_user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  french_level text check (french_level in ('A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  preferred_explanation_language text not null default 'hinglish' check (preferred_explanation_language in ('hinglish', 'hindi', 'english', 'french')),
  exam_target text check (exam_target in ('TCF_CANADA', 'TEF_CANADA', 'TCF_TP', 'TCF_IRN', 'TEF_IRN', 'DELF', 'DALF', 'NONE')),
  learning_preferences jsonb not null default '{}'::jsonb check (pg_column_size(learning_preferences) < 4000),
  updated_at timestamptz not null default now()
);

alter table public.soya_conversations enable row level security;
alter table public.soya_messages enable row level security;
alter table public.soya_user_preferences enable row level security;

drop policy if exists soya_conv_own on public.soya_conversations;
create policy soya_conv_own on public.soya_conversations for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists soya_conv_del on public.soya_conversations;
create policy soya_conv_del on public.soya_conversations for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists soya_conv_upd on public.soya_conversations;
create policy soya_conv_upd on public.soya_conversations for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists soya_msg_own on public.soya_messages;
create policy soya_msg_own on public.soya_messages for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists soya_pref_own on public.soya_user_preferences;
create policy soya_pref_own on public.soya_user_preferences for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists soya_pref_ins on public.soya_user_preferences;
create policy soya_pref_ins on public.soya_user_preferences for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists soya_pref_upd on public.soya_user_preferences;
create policy soya_pref_upd on public.soya_user_preferences for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete, update (title) on public.soya_conversations to authenticated;
grant select on public.soya_messages to authenticated;
grant select, insert, update on public.soya_user_preferences to authenticated;

-- daily quota kind for Soya messages
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('writing','examiner','speaking','content','coach','pronunciation','translate','mock','tts','stt','soya'));

create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return false; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60 when 'pronunciation' then 15
                     when 'content' then case when public.is_editor() then 200 else 0 end
                     when 'mock' then case when private.billing_tier(uid) = 'pro' or public.is_editor() then 16 else 0 end
                     when 'tts' then case when public.is_editor() then 400 when private.billing_tier(uid) = 'pro' then 120 else 40 end
                     when 'stt' then case when public.is_editor() then 600 when private.billing_tier(uid) <> 'free' then 300 else 60 end
                     when 'soya' then case when public.is_editor() then 500 when private.billing_tier(uid) <> 'free' then 150 else 25 end
                     else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;

/**
 * Stores the learner's question (or, for "regenerate", drops the last answer) and returns what the tutor needs:
 * the conversation id, the recent history (oldest first, at most 16 turns) and the learner's saved preferences.
 */
create or replace function public.soya_prepare(p_conversation uuid, p_text text, p_regenerate boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); cid uuid := p_conversation; t text := btrim(coalesce(p_text, '')); hist jsonb; prefs jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'blocked' using errcode = '42501'; end if;
  if cid is not null and not exists (select 1 from soya_conversations where id = cid and user_id = uid) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_regenerate then
    if cid is null then raise exception 'validation' using errcode = '22023'; end if;
    delete from soya_messages where id = (select max(id) from soya_messages where conversation_id = cid and role = 'assistant')
      and id > coalesce((select max(id) from soya_messages where conversation_id = cid and role = 'user'), 0);
    if not exists (select 1 from soya_messages where conversation_id = cid and role = 'user') then raise exception 'validation' using errcode = '22023'; end if;
  else
    if char_length(t) < 1 or char_length(t) > 4000 then raise exception 'validation' using errcode = '22023'; end if;
    if cid is null then
      insert into soya_conversations (user_id, title) values (uid, left(regexp_replace(t, '\s+', ' ', 'g'), 60)) returning id into cid;
    end if;
    insert into soya_messages (conversation_id, user_id, role, content) values (cid, uid, 'user', t);
    update soya_conversations set updated_at = now() where id = cid;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('role', role, 'content', content) order by id), '[]'::jsonb) into hist
    from (select id, role, content from soya_messages where conversation_id = cid order by id desc limit 16) h;
  select to_jsonb(p) - 'user_id' into prefs from soya_user_preferences p where p.user_id = uid;
  return jsonb_build_object('conversation_id', cid, 'history', hist, 'prefs', coalesce(prefs, '{}'::jsonb),
    'today', (select count(*) from soya_messages where user_id = uid and role = 'user' and created_at > now() - interval '1 day'));
end $$;

/** Stores the tutor's answer in the learner's own conversation. */
create or replace function public.soya_reply(p_conversation uuid, p_text text) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); mid bigint;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from soya_conversations where id = p_conversation and user_id = uid) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if char_length(btrim(coalesce(p_text, ''))) < 1 then raise exception 'validation' using errcode = '22023'; end if;
  insert into soya_messages (conversation_id, user_id, role, content) values (p_conversation, uid, 'assistant', left(p_text, 12000)) returning id into mid;
  update soya_conversations set updated_at = now() where id = p_conversation;
  return mid;
end $$;

revoke execute on function public.soya_prepare(uuid, text, boolean), public.soya_reply(uuid, text) from public, anon;
grant execute on function public.soya_prepare(uuid, text, boolean), public.soya_reply(uuid, text) to authenticated;

/** Staff: Soya usage counts only (never message content). */
create or replace function public.admin_soya_stats() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform private.admin_require('analytics.view');
  return jsonb_build_object(
    'learners_today', (select count(distinct user_id) from soya_messages where role = 'user' and created_at > now() - interval '1 day'),
    'questions_today', (select count(*) from soya_messages where role = 'user' and created_at > now() - interval '1 day'),
    'questions_7d', (select count(*) from soya_messages where role = 'user' and created_at > now() - interval '7 days'),
    'conversations', (select count(*) from soya_conversations));
end $$;
revoke execute on function public.admin_soya_stats() from public, anon;
grant execute on function public.admin_soya_stats() to authenticated;
