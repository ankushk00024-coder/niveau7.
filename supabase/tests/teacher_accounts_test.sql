-- Parlé 7 · teachers' accounts, agreement, payments through Parlé 7 and payouts by hand. One transaction, rolled back.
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
\set A '''00000000-0000-4000-8000-0000000fb001'''
\set B '''00000000-0000-4000-8000-0000000fb002'''
\set U '''00000000-0000-4000-8000-0000000fb003'''
\set L '''00000000-0000-4000-8000-0000000fb004'''
\set M '''00000000-0000-4000-8000-0000000fb005'''
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'teach-super@test.n7', '{}'), (:B, 'teach-admin@test.n7', '{}'), (:U, 'teach-support@test.n7', '{}'),
  (:L, 'teach-learner@test.n7', '{"full_name":"Zoe Teachtest"}'), (:M, 'teach-other@test.n7', '{"full_name":"Max Teachtest"}');
update public.profiles set role = 'super_admin' where id = :A;
update public.profiles set role = 'admin' where id = :B;
update public.profiles set role = 'support' where id = :U;
update public.profiles set display_name = 'Zoe Teachtest' where id = :L;
create temp table v (k text primary key, x text); grant all on v to authenticated, service_role;
create function pg_temp.g(p text) returns text language sql as $$ select x from v where k = p $$;
create function pg_temp.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create function pg_temp.money(p_cents int) returns jsonb language sql as $$ select jsonb_build_array(jsonb_build_object('kind', 'one_to_one', 'title', 'One-to-one', 'description', '', 'price_cents', p_cents, 'minutes', 60, 'sessions', 1),
  jsonb_build_object('kind', 'one_to_one', 'title', 'Pack of three', 'description', '', 'price_cents', 10000, 'minutes', 60, 'sessions', 3), jsonb_build_object('kind', 'recorded', 'title', 'Course', 'price_cents', 0),
  jsonb_build_object('kind', 'other', 'title', 'Secret', 'price_cents', 9900, 'minutes', 60, 'sessions', 1, 'hidden', true)) $$;
create function pg_temp.prof(p_name text, p_head text, p_photo text, p_services jsonb) returns jsonb language sql as $$ select jsonb_build_object('name', p_name, 'headline', p_head, 'photo_path', p_photo, 'bio', 'I teach French.', 'teaching_style', null,
  'years_teaching', 5, 'learners_taught', null, 'country', 'Canada', 'city', null, 'timezone', 'America/Toronto', 'intro_video_url', null, 'languages', '["French"]'::jsonb, 'specialties', '[]'::jsonb, 'levels', '[]'::jsonb, 'exams', '[]'::jsonb,
  'formats', '[]'::jsonb, 'highlights', '[]'::jsonb, 'qualifications', '[]'::jsonb, 'results', '[]'::jsonb, 'gallery', '[]'::jsonb, 'sections', '[]'::jsonb, 'shared_reviews', '[]'::jsonb, 'students_agreed', false, 'services', p_services, 'hours', '[]'::jsonb, 'availability', null) $$;
create function pg_temp.n(p_sql text) returns bigint language plpgsql security definer as $$ declare n bigint; begin execute p_sql into n; return n; end $$;
create function pg_temp.pay(p_id text, p_n text) returns jsonb language sql as $$
  select public.instructor_pay_done(p_id::uuid, 'cs_' || p_n, 'pi_' || p_n, pg_temp.n(format('select amount_cents from public.instructor_payments where id = %L', p_id))::int, 'cad', false) $$;
create function pg_temp.past(p_id text, p_ago interval) returns void language plpgsql security definer as $$ begin update public.instructor_sessions set starts_at = now() - p_ago - make_interval(mins => minutes) where id = p_id::uuid; end $$;
create function pg_temp.sess(p_id text) returns text language sql security definer as $$ select status || '/' || coalesce(pay_status, '-') from public.instructor_sessions where id = p_id::uuid $$;
create function pg_temp.act_as(p text, p_in jsonb) returns jsonb language sql as $$ select public.instructor_portal_act(pg_temp.h(p), pg_temp.g('thread')::uuid, p_in) $$;
create function pg_temp.plan(p_key text, p_order text, p_price int, p_in interval) returns text language sql as $$
  select public.instructor_portal_act(pg_temp.h(p_key), pg_temp.g('thread')::uuid, jsonb_strip_nulls(jsonb_build_object('action', 'session', 'title', 'Lesson', 'starts_at', now() + p_in, 'minutes', 60, 'meet_url', 'abc-defg-hij', 'order_id', p_order, 'price_cents', p_price)))#>>'{message,session_id}' $$;

-- account ---------------------------------------------------------------------------------------------
select pg_temp.act(:B);
insert into v select 'i1', public.admin_instructor_save('{"name":"Test Teacher One","email":"One@Test.n7"}')->>'id';
insert into v select 'i2', public.admin_instructor_save('{"name":"Test Teacher Two","email":"two@test.n7"}')->>'id';
select pg_temp.act(:U);
select pg_temp.fails(format('select public.admin_teacher_invite(%L, pg_temp.h(''x''))', pg_temp.g('i1')), 'forbidden', 'support cannot invite');
select pg_temp.act(:L);
select pg_temp.fails(format('select public.admin_teacher_info(%L)', pg_temp.g('i1')), 'forbidden', 'a learner cannot read a teacher account');
select pg_temp.fails('select * from public.instructor_accounts', 'permission denied', 'a learner cannot read the accounts table');
select pg_temp.fails('select * from public.instructor_payments', 'permission denied', 'a learner cannot read payments');
select pg_temp.fails('select public.teacher_credentials(''one@test.n7'')', 'permission denied', 'a learner cannot read a password hash');
select pg_temp.fails('select public.instructor_pay_done(gen_random_uuid(), ''cs'', ''pi'', 1, ''cad'', false)', 'permission denied', 'a learner cannot say something is paid');
select pg_temp.fails('select public.teacher_load(pg_temp.h(''k1''))', 'permission denied', 'the teacher functions are for the server only');
select pg_temp.act(:B);
select pg_temp.ok(public.admin_teacher_invite(pg_temp.g('i1')::uuid, pg_temp.h('invite1'))->>'email' = 'one@test.n7', 'the invite goes to the address on file');
select pg_temp.ok(public.admin_teacher_invite(pg_temp.g('i2')::uuid, pg_temp.h('invite2')) is not null, 'second teacher invited');
select pg_temp.act(null);
select pg_temp.fails('select public.teacher_peek(''i'', pg_temp.h(''wrong''))', 'link_expired', 'an unknown link does not open');
select pg_temp.ok(public.teacher_peek('i', pg_temp.h('invite1'))->>'name' = 'Test Teacher One', 'the link shows whose account it is');
select pg_temp.fails('select public.teacher_peek(''r'', pg_temp.h(''invite1''))', 'link_expired', 'an invite is not a reset link');
select public.teacher_password('i', pg_temp.h('invite1'), repeat('p', 60), pg_temp.h('k1'));
select pg_temp.fails('select public.teacher_password(''i'', pg_temp.h(''invite1''), repeat(''q'', 60), pg_temp.h(''k9''))', 'link_expired', 'the invite works once');
select public.teacher_password('i', pg_temp.h('invite2'), repeat('p', 60), pg_temp.h('k2'));
select pg_temp.ok(public.teacher_credentials(' ONE@test.n7 ')->>'id' = pg_temp.g('i1'), 'sign in finds the account whatever the capitals');
select pg_temp.ok(public.teacher_credentials('nobody@test.n7') is null, 'an unknown address finds nothing');
select public.teacher_reset(pg_temp.g('i1')::uuid, pg_temp.h('reset1'));
select public.teacher_password('r', pg_temp.h('reset1'), repeat('r', 60), pg_temp.h('k1b'));
select pg_temp.fails('select public.teacher_load(pg_temp.h(''k1''))', 'not_found', 'a new password signs out the other devices');
select public.teacher_signed_in(pg_temp.g('i1')::uuid, pg_temp.h('k1'));
select pg_temp.ok(public.teacher_load(pg_temp.h('k1'))->>'id' = pg_temp.g('i1'), 'signed in');
select pg_temp.ok(not (public.teacher_load(pg_temp.h('k1'))::text ~ 'password|portal_token|internal_notes'), 'no secret in what the teacher loads');
select pg_temp.ok(public.teacher_try('t', 'x', 2, 10) and public.teacher_try('t', 'x', 2, 10) and not public.teacher_try('t', 'x', 2, 10), 'tries are limited');
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_teacher_invite(%L, pg_temp.h(''again''))', pg_temp.g('i1')), 'locked', 'no second invite once there is an account');

-- profile, agreement, publishing ------------------------------------------------------------------------
select pg_temp.act(null);
create function pg_temp.save(k text, p jsonb, c jsonb default '[]') returns void language sql as $$ select public.teacher_save(pg_temp.h(k), (public.teacher_load(pg_temp.h(k))->>'seen')::timestamptz, p, c, 'en') $$;
select pg_temp.fails(format('select pg_temp.save(''k1'', pg_temp.prof(''T'', ''H'', ''photos/t/%s/aaaaaaaa.jpg'', pg_temp.money(3000)))', pg_temp.g('i2')), 'profile_problem', 'a teacher cannot use another teacher''s upload');
select pg_temp.fails('select public.teacher_save(pg_temp.h(''k1''), now() - interval ''1 day'', pg_temp.prof(''T'', ''H'', null, ''[]''), ''[]'', ''en'')', 'conflict', 'an old copy never overwrites newer changes');
select pg_temp.save('k1', pg_temp.prof('Test Teacher One', 'French teacher', 'photos/t/' || pg_temp.g('i1') || '/aaaaaaaa.jpg', pg_temp.money(3000)), '[{"field":"headline","from":"","to":"x"}]');
select pg_temp.ok(pg_temp.n(format('select count(*) from public.instructor_events where kind = ''changed'' and instructor_id = %L', pg_temp.g('i1'))) = 0, 'nothing is reported before the first publication');
select pg_temp.fails('select public.teacher_publish(pg_temp.h(''k1''), null, ''v1'')', 'unsigned', 'no agreement, no publishing');
select public.teacher_sign(pg_temp.h('k1'), 'Test Teacher', 'v0');
select pg_temp.fails('select public.teacher_publish(pg_temp.h(''k1''), null, ''v1'')', 'unsigned', 'an older version of the agreement is not enough');
select public.teacher_sign(pg_temp.h('k1'), 'Test Teacher', 'v1');
select public.teacher_sign(pg_temp.h('k2'), 'Test Two', 'v1');
select pg_temp.fails('select public.teacher_publish(pg_temp.h(''k2''), null, ''v1'')', 'incomplete', 'an empty profile cannot be published');
select public.teacher_publish(pg_temp.h('k1'), null, 'v1');
-- the team checks a new profile before learners see it
select public.teacher_publish(pg_temp.h('k1'), null, 'v1');
select pg_temp.ok(public.teacher_load(pg_temp.h('k1'))->>'status' = 'draft' and public.teacher_load(pg_temp.h('k1'))->>'review_at' is not null, 'a new profile waits for the team');
reset role;
select pg_temp.ok((select count(*) from public.instructor_events where kind = 'review') = 1, 'pressed twice: one request');
select pg_temp.ok((select count(*) from public.admin_notifications where kind = 'instructor' and body like '%check%') = 1, 'the bell says a profile waits');
update public.instructor_accounts set invited_at = now() - interval '3 days' where instructor_id = pg_temp.g('i1')::uuid;
select pg_temp.act(null);
select public.teacher_sweep();
reset role;
select pg_temp.ok(not exists (select 1 from public.instructor_mail where kind = 'finish' and instructor_id = pg_temp.g('i1')::uuid), 'no "finish your profile" reminder while it is our turn');
select pg_temp.act(:L);
select pg_temp.ok(jsonb_array_length(public.instructors_list()->'live') = 0, 'learners do not see it');
select pg_temp.fails(format('select public.admin_teacher_review(%L, true, null, now())', pg_temp.g('i1')), 'forbidden', 'a learner cannot approve');
select pg_temp.act(:U);
select pg_temp.fails(format('select public.admin_teacher_review(%L, true, null, now())', pg_temp.g('i1')), 'forbidden', 'support staff can look, not approve');
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_teacher_review(%L, false, ''  no '', null)', pg_temp.g('i1')), 'reason_required', 'asking for changes needs words');
select public.admin_teacher_review(pg_temp.g('i1')::uuid, false, 'Please use a clearer photo.', null);
select pg_temp.fails(format('select public.admin_teacher_review(%L, true, null, null)', pg_temp.g('i1')), 'bad_state', 'nothing to approve until it is sent again');
select pg_temp.act(null);
select pg_temp.ok(public.teacher_load(pg_temp.h('k1'))->>'review_note' = 'Please use a clearer photo.' and public.teacher_load(pg_temp.h('k1'))->>'review_at' is null, 'the teacher reads what to change');
select public.teacher_publish(pg_temp.h('k1'), null, 'v1');
reset role;
select pg_temp.ok((select count(*) from public.instructor_mail where kind = 'fix' and data->>'note' = 'Please use a clearer photo.') = 1, 'and gets it by e-mail');
select pg_temp.ok((select count(*) from public.instructor_events where kind = 'review' and note like '%clearer photo%') = 1, 'sent again: the team sees what it had asked');
select pg_temp.act(null);
insert into v select 'seen', public.teacher_load(pg_temp.h('k1'))->>'seen';
select pg_temp.save('k1', public.teacher_load(pg_temp.h('k1'))->'profile' || '{"headline":"New"}', '[]');
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_teacher_review(%L, true, null, %L)', pg_temp.g('i1'), pg_temp.g('seen')), 'conflict', 'nobody approves a version they have not seen');
select pg_temp.fails(format('select public.admin_teacher_review(%L, true, null, null)', pg_temp.g('i1')), 'conflict', 'the version is required');
select pg_temp.act(null);
select pg_temp.save('k1', public.teacher_load(pg_temp.h('k1'))->'profile' || '{"headline":"A"}', '[]');
insert into v select 'seen2', public.teacher_load(pg_temp.h('k1'))->>'seen';
select pg_temp.act(:B);
select public.admin_teacher_founder(pg_temp.g('i1')::uuid, false);
select public.admin_teacher_review(pg_temp.g('i1')::uuid, true, null, pg_temp.g('seen2')::timestamptz);
select pg_temp.act(null);
select pg_temp.ok(public.teacher_load(pg_temp.h('k1'))->>'status' = 'live' and public.teacher_load(pg_temp.h('k1'))->>'review_at' is null and public.teacher_load(pg_temp.h('k1'))->>'review_note' is null, 'approved: live (the monthly-fee tick is not a change to the profile)');
select public.teacher_hide(pg_temp.h('k1'));
select public.teacher_publish(pg_temp.h('k1'), null, 'v1');
select pg_temp.ok(public.teacher_load(pg_temp.h('k1'))->>'status' = 'live', 'showing it again needs no second check');
reset role;
select pg_temp.ok((select count(*) from public.instructor_mail where kind = 'published') = 1, 'the teacher hears about it once');
select pg_temp.act(null);
select pg_temp.ok((public.teacher_load(pg_temp.h('k1'))->>'founder')::boolean, 'one of the first five never pays the monthly fee');
select pg_temp.save('k1', public.teacher_load(pg_temp.h('k1'))->'profile' || '{"headline":"B"}', '[{"field":"headline","from":"A","to":"B"}]');
select pg_temp.save('k1', public.teacher_load(pg_temp.h('k1'))->'profile' || '{"headline":"C","city":"Laval"}', '[{"field":"headline","from":"B","to":"C"},{"field":"city","from":"","to":"Laval"}]');
reset role;
select pg_temp.ok((select count(*) = 1 and bool_and(changes = '[{"field":"headline","from":"A","to":"C"},{"field":"city","from":"","to":"Laval"}]') from public.instructor_events where kind = 'changed' and instructor_id = pg_temp.g('i1')::uuid), 'changes close together are one line: first before, last after');
select pg_temp.ok((select count(*) >= 3 from public.admin_notifications where kind = 'instructor'), 'the team''s bell rings');
select pg_temp.act(:B);
select pg_temp.ok(public.admin_notifications_list(50)::text like '%"kind": "instructor"%', 'and shows in the list of staff who never chose what to see');
select pg_temp.act(null);
select pg_temp.save('k1', public.teacher_load(pg_temp.h('k1'))->'profile' || '{"headline":"A","city":""}', '[{"field":"headline","from":"C","to":"A"},{"field":"city","from":"Laval","to":""}]');
select pg_temp.ok(pg_temp.n('select count(*) from public.instructor_events where kind = ''changed''') = 0, 'put back as it was: nothing to report');
select pg_temp.act(:B);
select public.admin_instructor_status(pg_temp.g('i1')::uuid, 'paused');
select pg_temp.act(null);
select pg_temp.fails('select public.teacher_publish(pg_temp.h(''k1''), null, ''v1'')', 'held', 'paused by the team: the teacher cannot switch it back on');
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_instructor_status(%L, ''live'')', pg_temp.g('i2')), 'incomplete', 'the team cannot publish an empty profile either');
select public.admin_instructor_status(pg_temp.g('i1')::uuid, 'live');

-- payments off ------------------------------------------------------------------------------------------
select pg_temp.act(:L);
insert into v select 'thread', public.instructor_connect(pg_temp.g('i1')::uuid, 'Bonjour')->>'thread';
insert into v select 'slug', (public.instructors_list()#>>'{live,0,slug}');
select pg_temp.ok(not (public.instructor_get(pg_temp.g('slug'))->>'can_buy')::boolean, 'nothing can be bought while payments are off');
select pg_temp.ok(jsonb_array_length(public.instructor_get(pg_temp.g('slug'))->'services') = 3 and not public.instructor_get(pg_temp.g('slug'))::text ~ 'Secret|one@test|internal|payout|commission', 'hidden services and private details stay private');
select pg_temp.act(null);
create function pg_temp.buy(p_user uuid, p_title text, p_price int) returns text language sql as $$ select public.instructor_pay_start('order', p_user, jsonb_build_object('instructor', pg_temp.g('i1'), 'title', p_title, 'price_cents', p_price))->>'id' $$;
select pg_temp.fails('select pg_temp.buy(''00000000-0000-4000-8000-0000000fb004'', ''One-to-one'', 3000)', 'not_available', 'the switch is checked by the database');
insert into v select 'free', pg_temp.plan('k1', null, null, '2 days');
select pg_temp.ok(pg_temp.sess(pg_temp.g('free')) = 'scheduled/-', 'sessions work as before while payments are off');
select pg_temp.act(:B);
select pg_temp.fails('select public.admin_instructor_payments(true)', 'forbidden', 'only a super admin switches payments on');
select pg_temp.act(:A);
select public.admin_instructor_payments(true);

-- buying a service --------------------------------------------------------------------------------------
select pg_temp.act(null);
select pg_temp.fails('select pg_temp.buy(''00000000-0000-4000-8000-0000000fb004'', ''One-to-one'', 100)', 'price_changed', 'the browser cannot choose the price');
select pg_temp.fails('select pg_temp.buy(''00000000-0000-4000-8000-0000000fb004'', ''Secret'', 9900)', 'not_available', 'a hidden service cannot be bought');
select pg_temp.fails('select pg_temp.buy(''00000000-0000-4000-8000-0000000fb004'', ''Course'', 0)', 'not_available', 'recorded courses are coming soon');
insert into v select 'pay1', pg_temp.buy(:L, 'Pack of three', 10000);
select pg_temp.fails(format('select public.instructor_pay_done(%L, ''cs_1'', ''pi_1'', 100, ''cad'', false)', pg_temp.g('pay1')), 'mismatch', 'a different amount is refused');
select public.instructor_pay_opened(pg_temp.g('pay1')::uuid, 'cs_1', false);
select pg_temp.fails(format('select public.instructor_pay_done(%L, ''cs_other'', ''pi_1'', 10000, ''cad'', false)', pg_temp.g('pay1')), 'mismatch', 'another checkout cannot pay for it');
select pg_temp.ok((pg_temp.pay(pg_temp.g('pay1'), '1')->>'fresh')::boolean and not (pg_temp.pay(pg_temp.g('pay1'), '1')->>'fresh')::boolean, 'the same payment counts once');
insert into v select 'o1', public.instructor_portal_thread(pg_temp.h('k1'), pg_temp.g('thread')::uuid, 0)#>>'{orders,0,id}';
select pg_temp.ok(jsonb_array_length(public.instructor_portal_thread(pg_temp.h('k1'), pg_temp.g('thread')::uuid, 0)->'orders') = 1, 'one service, not two');
select pg_temp.fails('select pg_temp.plan(''k2'', pg_temp.g(''o1''), null, ''2 days'')', 'not_found', 'another teacher cannot touch it');
insert into v select 's1', pg_temp.plan('k1', pg_temp.g('o1'), null, '2 days');
insert into v select 's2', pg_temp.plan('k1', pg_temp.g('o1'), null, '3 days');
insert into v select 's3', pg_temp.plan('k1', pg_temp.g('o1'), null, '4 days');
select pg_temp.ok(pg_temp.n(format('select sum(price_cents) from public.instructor_sessions where order_id = %L', pg_temp.g('o1'))) = 10000, 'the three parts add up to $100 exactly');
select pg_temp.fails('select pg_temp.plan(''k1'', pg_temp.g(''o1''), null, ''5 days'')', 'bad_state', 'no fourth session');
select pg_temp.fails('select pg_temp.act_as(''k1'', jsonb_build_object(''action'', ''session_status'', ''session_id'', pg_temp.g(''s1''), ''status'', ''done''))', 'bad_state', 'not done before it happened');
select pg_temp.act(:M);
select pg_temp.fails('select public.learner_session_act(pg_temp.g(''s1'')::uuid, ''cancel'', null)', 'not_found', 'another learner cannot cancel it');
select pg_temp.fails('select public.learner_order_stop(pg_temp.g(''o1'')::uuid)', 'not_found', 'another learner cannot stop it');
select pg_temp.act(:L);
select public.learner_session_act(pg_temp.g('s1')::uuid, 'cancel', null);
select pg_temp.ok((public.learner_thread(pg_temp.g('thread')::uuid, 0)#>>'{orders,0,left}')::int = 1, 'cancelled in time: the session goes back to the service');
select pg_temp.past(pg_temp.g('s2'), '1 hour');
select pg_temp.fails('select public.learner_session_act(pg_temp.g(''s2'')::uuid, ''cancel'', null)', 'bad_state', 'no cancelling after it took place');
select public.learner_session_act(pg_temp.g('s2')::uuid, 'confirm', null);
select pg_temp.fails('select public.learner_session_act(pg_temp.g(''s2'')::uuid, ''report'', ''x'')', 'bad_state', 'confirmed: no report afterwards');
select pg_temp.past(pg_temp.g('s3'), '1 hour');
select public.learner_session_act(pg_temp.g('s3')::uuid, 'report', 'The teacher never came');
select pg_temp.ok(pg_temp.sess(pg_temp.g('s3')) = 'scheduled/disputed', 'reported: the money is on hold');
select public.learner_order_stop(pg_temp.g('o1')::uuid);
select pg_temp.fails('select public.learner_order_stop(pg_temp.g(''o1'')::uuid)', 'bad_state', 'stopped once');
select pg_temp.act(:B);
select public.admin_instructor_settle(pg_temp.g('s3')::uuid, 'refund');
select pg_temp.fails('select public.admin_instructor_settle(pg_temp.g(''s3'')::uuid, ''refund'')', 'bad_state', 'settled once');
select pg_temp.ok(pg_temp.n('select sum(amount_cents) from public.instructor_refunds') = 10000 - pg_temp.n(format('select price_cents from public.instructor_sessions where id = %L', pg_temp.g('s2'))), 'everything but the session that took place goes back');
select pg_temp.act(:L);
select public.instructor_review_save(pg_temp.g('i1')::uuid, 5, 'Great');
select pg_temp.act(:M);
select pg_temp.fails('select public.instructor_review_save(pg_temp.g(''i1'')::uuid, 1, ''x'')', 'no_session', 'no stars without a session');

-- refunds at Stripe -------------------------------------------------------------------------------------
select pg_temp.act(null);
create temp table c as select * from jsonb_to_recordset(public.instructor_refunds_claim(20)) x(id uuid, amount int, intent text); grant select on c to authenticated;
select pg_temp.ok((select count(*) from c) = 2 and public.instructor_refunds_claim(20) = '[]', 'each refund is handed out once');
select pg_temp.ok(public.instructor_refund_seen('pi_1', 're_1', (select amount from c limit 1), 'succeeded', (select id from c limit 1)) and public.instructor_refund_seen('pi_1', 're_1', 1, 'succeeded', null), 'a refund seen twice stays one');
select pg_temp.ok(not public.instructor_refund_seen('pi_plan', 're_9', 1, 'succeeded', null) and not public.instructor_dispute_seen('pi_plan', 'lost', true), 'plan payments are not ours');
select pg_temp.ok(public.instructor_refund_seen('pi_1', 're_2', (select amount from c offset 1), 'failed', (select id from c offset 1), 'expired_or_canceled_card'), 'a failed refund');
select pg_temp.ok(pg_temp.n('select count(*) from public.instructor_events where kind = ''money'' and note like ''%did not reach%''') = 1, 'the team hears about a failed refund');

-- a session with its own price ---------------------------------------------------------------------------
select pg_temp.fails('select pg_temp.plan(''k1'', null, null, ''2 days'')', 'bad_price', 'a price is needed once payments are on');
insert into v select 'p1', pg_temp.plan('k1', null, 5000, '2 days');
select pg_temp.act(:L);
select pg_temp.ok((select x->>'meet_url' from jsonb_array_elements(public.learner_thread(pg_temp.g('thread')::uuid, 0)->'sessions') x where x->>'id' = pg_temp.g('p1')) = '', 'no Meet link before it is paid');
select pg_temp.act(null);
select pg_temp.fails('select public.instructor_pay_start(''session'', ''00000000-0000-4000-8000-0000000fb005'', jsonb_build_object(''session'', pg_temp.g(''p1'')))', 'not_found', 'another learner cannot pay for it');
insert into v select 'pay2', public.instructor_pay_start('session', :L, jsonb_build_object('session', pg_temp.g('p1')))->>'id';
insert into v select 'pay3', public.instructor_pay_start('session', :L, jsonb_build_object('session', pg_temp.g('p1')))->>'id';
select pg_temp.pay(pg_temp.g('pay2'), '2'), pg_temp.pay(pg_temp.g('pay3'), '3');
select pg_temp.ok(pg_temp.sess(pg_temp.g('p1')) = 'scheduled/held' and pg_temp.n(format('select amount_cents from public.instructor_refunds where payment_id = %L', pg_temp.g('pay3'))) = 5000, 'paid twice in two windows: the second goes back');
select pg_temp.act(:L);
select pg_temp.ok(public.learner_thread(pg_temp.g('thread')::uuid, 0)::text like '%abc-defg-hij%', 'the Meet link shows once it is paid');
reset role; update public.instructor_sessions set starts_at = now() + interval '3 hours' where id = pg_temp.g('p1')::uuid;
select pg_temp.act(:L);
select public.learner_session_act(pg_temp.g('p1')::uuid, 'cancel', null);
select pg_temp.ok(pg_temp.sess(pg_temp.g('p1')) = 'cancelled/released', 'cancelled less than 24 hours before: the teacher is paid');
select pg_temp.act(null);
insert into v select 'p2', pg_temp.plan('k1', null, 5000, '2 hours');
insert into v select 'pay4', public.instructor_pay_start('session', :L, jsonb_build_object('session', pg_temp.g('p2')))->>'id';
select pg_temp.pay(pg_temp.g('pay4'), '4');
select pg_temp.act_as('k1', jsonb_build_object('action', 'session_status', 'session_id', pg_temp.g('p2'), 'status', 'cancelled'));
select pg_temp.ok(pg_temp.sess(pg_temp.g('p2')) = 'cancelled/refunded', 'the teacher cancels: always a full refund');
insert into v select 'p3', pg_temp.plan('k1', null, 5000, '2 hours');
insert into v select 'pay5', public.instructor_pay_start('session', :L, jsonb_build_object('session', pg_temp.g('p3')))->>'id';
select pg_temp.pay(pg_temp.g('pay5'), '5');
select pg_temp.past(pg_temp.g('p3'), '47 hours');
select public.teacher_sweep();
select pg_temp.ok(pg_temp.sess(pg_temp.g('p3')) = 'scheduled/held', '47 hours later: still on hold');
select pg_temp.past(pg_temp.g('p3'), '8 days');
select public.teacher_sweep();
select pg_temp.ok(pg_temp.sess(pg_temp.g('p3')) = 'done/released', '48 hours after the end the session counts as done');

-- payouts by hand ----------------------------------------------------------------------------------------
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_instructor_payout(%L, ''x'', 4500)', pg_temp.g('i1')), 'no_payout_details', 'no payout without knowing where');
select pg_temp.act(null);
select public.teacher_payout(pg_temp.h('k1'), 'interac', 'Example bank details');
select pg_temp.act(:U);
select pg_temp.fails('select public.admin_instructor_money()', 'forbidden', 'support cannot open the money page');
select pg_temp.ok(public.admin_teacher_info(pg_temp.g('i1')::uuid)#>>'{payout,details}' = 'Only admins see this', 'support cannot read bank details');
select pg_temp.act(:B);
select pg_temp.fails(format('select public.admin_instructor_payout(%L, ''x'', 9000)', pg_temp.g('i1')), 'amount_changed', 'the amount on screen must be the amount due');
select public.admin_instructor_payout(pg_temp.g('i1')::uuid, 'Interac 1', 4500);
select pg_temp.fails(format('select public.admin_instructor_payout(%L, ''x'', 4500)', pg_temp.g('i1')), 'bad_state', 'paid once');
select pg_temp.ok(pg_temp.sess(pg_temp.g('p3')) = 'done/paid_out' and pg_temp.sess(pg_temp.g('s2')) = 'done/released', 'only sessions a week old are paid; 10% stays with Parlé 7');

-- demo calls, monthly fee, account deletion ---------------------------------------------------------------
select pg_temp.act(null);
select public.instructor_demo_book(:M, pg_temp.g('i1')::uuid, now() + interval '20 hours');
select pg_temp.fails('select public.instructor_demo_book(''00000000-0000-4000-8000-0000000fb005'', pg_temp.g(''i1'')::uuid, now() + interval ''30 hours'')', 'demo_used', 'one demo per teacher');
select pg_temp.fails('select public.instructor_demo_book(''00000000-0000-4000-8000-0000000fb004'', pg_temp.g(''i1'')::uuid, now() + interval ''20 hours'')', 'slot_taken', 'a time is given once');
select pg_temp.act(:A);
select public.admin_teacher_founder(pg_temp.g('i1')::uuid, false);
reset role; update public.instructors set published_at = now() - interval '35 days' where id = pg_temp.g('i1')::uuid;
select pg_temp.act(:M);
select pg_temp.ok(public.instructor_get(pg_temp.g('slug')) is not null, 'the fee starts when payments start, not before');
reset role; update public.instructor_settings set payments_on_at = now() - interval '25 days';
select pg_temp.act(null); select public.teacher_sweep(); select public.teacher_sweep();
select pg_temp.ok(pg_temp.n('select count(*) from public.instructor_mail where kind = ''hosting''') = 1, 'one reminder before the first charge');
reset role; update public.instructor_settings set payments_on_at = now() - interval '45 days'; update public.instructors set published_at = now() - interval '45 days' where id = pg_temp.g('i1')::uuid;
select pg_temp.act(:L);
select pg_temp.ok(public.instructor_get(pg_temp.g('slug'))->>'status' = 'paused' and not (public.instructor_get(pg_temp.g('slug'))->>'can_buy')::boolean and jsonb_array_length(public.instructors_list()->'live') = 0, 'fee unpaid for a week: hidden from the list, still open to their learner');
select pg_temp.act(null);
insert into v select 'pay6', public.instructor_pay_start('hosting', null, jsonb_build_object('hash', pg_temp.h('k1')))->>'id';
select pg_temp.pay(pg_temp.g('pay6'), '6');
select pg_temp.act(:M);
select pg_temp.ok(jsonb_array_length(public.instructors_list()->'live') = 1, 'paid: visible again');
select pg_temp.act(null);
insert into v select 'pay7', pg_temp.buy(:L, 'Pack of three', 10000);
select pg_temp.pay(pg_temp.g('pay7'), '7');
reset role;
delete from public.profiles where id = :L;
select pg_temp.ok((select sum(amount_cents) from public.instructor_refunds where payment_id = pg_temp.g('pay7')::uuid) = 10000, 'learner deletes their account: unused sessions are refunded');
select pg_temp.ok((select count(*) from public.instructor_earned) = 3, 'what the teacher earned stays theirs');
select pg_temp.act(:B);
select pg_temp.ok(public.admin_instructor_money()::text not like '%Zoe%', 'without the learner''s name');
select public.admin_instructor_status(pg_temp.g('i1')::uuid, 'archived');
select pg_temp.act(null);
select pg_temp.fails('select public.teacher_load(pg_temp.h(''k1''))', 'not_found', 'removed: signed out for good');
reset role;
select count(*) as passed from _results where ok;
rollback;
