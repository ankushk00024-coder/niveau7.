-- Parlé 7 · marketing material for teachers. One transaction, rolled back.
begin;
create temp table _results (n serial, label text, ok boolean);
grant all on _results to anon, authenticated, service_role; grant usage on sequence _results_n_seq to anon, authenticated, service_role;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  insert into _results(label, ok) values (label, coalesce(cond, false));
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
end $$;
create function pg_temp.fails(q text, want text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm like '%' || want || '%' then insert into _results(label, ok) values (label, true); return; end if;
    raise exception 'FAIL (% instead of %): %', sqlerrm, want, label;
  end;
  raise exception 'FAIL (no error): %', label;
end $$;
create function pg_temp.act(uid uuid) returns void language plpgsql as $$
begin
  execute 'reset role';
  if uid is null then
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true); execute 'set local role service_role';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
  end if;
end $$;
\set A '''00000000-0000-4000-8000-0000000fd001'''
\set B '''00000000-0000-4000-8000-0000000fd002'''
\set U '''00000000-0000-4000-8000-0000000fd003'''
\set L '''00000000-0000-4000-8000-0000000fd004'''
\set M '''00000000-0000-4000-8000-0000000fd005'''
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'mkt-super@test.n7', '{}'), (:B, 'mkt-admin@test.n7', '{}'), (:U, 'mkt-support@test.n7', '{}'),
  (:L, 'mkt-learner@test.n7', '{"full_name":"Zoe Teachtest"}'), (:M, 'mkt-other@test.n7', '{"full_name":"Max Teachtest"}');
update public.profiles set role = 'super_admin' where id = :A;
update public.profiles set role = 'admin' where id = :B;
update public.profiles set role = 'support' where id = :U;
update public.profiles set display_name = 'Zoe Teachtest' where id = :L;
\set I '''00000000-0000-4000-8000-0000000fd0a1'''
\set H '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
insert into public.instructors (id, slug, name, email, status) values (:I, 'mkt-test', 'Mia Markettest', 'mkt@test.n7', 'draft');
insert into public.instructor_accounts (instructor_id, password_hash, invited_at) values (:I, 'x', now());
insert into public.instructor_keys (hash, instructor_id, until) values (:H, :I, now() + interval '1 day');
create temp view mk as select * from public.instructor_marketing where instructor_id = :I; grant select on mk to authenticated, service_role;

select pg_temp.act(:L);
select pg_temp.fails($$select public.admin_teacher_marketing('00000000-0000-4000-8000-0000000fd0a1')$$, 'forbidden', 'a learner reads nothing');
select pg_temp.fails($$select public.teacher_marketing(repeat('a',64), true)$$, 'permission denied', 'the teacher''s door is server only');
select pg_temp.fails($$select * from public.instructor_marketing$$, 'permission denied', 'no direct access to the table');
select pg_temp.act(:U);
select pg_temp.fails($$select public.admin_teacher_marketing_save('00000000-0000-4000-8000-0000000fd0a1', '{"scenes":[{"say":"Hi"}]}')$$, 'forbidden', 'support can read, not write');
select pg_temp.act(:B);
select pg_temp.fails($$select public.admin_teacher_marketing_send('00000000-0000-4000-8000-0000000fd0a1')$$, 'not_found', 'nothing to send yet');
select pg_temp.fails($$select public.admin_teacher_marketing_save('00000000-0000-4000-8000-0000000fd0a1', '{"scenes":[]}')$$, 'validation', 'an empty script is refused');
select public.admin_teacher_marketing_save(:I, '{"scenes":[{"say":"Hi, I am Mia","show":"Look at the camera"}],"caption":"Hello"}');
select pg_temp.ok(public.admin_teacher_marketing(:I)->>'status' = 'draft', 'saved as a draft');
select pg_temp.act(null);
select pg_temp.ok(public.teacher_marketing(:H, true) = '[]', 'the teacher never sees a draft');
select pg_temp.fails($$select public.teacher_marketing_video(repeat('a',64), 'https://drive.google.com/x', null)$$, 'not_found', 'no video before the script is sent');
select pg_temp.act(:B);
select public.admin_teacher_marketing_send(:I);
select pg_temp.fails($$select public.admin_teacher_marketing_send('00000000-0000-4000-8000-0000000fd0a1')$$, 'rate_limited', 'a double tap sends one e-mail');
reset role;
select pg_temp.ok((select count(*) = 1 and bool_and(data->'script'->'scenes'->0->>'say' = 'Hi, I am Mia') from public.instructor_mail where instructor_id = :I and kind = 'marketing'), 'one e-mail, with the script');
select pg_temp.act(null);
select pg_temp.ok(public.teacher_marketing(:H, false)->0->>'seen_at' is null, 'looking for news is not opening it');
select pg_temp.ok(public.teacher_marketing(:H, true)->0->>'seen_at' is not null, 'opening the tab marks it as seen');
select pg_temp.fails($$select public.teacher_marketing(repeat('b',64), true)$$, 'not_found', 'an unknown key opens nothing');
select pg_temp.fails($$select public.teacher_marketing_video(repeat('a',64), 'javascript:alert(1)', null)$$, 'check', 'only https links');
select public.teacher_marketing_video(:H, 'https://drive.google.com/file/d/1', 'mia.french');
reset role;
select pg_temp.ok((select status = 'received' and consent_at is not null and instagram = 'mia.french' from mk), 'video received, with the permission');
select pg_temp.ok(exists (select 1 from public.instructor_events where instructor_id = :I and kind = 'video' and note like 'https://drive%@mia.french'), 'the team is told');
select pg_temp.act(:B);
select pg_temp.fails($$select public.admin_teacher_marketing_send('00000000-0000-4000-8000-0000000fd0a1')$$, 'bad_state', 'not sent again over a received video');
select pg_temp.fails($$select public.admin_teacher_marketing_answer('00000000-0000-4000-8000-0000000fd0a1', false, '')$$, 'reason_required', 'say what to change');
select public.admin_teacher_marketing_answer(:I, false, 'Please film it upright.');
select pg_temp.ok(public.admin_teacher_marketing(:I)->>'note' = 'Please film it upright.', 'changes asked');
select pg_temp.fails($$select public.admin_teacher_marketing_answer('00000000-0000-4000-8000-0000000fd0a1', true, null)$$, 'bad_state', 'nothing new to accept yet');
reset role; update public.instructor_marketing set video_at = now() - interval '1 minute' where instructor_id = :I;
select pg_temp.act(null); select public.teacher_marketing_video(:H, 'https://drive.google.com/file/d/2', null);
select pg_temp.act(:B); select public.admin_teacher_marketing_answer(:I, true, null);
reset role;
select pg_temp.ok((select status = 'accepted' and note is null from mk), 'accepted');
select pg_temp.ok((select array_agg(kind order by id) = array['marketing', 'video_fix', 'video_ok'] from public.instructor_mail where instructor_id = :I), 'one e-mail per step');
delete from public.instructors where id = :I;
select pg_temp.ok(not exists (select 1 from public.instructor_marketing where instructor_id = :I), 'deleted with the teacher');
select 'MARKETING TESTS OK (' || count(*) || ' checks)' from _results;
rollback;
