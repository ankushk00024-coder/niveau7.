-- French from zero: lessons 1-4 are free, the rest (and the final test) need a plan.
-- Same list as FREE_LESSONS in apps/web/lib/course/access.ts. A lesson finished earlier can always be repeated.
create or replace function private.course_free(p_lesson text) returns boolean
language sql immutable set search_path = '' as $$
  select p_lesson = any (array['u1l1', 'u1l2', 'u1l3', 'u1l4'])
$$;
revoke execute on function private.course_free(text) from public;

create or replace function private.course_open(p_user uuid, p_lesson text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.course_free(p_lesson) or private.billing_has_access(p_user)
      or exists (select 1 from public.practice_results r where r.user_id = p_user and r.module = 'basics' and r.completed
                    and r.ref like 'basics:%' and split_part(r.ref, ':', 2) = p_lesson)
      -- the final test stays open for whoever has finished all 28 lessons
      or (p_lesson = 'final' and 28 <= (select count(distinct split_part(r.ref, ':', 2)) from public.practice_results r
            where r.user_id = p_user and r.module = 'basics' and r.completed and r.ref ~ '^basics:u[1-7]l[1-4]:'))
$$;
revoke execute on function private.course_open(uuid, text) from public;

-- unchanged except for the course check
create or replace function public.practice_record(p jsonb) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); k text := p->>'kind'; sk text := p->>'skill'; n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return; end if;
  if k not in ('practice', 'exam', 'diagnostic') then raise exception 'validation' using errcode = '22023'; end if;
  -- a course lesson that needs a plan is not recorded for a free learner
  if coalesce(p->>'ref', '') like 'basics:%' and not private.course_open(uid, split_part(p->>'ref', ':', 2)) then return; end if;
  select count(*) into n from public.practice_results where user_id = uid and created_at > now() - interval '1 day';
  if n >= 400 then return; end if;
  insert into public.practice_results (user_id, kind, module, skill, exam, score, correct, total, duration_s, completed, ref)
  values (uid, k, private.known_module(coalesce(p->>'module', 'other')),
          case when sk in ('listening', 'reading', 'writing', 'speaking') then sk end,
          case when (p->>'exam') ~ '^[A-Z_]{3,20}$' then p->>'exam' end,
          case when (p->>'score') ~ '^[0-9]+(\.[0-9]+)?$' and (p->>'score')::numeric between 0 and 12 then round((p->>'score')::numeric, 1) end,
          case when (p->>'correct') ~ '^[0-9]{1,4}$' then (p->>'correct')::int end,
          case when (p->>'total') ~ '^[0-9]{1,3}$' and (p->>'total')::int <= 500 then (p->>'total')::int end,
          case when (p->>'duration_s') ~ '^[0-9]{1,5}$' and (p->>'duration_s')::int <= 21600 then (p->>'duration_s')::int end,
          coalesce((p->>'completed') <> 'false', true),
          left(p->>'ref', 80))
  on conflict (user_id, ref) do nothing;
end $$;
