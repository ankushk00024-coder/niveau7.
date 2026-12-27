-- Parlé 7 · the team checks a new teacher's profile before learners see it (Jatin, 27 Dec).
-- Publish on a draft = "sent for approval" (review_at). The team approves (live, e-mail) or asks for changes (review_note, e-mail).
-- Once approved, the teacher's later changes still show at once and the team is told, as before.

alter table public.instructors
  add column if not exists review_at timestamptz,                                              -- sent to the team, waiting for an answer
  add column if not exists review_note text check (length(review_note) <= 2000);              -- what the team asked to change
create index if not exists instructors_review on public.instructors (review_at) where review_at is not null;
alter table public.instructor_events drop constraint if exists instructor_events_kind_check;
alter table public.instructor_events add constraint instructor_events_kind_check
  check (kind in ('account', 'signed', 'review', 'published', 'changed', 'hidden', 'shown', 'request', 'sale', 'hosting', 'money'));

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
      when 'hosting' then 'Paid the monthly fee' else 'A payment needs a look' end, jsonb_build_object('instructor', p_instructor), 'instr:' || e.id);
end $$;
create or replace function private.teacher_state(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('invited_at', a.invited_at, 'has_account', a.password_hash is not null, 'last_sign_in', a.last_sign_in, 'held', i.held, 'founder', i.founder,
    'review_at', i.review_at, 'review_note', i.review_note, 'published_at', i.published_at, 'fee_from', private.instr_fee_from(i), 'hosting_paid_until', i.hosting_paid_until,
    'signature', (select jsonb_build_object('name', g.name, 'version', g.version, 'at', g.at) from public.instructor_signatures g where g.instructor_id = i.id order by g.id desc limit 1),
    'payout', case when a.payout_details is not null then jsonb_build_object('method', a.payout_method, 'details', a.payout_details) end,
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'instructor_id', p.instructor_id, 'amount_cents', p.amount_cents, 'at', p.at, 'reference', p.reference, 'sessions', p.sessions) order by p.at desc)
       from public.instructor_payouts p where p.instructor_id = i.id), '[]'))
    from (select 1) one left join public.instructor_accounts a on a.instructor_id = i.id $$;
/** The only way onto the learners' list. The first five to publish are founders. Returns true the first time. */
create or replace function private.instr_go_live(p_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare i public.instructors;
begin
  perform pg_advisory_xact_lock(hashtextextended('instr_go_live', 0)); -- two teachers can't both be the fifth
  select * into i from public.instructors where id = p_id for update;
  if i.photo_path is null or i.headline is null or i.bio is null or i.years_teaching is null then raise exception 'incomplete' using errcode = '22023'; end if;
  update public.instructors set status = 'live', review_at = null, review_note = null, updated_at = clock_timestamp(), published_at = coalesce(published_at, now()),
    founder = case when i.published_at is null then (select count(*) from public.instructors where founder) < 5 else founder end where id = p_id;
  if i.published_at is null and private.instr_has_account(p_id) then perform private.instr_mail(p_id, 'published'); end if;
  return i.published_at is null;
end $$;
create or replace function public.teacher_publish(p_hash text, p_seen timestamptz, p_version text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, p_seen);
begin
  if i.held then raise exception 'held' using errcode = '22023'; end if;
  if i.status = 'live' or i.review_at is not null then return; end if;
  if (select g.version from public.instructor_signatures g where g.instructor_id = i.id order by g.id desc limit 1) is distinct from p_version then raise exception 'unsigned' using errcode = '22023'; end if;
  if i.status = 'draft' then -- new here: the team looks first
    if i.photo_path is null or i.headline is null or i.bio is null or i.years_teaching is null then raise exception 'incomplete' using errcode = '22023'; end if;
    update public.instructors set review_at = now() where id = i.id; -- the request to change stays readable until the team answers again
    perform private.instr_tell(i.id, 'review', coalesce('Sent again. You had asked: “' || left(i.review_note, 1900) || '”', 'Learners can’t see it until you approve it.'));
  else
    perform private.instr_go_live(i.id);
    perform private.instr_tell(i.id, 'shown');
  end if;
end $$;
create or replace function public.teacher_sweep() returns jsonb language plpgsql security definer set search_path = '' as $$
declare released int; reminded int := 0; i public.instructors; until timestamptz;
begin
  -- 48 hours after the end with no problem reported, the session counts as done
  update public.instructor_sessions set status = 'done', pay_status = 'released', released_at = now() where pay_status = 'held' and starts_at + make_interval(mins => minutes) < now() - interval '48 hours';
  get diagnostics released = row_count;
  for i in select x.* from public.instructors x join public.instructor_accounts a on a.instructor_id = x.id where x.status = 'draft' and x.published_at is null and x.review_at is null and x.review_note is null and x.email is not null
             and not a.finish_reminded and a.invited_at < now() - interval '2 days' loop
    update public.instructor_accounts set finish_reminded = true where instructor_id = i.id;
    perform private.instr_mail(i.id, 'finish');
    reminded := reminded + 1;
  end loop;
  for i in select x.* from public.instructors x where x.status = 'live' and not x.founder and private.instr_fee_until(x) between now() and now() + interval '8 days' loop
    until := private.instr_fee_until(i);
    insert into public.instructor_accounts (instructor_id) values (i.id) on conflict do nothing;
    update public.instructor_accounts set hosting_reminded = until where instructor_id = i.id and hosting_reminded is distinct from until;
    if found then perform private.instr_mail(i.id, 'hosting', jsonb_build_object('until', until)); reminded := reminded + 1; end if;
  end loop;
  delete from public.instructor_attempts where at < now() - interval '2 days';
  delete from public.instructor_keys k where k.until < now();
  return jsonb_build_object('released', released, 'reminded', reminded);
end $$;
create or replace function public.admin_instructor_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.manage');
  if p_status not in ('draft', 'live', 'paused', 'archived') then raise exception 'validation' using errcode = '22023'; end if;
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'live' then
    -- whoever was invited to an account signs the agreement before learners can see them
    if exists (select 1 from instructor_accounts a where a.instructor_id = p_id and a.invited_at is not null) and not exists (select 1 from instructor_signatures g where g.instructor_id = p_id) then
      raise exception 'unsigned' using errcode = '22023';
    end if;
    perform private.instr_go_live(p_id);
    update instructors set held = false where id = p_id;
  else
    update instructors set status = p_status, updated_at = clock_timestamp(), held = p_status = 'paused' or (p_status <> 'draft' and held), review_at = null, review_note = null,
      portal_token_hash = case when p_status = 'archived' then null else portal_token_hash end where id = p_id;
  end if;
  if p_status = 'archived' then
    update instructor_threads set status = 'closed' where instructor_id = p_id;
    delete from instructor_keys where instructor_id = p_id;
  end if;
  perform private.audit('instructor.status', null, jsonb_build_object('status', i.status), jsonb_build_object('status', p_status), 'Instructor status', p_id::text);
end $$;
/** Not a change to the profile, so it must not look like one to whoever is about to approve it. */
create or replace function public.admin_teacher_founder(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructors set founder = p_on where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.audit('instructor.founder', null, null, jsonb_build_object('instructor', p_id, 'founder', p_on), 'Monthly fee', p_id::text);
end $$;
/** The team's answer to a new profile. Approving needs the version that was read (updated_at): a later edit by the teacher is read first. */
create or replace function public.admin_teacher_review(p_id uuid, p_ok boolean, p_note text, p_seen timestamptz) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors; note text := left(btrim(coalesce(p_note, '')), 2000);
begin
  perform private.admin_require('users.manage');
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if i.status <> 'draft' or i.review_at is null then raise exception 'bad_state' using errcode = '22023'; end if;
  if p_ok then
    if i.updated_at is distinct from p_seen then raise exception 'conflict' using errcode = '40001'; end if;
    -- a teacher who was archived and came back is told too; the first time instr_go_live does it
    if not private.instr_go_live(p_id) then perform private.instr_mail(p_id, 'published'); end if;
  else
    if length(note) < 5 then raise exception 'reason_required' using errcode = '22023'; end if;
    update instructors set review_at = null, review_note = note where id = p_id;
    perform private.instr_mail(p_id, 'fix', jsonb_build_object('note', note));
  end if;
  perform private.audit('instructor.review', null, null, jsonb_build_object('instructor', p_id, 'approved', p_ok, 'note', nullif(note, '')), case when p_ok then 'Approved a new profile' else 'Asked for changes' end, p_id::text);
end $$;
revoke all on function public.admin_teacher_review(uuid, boolean, text, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_teacher_review(uuid, boolean, text, timestamptz) to authenticated;
