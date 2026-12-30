-- In a conversation, each side sees what the other person's clock says at a session's time (never the learner's place). Apply once the
-- privacy page says so.
create or replace function private.instr_learner(p_user uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'),
    'exam', (select g.exam::text from public.goals g where g.user_id = p.id and g.is_active limit 1),
    'exam_date', (select g.exam_date from public.goals g where g.user_id = p.id and g.is_active limit 1),
    'timezone', private.instr_zone(p.timezone),
    'since', p.created_at)
    from public.profiles p where p.id = p_user $$;

create or replace function public.learner_thread(p_thread uuid, p_after bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.instructor_threads; i public.instructors;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into t from public.instructor_threads where id = p_thread and learner_id = uid;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.instr_months_open(o.id) from public.instructor_orders o where o.thread_id = t.id and o.monthly and o.status = 'active';
  select * into i from public.instructors where id = t.instructor_id;
  if t.learner_unread > 0 then update public.instructor_threads set learner_unread = 0 where id = t.id; end if;
  return jsonb_build_object('id', t.id, 'status', t.status,
    'instructor', jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'photo_path', i.photo_path, 'headline', i.headline, 'status', i.status, 'timezone', i.timezone),
    'messages', private.instr_messages(t.id, p_after, 'learner'),
    'notes', case when coalesce(p_after, 0) = 0 then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'created_at', n.created_at)
                        order by n.created_at desc) from public.instructor_notes n where n.thread_id = t.id), '[]'::jsonb) end) || private.instr_thread_more(t.id, 'learner');
end $$;
