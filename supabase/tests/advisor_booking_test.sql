-- Parlé 7 · booking an exam advisor: no demo, a time and the learner's questions with the paid session. One transaction, rolled back.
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
  perform set_config('request.jwt.claims', case when uid is null then '{"role":"service_role"}' else json_build_object('sub', uid, 'role', 'authenticated')::text end, true);
  execute 'set local role ' || case when uid is null then 'service_role' else 'authenticated' end;
end $$;
\set A '''00000000-0000-4000-8000-0000000fe001'''
\set L '''00000000-0000-4000-8000-0000000fe004'''
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'adv-super@test.n7', '{}'), (:L, 'adv-learner@test.n7', '{"full_name":"Zoe Advtest"}');
update public.profiles set role = 'super_admin' where id = :A;
create temp table v (k text primary key, x text); grant all on v to authenticated, service_role;
create function pg_temp.g(p text) returns text language sql as $$ select x from v where k = p $$;
create function pg_temp.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create function pg_temp.read(p text) returns jsonb language plpgsql security definer as $$ declare j jsonb; begin execute p into j; return j; end $$;
create function pg_temp.buy(p_n text, p_extra jsonb) returns text language plpgsql as $$
declare id text; begin
  id := public.instructor_pay_start('order', '00000000-0000-4000-8000-0000000fe004', jsonb_build_object('instructor', pg_temp.g('i'), 'title', 'Game plan', 'price_cents', 3000) || p_extra)->>'id';
  return public.instructor_pay_done(id::uuid, 'cs_' || p_n, 'pi_' || p_n, 3000, 'cad', false)->>'thread'; end $$;

select pg_temp.act(:A);
insert into v select 'i', public.admin_instructor_save('{"name":"Ada Advisor","email":"adv@test.n7"}')->>'id';
reset role;
update public.instructors set status = 'live', published_at = now(), headline = 'H', bio = 'Bio', photo_path = 'photos/x.jpg', years_teaching = 0, portal_token_hash = pg_temp.h('k'), timezone = 'America/Toronto', formats = '{"Exam advisor","One-on-one"}',
  hours = '[{"day":1,"from":"17:00","to":"23:00"}]', services = '[{"kind":"one_on_one","title":"Game plan","price_cents":3000,"minutes":60,"sessions":1}]' where id = pg_temp.g('i')::uuid;
insert into public.instructor_signatures (instructor_id, name, version) values (pg_temp.g('i')::uuid, 'A A', 'v1');
insert into v select 'slug', slug from public.instructors where id = pg_temp.g('i')::uuid;
select pg_temp.act(:A);
select public.admin_instructor_payments(true);

select pg_temp.act(:L);
select pg_temp.ok(public.instructor_get(pg_temp.g('slug'))->'taken' = '[]' and not public.instructor_get(pg_temp.g('slug')) ? 'busy', 'no demo times on an advisor''s profile, only the times already taken');
select pg_temp.act(null);
select pg_temp.fails('select public.instructor_demo_book(''00000000-0000-4000-8000-0000000fe004'', pg_temp.g(''i'')::uuid, now() + interval ''2 days'')', 'not_available', 'the database refuses a demo with an advisor');
insert into v select 'thread', pg_temp.buy('a1', jsonb_build_object('questions', E'  TEF or TCF?\nCall me 416 555 0199  ', 'asked_for', date_trunc('hour', now()) + interval '3 days'));
insert into v select 'o', public.instructor_portal_thread(pg_temp.h('k'), pg_temp.g('thread')::uuid, 0)#>>'{orders,0,id}';
select pg_temp.ok(public.instructor_portal_thread(pg_temp.h('k'), pg_temp.g('thread')::uuid, 0)#>>'{orders,0,questions}' like 'TEF or TCF?%', 'the advisor reads the questions with the sale');
select pg_temp.ok(public.instructor_portal_thread(pg_temp.h('k'), pg_temp.g('thread')::uuid, 0)::text !~ '555|0199', 'a phone number in them is hidden');
select pg_temp.ok((public.instructor_portal_thread(pg_temp.h('k'), pg_temp.g('thread')::uuid, 0)#>>'{orders,0,asked_for}')::timestamptz = date_trunc('hour', now()) + interval '3 days', 'and sees the time asked for');
select pg_temp.ok((public.instructor_open_times(pg_temp.g('i')::uuid)#>>'{busy,0,minutes}')::int = 60, 'that time is taken until it is planned');
select pg_temp.ok(pg_temp.read('select data from public.instructor_mail where kind = ''sold''')->>'questions' like 'TEF or TCF?%' and pg_temp.read('select data from public.instructor_mail where kind = ''sold''')->>'timezone' = 'America/Toronto', 'questions and time are in the sale e-mail');
select pg_temp.ok(pg_temp.read('select to_jsonb(count(*)) from public.instructor_message_flags') = '1' and pg_temp.read('select data from public.instructor_payments limit 1')->>'questions' is null, 'the team sees the hidden number once; the payment keeps no copy');
select public.instructor_portal_act(pg_temp.h('k'), pg_temp.g('thread')::uuid, jsonb_build_object('action', 'session', 'title', 'Game plan', 'starts_at', date_trunc('hour', now()) + interval '3 days', 'minutes', 60, 'meet_url', 'abc-defg-hij', 'order_id', pg_temp.g('o')));
select pg_temp.ok(jsonb_array_length(public.instructor_open_times(pg_temp.g('i')::uuid)->'busy') = 1, 'planned at the time asked for, counted once');
select pg_temp.act(:L);
select pg_temp.ok(public.learner_thread(pg_temp.g('thread')::uuid, 0)#>>'{orders,0,questions}' like 'TEF or TCF?%', 'the learner keeps their questions in the conversation');
select pg_temp.act(null);
select pg_temp.ok(pg_temp.buy('a2', '{}') = pg_temp.g('thread') , 'a booking without questions or a time still works');
reset role;
select pg_temp.ok(not (private.teacher_card(pg_temp.g('i')::uuid)->>'demo')::boolean, 'no demo in the teacher e-mail');
reset role; update public.instructors set formats = '{"One-on-one"}' where id = pg_temp.g('i')::uuid;
select pg_temp.ok((private.teacher_card(pg_temp.g('i')::uuid)->>'demo')::boolean, 'a teacher with hours still offers a demo');
select pg_temp.act(null);
select pg_temp.ok(public.instructor_demo_book(:L, pg_temp.g('i')::uuid, now() + interval '6 days') ? 'thread', 'and it can still be booked');
reset role;
select count(*) || ' ADVISOR OK' from _results where ok;
rollback;
