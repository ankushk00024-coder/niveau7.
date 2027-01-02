-- Parlé 7 · demo calls: reminders, confirming, did they come, no-show, rebooking, staff view. One transaction, rolled back.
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
\set A '''00000000-0000-4000-8000-0000000fd001'''
\set L '''00000000-0000-4000-8000-0000000fd004'''
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'demo-super@test.n7', '{}'), (:L, 'demo-learner@test.n7', '{"full_name":"Zoe Demotest"}');
update public.profiles set role = 'super_admin' where id = :A;
update public.profiles set display_name = 'Zoe Demotest', timezone = 'America/Regina', ui_locale = 'fr' where id = :L;
create temp table v (k text primary key, x text); grant all on v to authenticated, service_role;
create function pg_temp.g(p text) returns text language sql as $$ select x from v where k = p $$;
create function pg_temp.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create function pg_temp.su(p text) returns void language plpgsql security definer as $$ begin execute p; end $$;
create function pg_temp.read(p text) returns text language plpgsql security definer as $$ declare j text; begin execute p into j; return j; end $$;
/** kinds handed out by one run, for our learner */
create function pg_temp.run() returns text language sql as $$ select coalesce(string_agg(x->>'kind', ',' order by x->>'kind'), '') from jsonb_array_elements(public.demo_mail_claim(50)) x where x->>'email' = 'demo-learner@test.n7' $$;
create function pg_temp.mails() returns text language sql as $$ select pg_temp.read('select coalesce(string_agg(m.kind, '','' order by m.id), '''') from public.instructor_mail m join public.instructors i on i.id = m.instructor_id where i.slug = ' || quote_literal(pg_temp.g('slug')) || ' and kind like ''demo%''') $$;
/** the learner books; then the demo is moved to p_in from now */
create function pg_temp.book(p_in interval, p_confirm boolean) returns text language plpgsql as $$
declare t text; s text; begin
  t := public.instructor_demo_book('00000000-0000-4000-8000-0000000fd004', pg_temp.g('i')::uuid, now() + interval '3 days')->>'thread';
  insert into v values ('thread', t) on conflict (k) do update set x = excluded.x;
  s := pg_temp.read('select id::text from public.instructor_sessions where thread_id = ''' || t || ''' and status = ''scheduled'' and demo order by created_at desc, starts_at desc limit 1');
  if p_confirm then perform public.instructor_portal_act(pg_temp.h('k'), t::uuid, jsonb_build_object('action', 'demo_accept', 'session_id', s, 'meet_url', 'abc-defg-hij')); end if;
  perform pg_temp.su('update public.instructor_sessions set starts_at = now() + interval ''' || p_in || ''' where id = ''' || s || '''');
  insert into v values ('s', s) on conflict (k) do update set x = excluded.x;
  return s; end $$;
create function pg_temp.move(p_in interval) returns void language sql as $$ select pg_temp.su('update public.instructor_sessions set starts_at = now() + interval ''' || p_in || ''' where id = ''' || pg_temp.g('s') || '''') $$;
create function pg_temp.old(p_col text, p_ago interval) returns void language sql as $$ select pg_temp.su('update public.instructor_sessions set ' || p_col || ' = now() - interval ''' || p_ago || ''' where id = ''' || pg_temp.g('s') || '''') $$;
create function pg_temp.say(p text) returns void language sql as $$ select public.instructor_portal_act(pg_temp.h('k'), pg_temp.g('thread')::uuid, jsonb_build_object('action', 'session_status', 'session_id', pg_temp.g('s'), 'status', p)) $$;
create function pg_temp.st() returns text language sql as $$ select pg_temp.read('select status || ''/'' || coalesce(outcome, ''-'') || ''/'' || outcome_final from public.instructor_sessions where id = ''' || pg_temp.g('s') || '''') $$;
create function pg_temp.told() returns text language sql as $$ select pg_temp.read('select coalesce(string_agg(note, ''|'' order by at), '''') from public.instructor_events where kind = ''demo'' and instructor_id = ''' || pg_temp.g('i') || '''') $$;

select pg_temp.act(:A);
insert into v select 'i', public.admin_instructor_save('{"name":"Ada Teacher","email":"demo-t@test.n7"}')->>'id';
reset role;
update public.instructors set status = 'live', published_at = now(), headline = 'H', bio = 'Bio', photo_path = 'photos/x.jpg', years_teaching = 3, portal_token_hash = pg_temp.h('k'), timezone = 'Asia/Kolkata', formats = '{"One-on-one"}',
  hours = '[{"day":1,"from":"17:00","to":"23:00"}]', services = '[{"kind":"one_on_one","title":"Speaking","price_cents":3000,"minutes":60,"sessions":1}]' where id = pg_temp.g('i')::uuid;
insert into public.instructor_signatures (instructor_id, name, version) values (pg_temp.g('i')::uuid, 'A A', 'v1');
insert into v select 'slug', slug from public.instructors where id = pg_temp.g('i')::uuid;
select pg_temp.act(:A); select public.admin_instructor_payments(true);

select pg_temp.act(null);
select pg_temp.book('20 hours', false);
select pg_temp.ok(pg_temp.mails() = 'demo_asked', 'the teacher gets an e-mail as soon as a demo is booked');
select pg_temp.ok(pg_temp.read('select (data->>''timezone'') || (data->>''learner'') from public.instructor_mail where kind = ''demo_asked'' order by id desc limit 1') = 'Asia/KolkataZoe D.', 'with their own time zone and the learner''s first name');
select pg_temp.ok(pg_temp.run() = '', 'nothing to the learner before it is confirmed');
select pg_temp.old('created_at', '6 hours');
select pg_temp.ok(pg_temp.run() = '' and pg_temp.mails() = 'demo_asked,demo_confirm', 'not confirmed a day before: the teacher is reminded');
select pg_temp.move('3 hours');
select pg_temp.ok(pg_temp.run() = '' and pg_temp.mails() = 'demo_asked,demo_confirm,demo_confirm', 'and once more a few hours before');
select pg_temp.ok(pg_temp.run() = '' and pg_temp.mails() = 'demo_asked,demo_confirm,demo_confirm', 'never the same one twice');
select pg_temp.move('50 minutes');
select pg_temp.ok(pg_temp.run() = 'dropped' and pg_temp.st() = 'cancelled/unconfirmed/true', 'still not confirmed an hour before: closed, and the learner is told');
select pg_temp.ok(pg_temp.told() like 'Did not confirm the demo with Zoe D.,%', 'the team is told too');
select pg_temp.ok(pg_temp.run() = '', 'once');

select pg_temp.book('20 hours', true);
select pg_temp.ok(pg_temp.run() = 'confirmed', 'confirmed: the learner gets an e-mail');
select pg_temp.old('confirmed_at', '7 hours');
select pg_temp.ok(pg_temp.run() = 'day', 'the day before');
select pg_temp.move('4 hours'); select pg_temp.ok(pg_temp.run() = '', 'nothing in between');
select pg_temp.move('3 hours'); select pg_temp.ok(pg_temp.run() = 'hours', 'three hours before');
select pg_temp.move('30 minutes'); select pg_temp.ok(pg_temp.run() = 'soon', 'half an hour before');
select pg_temp.ok(pg_temp.run() = '' and pg_temp.mails() like '%,demo_soon', 'each once; the teacher is reminded as well');
select public.demo_mail_unsent(pg_temp.g('s')::uuid, 'soon');
select pg_temp.ok(pg_temp.run() = 'soon', 'an e-mail that failed is tried again');
select pg_temp.fails('select pg_temp.say(''missed'')', 'bad_state', 'no "didn''t come" before the demo');
select pg_temp.move('-2 minutes'); select pg_temp.fails('select pg_temp.say(''missed'')', 'bad_state', 'nor in the first five minutes');
select pg_temp.move('-50 minutes');
select pg_temp.ok(public.instructor_portal(pg_temp.h('k'))#>>'{demos,0,id}' = pg_temp.g('s'), 'after it the dashboard asks the teacher');
select pg_temp.ok(pg_temp.run() = '' and pg_temp.mails() like '%,demo_tell', 'and so does one e-mail');
select pg_temp.say('missed');
select pg_temp.ok(pg_temp.st() = 'cancelled/missed/false' and pg_temp.run() = '', 'no-show: the learner''s e-mail waits five minutes');
select pg_temp.say('undo'); select pg_temp.ok(pg_temp.st() = 'scheduled/-/false', 'undo'); select pg_temp.say('came'); select pg_temp.ok(pg_temp.st() = 'done/came/false', 'came'); select pg_temp.say('missed');
select pg_temp.old('outcome_at', '6 minutes');
select pg_temp.ok(pg_temp.run() = 'missed' and pg_temp.told() like '%Reported a no-show: Zoe D.,%', 'then the learner and the team are told');
select pg_temp.fails('select pg_temp.say(''undo'')', 'bad_state', 'after that only the team can change it');
select pg_temp.ok(public.instructor_portal(pg_temp.h('k'))->'demos' = '[]' and public.instructor_portal(pg_temp.h('k'))#>>'{stats,sessions_done}' = '0', 'a missed demo is not a session taught');

select pg_temp.book('20 hours', true);
select pg_temp.ok(pg_temp.run() = 'confirmed', 'after one no-show a new demo can be booked');
select pg_temp.say('cancelled');
select pg_temp.ok(pg_temp.run() = 'off', 'the teacher calls it off: the learner gets an e-mail');
select pg_temp.book('20 hours', true); select pg_temp.move('-1 hour'); select pg_temp.say('missed');
select pg_temp.fails('select pg_temp.book(''1 day'', false)', 'demo_missed', 'two no-shows in 60 days: no third free demo');

select pg_temp.act(:L);
select pg_temp.fails('select public.admin_demos()', '', 'learners can''t open the team''s list');
select pg_temp.fails('select public.demo_mail_claim(1)', 'permission denied', 'nor hand out e-mails');
select pg_temp.fails('select public.learner_session_act(pg_temp.g(''s'')::uuid, ''came'', null)', 'validation', 'nor say they came');
select pg_temp.fails('select * from public.instructor_demo_mail', 'permission denied', 'nor read what was sent');
select pg_temp.act(:A);
select pg_temp.ok((select count(*) from jsonb_array_elements(public.admin_demos()) x where x->>'learner' = 'Zoe Demotest') = 4 and exists (select 1 from jsonb_array_elements(public.admin_demos()) x where x->>'outcome' = 'missed' and x->'sent' ? 'missed'), 'the team sees every demo and what was sent');
select public.admin_demo_set(pg_temp.g('s')::uuid, 'came');
select pg_temp.ok(pg_temp.st() = 'done/came/false', 'the team can correct it');
select pg_temp.fails('select public.admin_demo_set(pg_temp.g(''s'')::uuid, ''x'')', 'validation', 'only came or missed');
reset role;
select count(*) || ' DEMO OK' from _results where ok;
rollback;
