-- Parlé 7 · demo calls under control: reminders for the learner (day before, about 3 hours before, about 30 minutes before), reminders for the
-- teacher (confirm it, it starts soon, did they come?), one-tap "didn't come" with an automatic e-mail, and every demo in Admin → Instructors → Demos.
set local search_path = public, private, extensions;

create or replace function pg_temp.patch(p_fn regprocedure, p_from text, p_to text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_fn);
begin
  if position(p_to in d) > 0 then return; end if; -- already done
  if (length(d) - length(replace(d, p_from, ''))) <> length(p_from) then raise exception '% changed: check by hand (%)', p_fn, left(p_from, 60); end if;
  execute replace(d, p_from, p_to);
end $$;

alter table public.instructor_sessions
  add column if not exists confirmed_at timestamptz,
  add column if not exists outcome text check (outcome in ('came', 'missed', 'unconfirmed', 'called_off')),
  add column if not exists outcome_at timestamptz,
  add column if not exists outcome_final boolean not null default false; -- the learner and the team were told: no more undo
create index if not exists instructor_sessions_demo on public.instructor_sessions (starts_at) where demo;

-- what was sent about each demo, once each. "t_…" = to the teacher
create table if not exists public.instructor_demo_mail (
  session_id uuid not null references public.instructor_sessions(id) on delete cascade,
  kind text not null check (kind in ('confirmed', 'day', 'hours', 'soon', 'missed', 'dropped', 'off', 't_confirm', 't_last', 't_soon', 't_tell')),
  at timestamptz not null default now(),
  primary key (session_id, kind));
alter table public.instructor_demo_mail enable row level security;
revoke all on public.instructor_demo_mail from public, anon, authenticated;

alter table public.instructor_events drop constraint if exists instructor_events_kind_check;
alter table public.instructor_events add constraint instructor_events_kind_check
  check (kind in ('account', 'signed', 'review', 'published', 'changed', 'hidden', 'shown', 'request', 'sale', 'hosting', 'money', 'video', 'demo'));

select pg_temp.patch('private.instr_session(public.instructor_sessions, text)', $a$'demo', case when s.demo then true end,$a$,
  $b$'demo', case when s.demo then true end, 'outcome', s.outcome, 'outcome_at', s.outcome_at,$b$);

-- the teacher says whether the learner came: from 5 minutes after the start, for two weeks; it can be changed until the learner was told
select pg_temp.patch('private.instr_act(uuid, text, text, text)', $a$    if s.status = 'scheduled' and p_action = 'accept' and p_by = 'instructor' and s.demo and not past then$a$,
  $b$    if p_action in ('came', 'missed', 'undo') then
      if p_by <> 'instructor' or not s.demo or s.meet_url is null or s.outcome_final or now() < s.starts_at + interval '5 minutes' or now() > s.starts_at + interval '14 days'
         or (s.outcome is null and (s.status <> 'scheduled' or p_action = 'undo')) then raise exception 'bad_state' using errcode = '22023'; end if;
      update public.instructor_sessions set outcome = nullif(p_action, 'undo'), outcome_at = case when p_action <> 'undo' then now() end,
        status = case p_action when 'came' then 'done' when 'missed' then 'cancelled' else 'scheduled' end where id = s.id;
      return;
    end if;
    if s.status = 'scheduled' and p_action = 'accept' and p_by = 'instructor' and s.demo and not past then$b$);
select pg_temp.patch('private.instr_act(uuid, text, text, text)', $a$update public.instructor_sessions set meet_url = meet where id = s.id;$a$,
  $b$update public.instructor_sessions set meet_url = meet, confirmed_at = now() where id = s.id;$b$);

-- the teacher calls a demo off: the learner gets an e-mail, not only a notification
select pg_temp.patch('private.instr_act(uuid, text, text, text)', $a$      if p_by = 'instructor' and s.order_id is not null then delete$a$,
  $b$      if p_by = 'instructor' and s.demo then update public.instructor_sessions set outcome = 'called_off', outcome_at = now(), outcome_final = true where id = s.id; end if;
      if p_by = 'instructor' and s.order_id is not null then delete$b$);

select pg_temp.patch('public.instructor_portal_act(text, uuid, jsonb)', $a$(p->>'status') not in ('done', 'cancelled') then$a$, $b$coalesce(p->>'status', '') not in ('done', 'cancelled', 'came', 'missed', 'undo') then$b$);
select pg_temp.patch('public.instructor_portal_act(text, uuid, jsonb)', $a$when p->>'status' = 'done' then 'done' else 'cancel' end$a$, $b$when p->>'status' = 'cancelled' then 'cancel' else p->>'status' end$b$);

-- demos that started and wait for the teacher's answer (or were answered a moment ago: undo)
select pg_temp.patch('public.instructor_portal(text)', $a$    'reviews', coalesce($a$, $b$    'demos', coalesce((select jsonb_agg(private.instr_session(s, 'instructor') || jsonb_build_object('thread_id', s.thread_id, 'learner', private.instr_learner(t.learner_id)) order by s.starts_at desc)
                 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.demo and s.meet_url is not null
                  and s.starts_at between now() - interval '14 days' and now() - interval '5 minutes' and not s.outcome_final
                  and ((s.outcome is null and s.status = 'scheduled') or s.outcome_at > now() - interval '5 minutes')), '[]'::jsonb),
    'reviews', coalesce($b$);

-- booking: the teacher hears about it at once, with the time; two missed demos in 60 days close free demos
select pg_temp.patch('public.instructor_demo_book(uuid, uuid, timestamptz)', $a$  if p_starts < now() + interval '11 hours'$a$,
  $b$  if (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.learner_id = p_user and s.outcome = 'missed' and s.starts_at > now() - interval '60 days') >= 2 then
    raise exception 'demo_missed' using errcode = '22023';
  end if;
  if p_starts < now() + interval '11 hours'$b$);
select pg_temp.patch('public.instructor_demo_book(uuid, uuid, timestamptz)', $a$  return jsonb_build_object('thread', tid);$a$,
  $b$  perform private.demo_mail_teacher(sid, 'demo_asked');
  update public.instructors set notified_at = now() where id = i.id; -- this e-mail replaces the "1 new message" one
  return jsonb_build_object('thread', tid);$b$);

create or replace function private.demo_mail_teacher(p_session uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
  select private.instr_mail(t.instructor_id, p_kind, jsonb_build_object('learner', private.instr_learner(t.learner_id)->>'name', 'learner_zone', private.instr_zone((select p.timezone from public.profiles p where p.id = t.learner_id)),
      'starts_at', s.starts_at, 'timezone', private.instr_zone(i.timezone), 'thread', t.id))
    from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id join public.instructors i on i.id = t.instructor_id where s.id = p_session and i.email is not null $$;

/** Every 15 minutes: closes what has to be closed, puts the teachers' e-mails in their outbox and hands out the learners' ones, each once. */
create or replace function public.demo_mail_claim(p_limit int default 40) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; res jsonb;
begin
  -- an hour before the start and still not confirmed: nobody should wait in front of an empty screen
  for r in update public.instructor_sessions s set status = 'cancelled', outcome = 'unconfirmed', outcome_at = now(), outcome_final = true
            where s.demo and s.status = 'scheduled' and s.meet_url is null and s.starts_at between now() - interval '12 hours' and now() + interval '60 minutes' returning s.* loop
    perform private.demo_tell(r.id, 'did not confirm the demo with');
  end loop;
  -- five minutes to undo, then the learner and the team are told
  for r in update public.instructor_sessions s set outcome_final = true where s.demo and s.outcome in ('came', 'missed') and not s.outcome_final and s.outcome_at < now() - interval '5 minutes' returning s.* loop
    if r.outcome = 'missed' then perform private.demo_tell(r.id, 'reported a no-show:'); end if;
  end loop;
  -- teachers
  for r in with due as (
      select s.id, case
          when s.status <> 'scheduled' then null
          when s.meet_url is null and s.starts_at between now() + interval '1 hour' and now() + interval '4 hours' then 't_last'
          when s.meet_url is null and s.starts_at between now() + interval '4 hours' and now() + interval '26 hours' and s.created_at < now() - interval '5 hours' then 't_confirm'
          when s.meet_url is not null and s.starts_at between now() + interval '10 minutes' and now() + interval '65 minutes' then 't_soon'
          when s.meet_url is not null and s.outcome is null and s.starts_at between now() - interval '4 days' and now() - interval '45 minutes' then 't_tell' end as kind
        from public.instructor_sessions s where s.demo and s.starts_at between now() - interval '4 days' and now() + interval '26 hours'),
    ins as (insert into public.instructor_demo_mail (session_id, kind) select id, kind from due where kind is not null on conflict do nothing returning session_id, kind)
    select * from ins loop
    perform private.demo_mail_teacher(r.session_id, case r.kind when 't_soon' then 'demo_soon' when 't_tell' then 'demo_tell' else 'demo_confirm' end);
  end loop;
  -- learners
  with due as (
    select s.id, s.starts_at, case
        when s.outcome in ('missed', 'unconfirmed', 'called_off') then case when s.outcome_final and s.outcome_at > now() - interval '1 day' then case s.outcome when 'missed' then 'missed' when 'called_off' then 'off' else 'dropped' end end
        when s.status <> 'scheduled' or s.meet_url is null or s.starts_at < now() + interval '5 minutes' then null
        when s.starts_at <= now() + interval '35 minutes' then 'soon'
        when s.starts_at between now() + interval '75 minutes' and now() + interval '3 hours 10 minutes' then 'hours'
        when s.starts_at between now() + interval '6 hours' and now() + interval '24 hours' and coalesce(s.confirmed_at, s.created_at) < now() - interval '6 hours' then 'day'
        when s.confirmed_at > now() - interval '1 day' then 'confirmed' end as kind
      from public.instructor_sessions s where s.demo and s.starts_at > now() - interval '16 days'),
  pick as (select d.* from due d where d.kind is not null and not exists (select 1 from public.instructor_demo_mail m where m.session_id = d.id and m.kind = d.kind) order by d.starts_at limit p_limit),
  ins as (insert into public.instructor_demo_mail (session_id, kind) select id, kind from pick on conflict do nothing returning session_id, kind)
  select coalesce(jsonb_agg(jsonb_build_object('session', s.id, 'kind', ins.kind, 'user_id', p.id, 'email', u.email, 'name', p.display_name, 'locale', p.ui_locale, 'timezone', private.instr_zone(private.tz_of(p.id)),
      'instructor', i.name, 'slug', i.slug, 'thread', t.id, 'starts_at', s.starts_at, 'minutes', s.minutes, 'meet_url', s.meet_url,
      'missed', (select count(*) from public.instructor_sessions x join public.instructor_threads y on y.id = x.thread_id where y.learner_id = p.id and x.outcome = 'missed' and x.starts_at > now() - interval '60 days'))), '[]') into res
    from ins join public.instructor_sessions s on s.id = ins.session_id join public.instructor_threads t on t.id = s.thread_id join public.instructors i on i.id = t.instructor_id
    join public.profiles p on p.id = t.learner_id join auth.users u on u.id = p.id where not private.account_blocked(p.id);
  return res;
end $$;
create or replace function private.demo_tell(p_session uuid, p_what text) returns void language sql security definer set search_path = '' as $$
  select private.instr_tell(t.instructor_id, 'demo', initcap(left(p_what, 1)) || substr(p_what, 2) || ' ' || coalesce(private.instr_learner(t.learner_id)->>'name', 'a learner') || ', ' || to_char(s.starts_at at time zone 'America/Toronto', 'FMDy FMDD Mon, FMHH12:MI am') || ' Toronto time. The learner gets an e-mail.')
    from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where s.id = p_session $$;
/** An e-mail that didn't go out is tried again on the next run, while it still makes sense. */
create or replace function public.demo_mail_unsent(p_session uuid, p_kind text) returns void language sql security definer set search_path = '' as $$
  delete from public.instructor_demo_mail where session_id = p_session and kind = p_kind $$;

-- demos of the past that nobody confirmed: closed quietly, so those learners can book again
with old as (update public.instructor_sessions set status = 'cancelled', outcome = 'unconfirmed', outcome_at = starts_at, outcome_final = true
              where demo and status = 'scheduled' and meet_url is null and starts_at < now() returning id)
insert into public.instructor_demo_mail (session_id, kind) select id, 'dropped' from old on conflict do nothing;

-- staff
create or replace function public.admin_demos() returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(x.j order by x.starts_at desc) from (
    select s.starts_at, jsonb_build_object('id', s.id, 'starts_at', s.starts_at, 'booked_at', s.created_at, 'confirmed', s.meet_url is not null, 'status', s.status, 'outcome', s.outcome, 'outcome_at', s.outcome_at, 'final', s.outcome_final,
        'instructor_id', i.id, 'instructor', i.name, 'photo_path', i.photo_path, 'learner_id', p.id, 'learner', coalesce(nullif(p.display_name, ''), u.email, 'Learner'),
        'sent', coalesce((select jsonb_agg(m.kind order by m.at) from instructor_demo_mail m where m.session_id = s.id), '[]')) j
      from instructor_sessions s join instructor_threads t on t.id = s.thread_id join instructors i on i.id = t.instructor_id join profiles p on p.id = t.learner_id left join auth.users u on u.id = p.id
     where s.demo order by s.starts_at desc limit 300) x), '[]');
end $$;
create or replace function public.admin_demo_set(p_id uuid, p_outcome text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s instructor_sessions;
begin
  perform private.admin_require('users.manage');
  select * into s from instructor_sessions where id = p_id and demo for update;
  if s.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_outcome is null or p_outcome not in ('came', 'missed') then raise exception 'validation' using errcode = '22023'; end if;
  if s.meet_url is null or s.starts_at > now() or s.outcome = 'called_off' or (s.outcome is null and s.status = 'cancelled') then raise exception 'bad_state' using errcode = '22023'; end if;
  update instructor_sessions set outcome = p_outcome, outcome_at = now(), outcome_final = false, status = case p_outcome when 'came' then 'done' else 'cancelled' end where id = p_id;
  perform private.audit('instructor.demo', (select learner_id from instructor_threads where id = s.thread_id), jsonb_build_object('outcome', s.outcome), jsonb_build_object('outcome', p_outcome), 'Demo attendance', p_id::text);
end $$;

do $$ declare f regprocedure; begin
  foreach f in array array['private.demo_mail_teacher(uuid, text)', 'private.demo_tell(uuid, text)', 'public.demo_mail_claim(int)', 'public.demo_mail_unsent(uuid, text)', 'public.admin_demos()', 'public.admin_demo_set(uuid, text)']::regprocedure[] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;
grant execute on function public.demo_mail_claim(int), public.demo_mail_unsent(uuid, text) to service_role;
grant execute on function public.admin_demos(), public.admin_demo_set(uuid, text) to authenticated;
