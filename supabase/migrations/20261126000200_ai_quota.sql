-- Niveau 7 · 0011 · per-user daily AI quota (Model Gateway). The /api/ai/* routes call ai_quota_take() with the
-- learner's own JWT before every model call, so a leaked session can't drain the provider key.
create table public.ai_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default current_date,
  kind text not null check (kind in ('writing','examiner','speaking','content','coach')),
  n int not null default 0,
  primary key (user_id, day, kind)
);
alter table public.ai_usage enable row level security;
create policy "ai_usage: read own or staff" on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
-- no insert/update/delete policies: only ai_quota_take() writes

create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60
                     when 'content' then case when public.is_editor() then 200 else 0 end else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;
revoke execute on function public.ai_quota_take(text) from public, anon;
grant execute on function public.ai_quota_take(text) to authenticated;
