-- Parlé 7 · marketing material for teachers (Jatin, 29 Dec). First item: a personal welcome script to read on camera.
-- The team writes it (draft), sends it (e-mail + Marketing tab), the teacher sends back a link to their video, the team says "looks good" or what to change.
create table if not exists public.instructor_marketing (
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  item text not null default 'welcome' check (item in ('welcome')),
  script jsonb not null check (jsonb_typeof(script) = 'object' and length(script::text) <= 12000),
  status text not null default 'draft' check (status in ('draft', 'sent', 'received', 'changes', 'accepted')),
  sent_at timestamptz,
  seen_at timestamptz,
  video_url text check (video_url ~ '^https://' and length(video_url) <= 500),
  instagram text check (instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  consent_at timestamptz, -- when they allowed us to edit and post it
  video_at timestamptz,
  note text check (length(note) <= 2000),
  updated_at timestamptz not null default now(),
  primary key (instructor_id, item)
);
alter table public.instructor_marketing enable row level security;
revoke all on public.instructor_marketing from anon, authenticated;

alter table public.instructor_events drop constraint if exists instructor_events_kind_check;
alter table public.instructor_events add constraint instructor_events_kind_check
  check (kind in ('account', 'signed', 'review', 'published', 'changed', 'hidden', 'shown', 'request', 'sale', 'hosting', 'money', 'video'));
create or replace function private.instr_tell(p_instructor uuid, p_kind text, p_note text default null, p_changes jsonb default '[]', p_request uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.instructor_events; merged jsonb; who text;
begin
  if p_kind = 'changed' and p_note is null then
    if jsonb_array_length(p_changes) = 0 then return; end if;
    select * into e from public.instructor_events x where x.instructor_id = p_instructor and x.kind = 'changed' and x.note is null and x.mailed_at is null
       and x.updated_at > now() - interval '30 minutes' order by x.updated_at desc limit 1 for update;
    if e.id is not null then -- first "before", last "after"; a field put back as it was disappears
      select coalesce(jsonb_agg(y.c order by y.n), '[]') into merged from (
        select jsonb_build_object('field', coalesce(n.c->>'field', o.c->>'field'), 'from', coalesce(o.c->'from', n.c->'from'), 'to', coalesce(n.c->'to', o.c->'to')) c, coalesce(o.i, 1000 + n.i) n
          from jsonb_array_elements(e.changes) with ordinality o(c, i) full join jsonb_array_elements(p_changes) with ordinality n(c, i) on n.c->>'field' = o.c->>'field') y
       where y.c->>'from' is distinct from y.c->>'to';
      if jsonb_array_length(merged) = 0 then delete from public.instructor_events where id = e.id;
      else update public.instructor_events set changes = merged, updated_at = now(), read = false where id = e.id; end if;
      return;
    end if;
  end if;
  insert into public.instructor_events (instructor_id, kind, note, changes, request_id) values (p_instructor, p_kind, left(p_note, 2000), p_changes, p_request) returning * into e;
  select name into who from public.instructors where id = p_instructor;
  perform private.admin_notify('instructor', null, 'Instructor: ' || who,
    case p_kind when 'account' then 'Created their account' when 'signed' then 'Signed the agreement' when 'review' then 'Sent their profile for your check' when 'published' then 'Published their profile' when 'changed' then 'Changed their profile'
      when 'hidden' then 'Hid their profile' when 'shown' then 'Showed their profile again' when 'request' then 'Asked for something' when 'sale' then 'Sold a service'
      when 'video' then 'Sent their marketing video' when 'hosting' then 'Paid the monthly fee' else 'A payment needs a look' end, jsonb_build_object('instructor', p_instructor), 'instr:' || e.id);
end $$;

create or replace function private.instr_marketing(m public.instructor_marketing) returns jsonb language sql immutable set search_path = '' as $$
  select to_jsonb(m) - 'instructor_id' $$;

/** What the teacher sees in their Marketing tab. Drafts stay with the team. Opening the tab marks it as seen. */
create or replace function public.teacher_marketing(p_hash text, p_open boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.instr_by_hash(p_hash);
begin
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_open then update public.instructor_marketing set seen_at = now() where instructor_id = i.id and status <> 'draft' and seen_at is null; end if;
  return coalesce((select jsonb_agg(private.instr_marketing(m)) from public.instructor_marketing m where m.instructor_id = i.id and m.status <> 'draft'), '[]');
end $$;
create or replace function public.teacher_marketing_video(p_hash text, p_url text, p_instagram text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, null); m public.instructor_marketing;
begin
  select * into m from public.instructor_marketing where instructor_id = i.id and item = 'welcome' for update;
  if m.item is null or m.status = 'draft' then raise exception 'not_found' using errcode = 'P0002'; end if;
  if m.video_at > now() - interval '20 seconds' then raise exception 'rate_limited' using errcode = '54000'; end if;
  update public.instructor_marketing set status = 'received', video_url = p_url, instagram = p_instagram, consent_at = now(), video_at = now(), updated_at = now() where instructor_id = i.id and item = 'welcome';
  perform private.instr_tell(i.id, 'video', p_url || coalesce(' · Instagram: @' || p_instagram, ''));
end $$;
revoke all on function public.teacher_marketing(text, boolean), public.teacher_marketing_video(text, text, text) from public, anon, authenticated;
grant execute on function public.teacher_marketing(text, boolean), public.teacher_marketing_video(text, text, text) to service_role;

create or replace function public.admin_teacher_marketing(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return (select private.instr_marketing(m) from instructor_marketing m where m.instructor_id = p_id and m.item = 'welcome');
end $$;
create or replace function public.admin_teacher_marketing_save(p_id uuid, p_script jsonb) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  if not exists (select 1 from instructors where id = p_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if jsonb_typeof(p_script->'scenes') is distinct from 'array' or jsonb_array_length(p_script->'scenes') not between 1 and 10 then raise exception 'validation' using errcode = '22023'; end if;
  insert into instructor_marketing (instructor_id, script) values (p_id, p_script) on conflict (instructor_id, item) do update set script = excluded.script, updated_at = now();
end $$;
/** Shows the script in the teacher's dashboard and e-mails it. */
create or replace function public.admin_teacher_marketing_send(p_id uuid) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors; m instructor_marketing;
begin
  perform private.admin_require('users.manage');
  select * into i from instructors where id = p_id;
  select * into m from instructor_marketing where instructor_id = p_id and item = 'welcome' for update;
  if i.id is null or m.item is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if i.status = 'archived' or not private.instr_has_account(p_id) or m.status in ('received', 'accepted') then raise exception 'bad_state' using errcode = '22023'; end if;
  if i.email is null then raise exception 'no_email' using errcode = '22023'; end if;
  if m.sent_at > now() - interval '1 minute' then raise exception 'rate_limited' using errcode = '54000'; end if; -- a double tap
  update instructor_marketing set status = 'sent', sent_at = now(), seen_at = null, note = null, updated_at = now() where instructor_id = p_id and item = 'welcome';
  perform private.instr_mail(p_id, 'marketing', jsonb_build_object('script', m.script));
  perform private.audit('instructor.marketing', null, null, jsonb_build_object('instructor', p_id, 'step', 'sent'), 'Sent the welcome script', p_id::text);
end $$;
create or replace function public.admin_teacher_marketing_answer(p_id uuid, p_ok boolean, p_note text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare n text := left(btrim(coalesce(p_note, '')), 2000);
begin
  perform private.admin_require('users.manage');
  if not p_ok and length(n) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
  update instructor_marketing set status = case when p_ok then 'accepted' else 'changes' end, note = case when p_ok then null else n end, updated_at = now() where instructor_id = p_id and item = 'welcome' and status = 'received';
  if not found then raise exception 'bad_state' using errcode = '22023'; end if;
  perform private.instr_mail(p_id, case when p_ok then 'video_ok' else 'video_fix' end, jsonb_build_object('note', n));
  perform private.audit('instructor.marketing', null, null, jsonb_build_object('instructor', p_id, 'step', case when p_ok then 'accepted' else 'changes' end), 'Answered a marketing video', p_id::text);
end $$;
revoke all on function public.admin_teacher_marketing(uuid), public.admin_teacher_marketing_save(uuid, jsonb), public.admin_teacher_marketing_send(uuid), public.admin_teacher_marketing_answer(uuid, boolean, text) from public, anon;
grant execute on function public.admin_teacher_marketing(uuid), public.admin_teacher_marketing_save(uuid, jsonb), public.admin_teacher_marketing_send(uuid), public.admin_teacher_marketing_answer(uuid, boolean, text) to authenticated;
