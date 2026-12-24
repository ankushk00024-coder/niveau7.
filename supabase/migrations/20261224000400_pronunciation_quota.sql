-- Pronunciation checks a day (24 Dec 2026): 15 for everyone, set for the Lingolix free tier, blocked paying learners after one
-- lesson of Guided Speaking with a few retries. Our AI listener does the checks since 15 Dec: 300 on a plan, 40 free, 600 staff.
create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return false; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60 
                     when 'pronunciation' then case when public.is_editor() then 600 when private.billing_tier(uid) <> 'free' then 300 else 40 end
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
