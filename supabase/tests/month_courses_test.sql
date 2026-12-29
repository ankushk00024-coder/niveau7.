-- Parlé 7 · courses sold by the month: equal monthly parts, any number of sessions, months not started go back. One transaction, rolled back.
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
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'month-super@test.n7', '{}'), (:L, 'month-learner@test.n7', '{"full_name":"Zoe Monthtest"}');
update public.profiles set role = 'super_admin' where id = :A;
create temp table v (k text primary key, x text); grant all on v to authenticated, service_role;
create function pg_temp.g(p text) returns text language sql as $$ select x from v where k = p $$;
create function pg_temp.h(p text) returns text language sql as $$ select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;
create function pg_temp.n(p_sql text) returns bigint language plpgsql security definer as $$ declare n bigint; begin execute p_sql into n; return n; end $$;
/** Time passes for one course: everything of it moves back. */
create function pg_temp.pass(p_order text, p_by interval) returns void language sql security definer as $$ update public.instructor_sessions set starts_at = starts_at - p_by where order_id = p_order::uuid $$;
create function pg_temp.buy(p_title text, p_price int, p_n text) returns text language plpgsql as $$
declare id text; begin
  id := public.instructor_pay_start('order', '00000000-0000-4000-8000-0000000fd004', jsonb_build_object('instructor', pg_temp.g('i'), 'title', p_title, 'price_cents', p_price))->>'id';
  perform public.instructor_pay_done(id::uuid, 'cs_' || p_n, 'pi_' || p_n, p_price, 'cad', false);
  return pg_temp.n2(id); end $$;
create function pg_temp.n2(p_pay text) returns text language sql security definer as $$ select o.id::text from public.instructor_orders o where payment_id = p_pay::uuid $$;
create function pg_temp.plan(p_order text, p_in interval) returns text language sql as $$
  select public.instructor_portal_act(pg_temp.h('k'), pg_temp.g('thread')::uuid, jsonb_build_object('action', 'session', 'title', 'Class', 'starts_at', now() + p_in, 'minutes', 60, 'meet_url', 'abc-defg-hij', 'order_id', p_order))#>>'{message,session_id}' $$;
create function pg_temp.months(p_order text) returns text language sql security definer as $$ select coalesce(string_agg(month || ':' || price_cents || ':' || pay_status, ' ' order by month), '') from public.instructor_sessions where order_id = p_order::uuid and month is not null $$;
create function pg_temp.o(p_order text) returns jsonb language sql as $$ select x from jsonb_array_elements(public.learner_thread(pg_temp.g('thread')::uuid, 0)->'orders') x where x->>'id' = p_order $$;

select pg_temp.act(:A);
insert into v select 'i', public.admin_instructor_save('{"name":"Month Teacher","email":"month@test.n7"}')->>'id';
reset role;
update public.instructors set status = 'live', published_at = now(), headline = 'H', bio = 'Bio', photo_path = 'photos/x.jpg', years_teaching = 3, portal_token_hash = pg_temp.h('k'),
  services = '[{"kind":"group","title":"Full course","price_cents":100000,"minutes":60,"months":7},{"kind":"one_on_one","title":"Big pack","price_cents":100000,"minutes":60,"sessions":300}]' where id = pg_temp.g('i')::uuid;
insert into public.instructor_signatures (instructor_id, name, version) values (pg_temp.g('i')::uuid, 'M T', 'v1');
select pg_temp.act(:A);
select public.admin_instructor_payments(true);
select pg_temp.act(:L);
insert into v select 'thread', public.instructor_connect(pg_temp.g('i')::uuid, 'Bonjour')->>'thread';

-- buying: no month starts before the first session --------------------------------------------------------
select pg_temp.act(null);
insert into v select 'c', pg_temp.buy('Full course', 100000, 'm1');
insert into v select 'p', pg_temp.buy('Big pack', 100000, 'm2');
select pg_temp.act(:L);
select pg_temp.ok(pg_temp.o(pg_temp.g('c'))->'months' = '[]' and (pg_temp.o(pg_temp.g('c'))->>'sessions')::int = 7 and (pg_temp.o(pg_temp.g('c'))->>'refundable_cents')::int = 100000, 'a 7-month course, nothing used yet');
select pg_temp.ok((pg_temp.o(pg_temp.g('p'))->>'sessions')::int = 300 and pg_temp.o(pg_temp.g('p'))->'months' is null, 'a pack can have 300 sessions');

-- planning ------------------------------------------------------------------------------------------------
select pg_temp.act(null);
insert into v select 's1', pg_temp.plan(pg_temp.g('c'), '3 days');
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '', 'more than 24 hours before the first session: the whole price can still go back');
select pg_temp.plan(pg_temp.g('c'), make_interval(days => 3 + n)) from generate_series(1, 14) n;
select pg_temp.ok(pg_temp.n(format('select count(*) from public.instructor_sessions where order_id = %L and month is null and pay_status is null', pg_temp.g('c'))) = 15, 'more sessions than months, none with a price');
select pg_temp.act(:L);
select public.learner_session_act(pg_temp.g('s1')::uuid, 'cancel', null);
select pg_temp.ok((pg_temp.o(pg_temp.g('c'))->>'refundable_cents')::int = 100000, 'cancelling one session changes no money');

-- the first month starts with the first session -----------------------------------------------------------
select pg_temp.pass(pg_temp.g('c'), '3 days 12 hours');
select pg_temp.act(null);
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '1:14286:held', 'within 24 hours of the first session: month 1 is fixed');
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '1:14286:held', 'once');
select pg_temp.act(:L);
select pg_temp.ok((pg_temp.o(pg_temp.g('c'))->>'refundable_cents')::int = 85714 and jsonb_array_length(pg_temp.o(pg_temp.g('c'))->'months') = 1, 'six months can still go back');
select pg_temp.ok(not exists (select 1 from jsonb_array_elements(public.learner_thread(pg_temp.g('thread')::uuid, 0)->'sessions') x where (x->>'minutes')::int > 600), 'a month is not shown as a session');
select pg_temp.fails(format('select public.learner_session_act(%L, ''cancel'', null)', pg_temp.o(pg_temp.g('c'))#>>'{months,0,id}'), 'bad_state', 'a month cannot be cancelled like a session');
select pg_temp.fails(format('select public.learner_session_act(%L, ''report'', ''x'')', pg_temp.o(pg_temp.g('c'))#>>'{months,0,id}'), 'bad_state', 'nor reported before it starts');

-- the teacher takes the first session back before it starts: the next one starts the course ---------------
select pg_temp.act(null);
select public.instructor_portal_act(pg_temp.h('k'), pg_temp.g('thread')::uuid, jsonb_build_object('action', 'session_status', 'session_id', (select s->>'id' from jsonb_array_elements(public.instructor_portal_thread(pg_temp.h('k'), pg_temp.g('thread')::uuid, 0)->'sessions') s
  where s->>'order_id' = pg_temp.g('c') and s->>'status' = 'scheduled' order by s->>'starts_at' limit 1), 'status', 'cancelled'));
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '', 'cancelled by the teacher: month 1 is open again');

-- months follow each other --------------------------------------------------------------------------------
select pg_temp.pass(pg_temp.g('c'), '2 days');
select public.teacher_sweep();
select pg_temp.pass(pg_temp.g('c'), '34 days');
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '1:14286:released 2:14286:held', 'a month after it ended: released; the next one runs');
select pg_temp.act(:L);
select public.learner_session_act((pg_temp.o(pg_temp.g('c'))#>>'{months,1,id}')::uuid, 'report', 'No class for two weeks');
select pg_temp.pass(pg_temp.g('c'), '31 days');
select pg_temp.act(null);
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) = '1:14286:released 2:14286:disputed', 'a running month can be reported; nothing more is taken meanwhile');
select pg_temp.act(:A);
select public.admin_instructor_settle((select r->>'id' from jsonb_array_elements(public.admin_instructor_money()->'rows') r where (r->>'month')::int = 2)::uuid, 'release');
select pg_temp.ok((select (r->>'months')::int = 7 from jsonb_array_elements(public.admin_instructor_money()->'rows') r where (r->>'month')::int = 2), 'the team sees month 2 of 7');
select pg_temp.act(null);
select public.teacher_sweep();
select pg_temp.ok(pg_temp.months(pg_temp.g('c')) like '%2:14286:released 3:14286:held', 'settled: the course goes on');

-- stopping ------------------------------------------------------------------------------------------------
select pg_temp.act(:L);
select public.learner_order_stop(pg_temp.g('c')::uuid);
reset role;
select pg_temp.ok((select sum(price_cents) from public.instructor_sessions where order_id = pg_temp.g('c')::uuid and month is not null) + (select refund_cents from public.instructor_orders where id = pg_temp.g('c')::uuid) = 100000, 'stopped: the parts and the refund add up to the price');
select pg_temp.ok((select refund_cents from public.instructor_orders where id = pg_temp.g('c')::uuid) = 57142, 'four months go back');
select pg_temp.act(null);
select pg_temp.ok(pg_temp.plan(pg_temp.g('c'), '1 day') is not null, 'the month already paid is still taught');
select pg_temp.pass(pg_temp.g('c'), '40 days');
select public.teacher_sweep();
select pg_temp.ok(pg_temp.n(format('select count(*) from public.instructor_sessions where order_id = %L and month is not null', pg_temp.g('c'))) = 3, 'no new month after stopping');
select pg_temp.fails(format('select pg_temp.plan(%L, ''1 day'')', pg_temp.g('c')), 'bad_state', 'nothing to plan once it is over');

-- to the end ----------------------------------------------------------------------------------------------
insert into v select 'e', pg_temp.buy('Full course', 100000, 'm3');
select pg_temp.plan(pg_temp.g('e'), '1 hour');
select pg_temp.ok(pg_temp.months(pg_temp.g('e')) = '1:14286:held', 'planned for today: month 1 starts at once');
select pg_temp.pass(pg_temp.g('e'), '400 days');
select public.teacher_sweep(); select public.teacher_sweep();
reset role;
select pg_temp.ok((select count(*) = 7 and sum(price_cents) = 100000 and bool_and(pay_status = 'released') from public.instructor_sessions where order_id = pg_temp.g('e')::uuid and month is not null), 'all seven parts add up to the price');
select pg_temp.act(:L);
select pg_temp.fails(format('select public.learner_order_stop(%L)', pg_temp.g('e')), 'bad_state', 'nothing left to give back');

-- the learner deletes the account during month 1 -----------------------------------------------------------
select pg_temp.act(null);
insert into v select 'd', pg_temp.buy('Full course', 100000, 'm4');
select pg_temp.plan(pg_temp.g('d'), '1 hour');
select pg_temp.pass(pg_temp.g('d'), '2 days');
reset role;
insert into v select 'dp', payment_id::text from public.instructor_orders where id = pg_temp.g('d')::uuid;
insert into v select 'dm', id::text from public.instructor_sessions where order_id = pg_temp.g('d')::uuid and month = 1;
delete from public.profiles where id = :L;
select pg_temp.ok((select sum(amount_cents) from public.instructor_refunds where payment_id = pg_temp.g('dp')::uuid) = 85714, 'account deleted: the six other months go back');
select pg_temp.ok((select price_cents from public.instructor_earned where id = pg_temp.g('dm')::uuid) = 14286, 'the month that has started stays the teacher''s');
select pg_temp.ok(not has_function_privilege('authenticated', 'private.instr_months_open(uuid)', 'execute') and not has_function_privilege('anon', 'private.instr_months_open(uuid)', 'execute'), 'learners cannot call it');
select count(*) as passed from _results where ok;
rollback;
