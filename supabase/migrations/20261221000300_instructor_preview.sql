-- Staff preview: a DRAFT instructor is visible to staff only (marked "preview"), so the team can try the profile and the
-- whole chat before publishing. Learners still only see live instructors.
create or replace function private.instr_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.admin_can('users.view'), false)
$$;
revoke execute on function private.instr_staff() from public, anon, authenticated;

create or replace function public.instructors_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'live', coalesce((select jsonb_agg(private.instr_public(i) || jsonb_build_object('preview', i.status = 'draft')
                        order by i.featured desc, i.published_at nulls last, i.name)
                        from public.instructors i where i.status = 'live' or (i.status = 'draft' and private.instr_staff())), '[]'::jsonb),
    'interested', exists (select 1 from public.instructor_interest x where x.user_id = auth.uid()),
    'unread', coalesce((select sum(t.learner_unread) from public.instructor_threads t where t.learner_id = auth.uid()), 0))
$$;

create or replace function public.instructor_get(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); i public.instructors;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into i from public.instructors where slug = lower(p_slug)
     and (status in ('live', 'paused') or (status = 'draft' and private.instr_staff()));
  if i.id is null then return null; end if;
  return private.instr_public(i) || jsonb_build_object('bio', i.bio, 'teaching_style', i.teaching_style, 'availability', i.availability,
    'intro_video_url', i.intro_video_url, 'qualifications', i.qualifications, 'results', i.results, 'timezone', i.timezone,
    'status', i.status, 'preview', i.status = 'draft',
    'review_list', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'), 'rating', r.rating,
                     'body', r.body, 'created_at', r.created_at, 'me', r.learner_id = uid) order by r.created_at desc)
                     from (select * from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden order by r.created_at desc limit 20) r
                     join public.profiles p on p.id = r.learner_id), '[]'::jsonb),
    'my_thread', (select t.id from public.instructor_threads t where t.instructor_id = i.id and t.learner_id = uid),
    'can_review', exists (select 1 from public.instructor_threads t join public.instructor_sessions s on s.thread_id = t.id
                          where t.instructor_id = i.id and t.learner_id = uid and s.status <> 'cancelled' and s.starts_at < now()));
end $$;

create or replace function public.instructor_connect(p_instructor uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); i public.instructors; tid uuid; msg jsonb;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into i from public.instructors where id = p_instructor;
  if i.id is null or not (i.status = 'live' or (i.status = 'draft' and private.instr_staff())) then
    raise exception 'not_available' using errcode = '22023';
  end if;
  select id into tid from public.instructor_threads where instructor_id = i.id and learner_id = uid;
  if tid is null then
    if (select count(*) from public.instructor_threads where learner_id = uid and created_at > now() - interval '1 day') >= 5 then
      raise exception 'rate_limited' using errcode = '54000';
    end if;
    insert into public.instructor_threads (instructor_id, learner_id) values (i.id, uid) returning id into tid;
    insert into public.instructor_messages (thread_id, sender, kind, body)
    values (tid, 'system', 'system', 'connected');
  end if;
  msg := private.instr_post(tid, 'learner', p_body);
  return jsonb_build_object('thread', tid, 'message', msg);
end $$;
