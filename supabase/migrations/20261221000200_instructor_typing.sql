-- "… is typing" dots for instructor chats. Ephemeral: one timestamp per side on the thread, no message rows.
-- The other side is "typing" when their stamp is < 6 s old and newer than their last message (sending ends typing).
alter table public.instructor_threads add column if not exists learner_typing_at timestamptz;
alter table public.instructor_threads add column if not exists instructor_typing_at timestamptz;

create or replace function private.instr_typing(p_thread uuid, p_me text, p_typing boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare t public.instructor_threads; other_at timestamptz; other_last timestamptz;
begin
  select * into t from public.instructor_threads where id = p_thread;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_typing and t.status = 'open' then
    if p_me = 'learner' and (t.learner_typing_at is null or t.learner_typing_at < now() - interval '1.5 seconds') then
      update public.instructor_threads set learner_typing_at = now() where id = p_thread;
    elsif p_me = 'instructor' and (t.instructor_typing_at is null or t.instructor_typing_at < now() - interval '1.5 seconds') then
      update public.instructor_threads set instructor_typing_at = now() where id = p_thread;
    end if;
  end if;
  other_at := case when p_me = 'learner' then t.instructor_typing_at else t.learner_typing_at end;
  if other_at is null or other_at < now() - interval '6 seconds' then return false; end if;
  select max(m.created_at) into other_last from public.instructor_messages m
   where m.thread_id = p_thread and m.sender = case when p_me = 'learner' then 'instructor' else 'learner' end;
  return other_last is null or other_at > other_last;
end $$;

create or replace function public.learner_thread_typing(p_thread uuid, p_typing boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not exists (select 1 from public.instructor_threads where id = p_thread and learner_id = uid) then raise exception 'not_found' using errcode = 'P0002'; end if;
  return private.instr_typing(p_thread, 'learner', coalesce(p_typing, false) and not private.account_blocked(uid));
end $$;

create or replace function public.instructor_portal_typing(p_hash text, p_thread uuid, p_typing boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare i public.instructors;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null or not exists (select 1 from public.instructor_threads where id = p_thread and instructor_id = i.id) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return private.instr_typing(p_thread, 'instructor', coalesce(p_typing, false));
end $$;

revoke execute on function private.instr_typing(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.learner_thread_typing(uuid, boolean) from public, anon;
grant execute on function public.learner_thread_typing(uuid, boolean) to authenticated;
revoke execute on function public.instructor_portal_typing(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.instructor_portal_typing(text, uuid, boolean) to service_role;
