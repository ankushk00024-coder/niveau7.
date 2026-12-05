-- Natural-voice listening clips (5 Dec 2026). Each clip is recorded once by the server (Gemini speech) and stored in the
-- public `listen-audio` bucket under a hash of its text; every learner then plays the same file. Only the server (secret
-- key) writes; anyone can read a file whose name they know (the clips are the app's own practice content).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listen-audio', 'listen-audio', true, 26214400, array['audio/wav'])
on conflict (id) do update set public = true, file_size_limit = 26214400, allowed_mime_types = array['audio/wav'];

-- new recordings per learner per day (replaying a stored clip is free)
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('writing','examiner','speaking','content','coach','pronunciation','translate','mock','tts'));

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
                     else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;
