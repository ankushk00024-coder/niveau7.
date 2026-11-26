-- Niveau 7 · 0012 · daily quota for sound-based pronunciation scoring (Lingolix; free tier = 15 audio minutes / month)
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check check (kind in ('writing','examiner','speaking','content','coach','pronunciation'));

create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60
                     when 'pronunciation' then 15
                     when 'content' then case when public.is_editor() then 200 else 0 end else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;
revoke execute on function public.ai_quota_take(text) from public, anon;
grant execute on function public.ai_quota_take(text) to authenticated;
