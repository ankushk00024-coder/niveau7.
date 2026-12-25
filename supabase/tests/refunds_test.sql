-- Parlé 7 · refunds from the admin panel: who may, how much, once only, history, failed refunds, revenue, plan end.
-- One transaction, rolled back.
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
\set S '''ssssssssssssssssssssssssssssssssssssssssssssssss'''
\set A '''00000000-0000-4000-8000-0000000fa001'''
\set B '''00000000-0000-4000-8000-0000000fa002'''
\set L '''00000000-0000-4000-8000-0000000fa003'''
\set N '''00000000-0000-4000-8000-0000000fa004'''
insert into private.billing_config (secret_hash) values ('\x00') on conflict (id) do nothing;
insert into auth.users (id, email, raw_user_meta_data) values (:A, 'refund-super@test.n7', '{}'), (:B, 'refund-admin@test.n7', '{}'),
  (:L, 'refund-payer@test.n7', '{"full_name":"Zoe Refundtest"}'), (:N, 'refund_none@test.n7', '{}');
update public.profiles set role = 'super_admin' where id = :A;
update public.profiles set role = 'admin' where id = :B;

select pg_temp.act(null);
select public.billing_customer_put(:S, :L, 'cus_rf', true);
create function pg_temp.sub(st text, at bigint) returns jsonb language sql as $$
  select jsonb_build_object('id', 'sub_rf', 'customer', 'cus_rf', 'user_id', '00000000-0000-4000-8000-0000000fa003', 'status', st, 'price_id', 'price_t', 'plan_id', 'premium_monthly', 'currency', 'cad',
    'interval', 'month', 'current_period_start', extract(epoch from now())::bigint, 'current_period_end', extract(epoch from now() + interval '30 days')::bigint, 'cancel_at_period_end', false, 'livemode', true, 'synced_at', at) $$;
select public.billing_apply_subscription(:S, pg_temp.sub('active', 1000));
create function pg_temp.inv(n int, ago interval) returns jsonb language sql as $$
  select jsonb_build_object('id', 'in_rf' || n, 'customer', 'cus_rf', 'subscription', 'sub_rf', 'status', 'paid', 'currency', 'cad', 'total', 2900, 'amount_due', 2900, 'amount_paid', 2900,
    'payment_status', 'succeeded', 'payment_intent', 'pi_rf' || n, 'charge', 'ch_rf' || n, 'plan_id', 'premium_monthly', 'paid_at', extract(epoch from now() - ago)::bigint, 'livemode', true) $$;
select public.billing_apply_invoice(:S, pg_temp.inv(1, '31 days'));
select public.billing_apply_invoice(:S, pg_temp.inv(2, '1 hour'));
reset role;
create temp table p as select (select id from public.billing_payments where stripe_invoice_id = 'in_rf1') as old, (select id from public.billing_payments where stripe_invoice_id = 'in_rf2') as cur;
grant select on p to authenticated, service_role;
create function pg_temp.rf(id text, pi text, amt int, st text, total int, req text default null, why text default null) returns jsonb language sql as $$
  select jsonb_build_object('id', id, 'charge', replace(pi, 'pi_', 'ch_'), 'payment_intent', pi, 'amount', amt, 'currency', 'cad', 'status', st, 'charge_amount_refunded', total, 'request', req, 'failure_reason', why) $$;

-- who may
select pg_temp.act(:B);
select pg_temp.fails('select public.admin_refund_people(null)', 'forbidden', 'an admin cannot open refunds');
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 100, ''requested'', null, false)', (select cur from p)), 'forbidden', 'an admin cannot refund');
select pg_temp.act(:L);
select pg_temp.fails('select public.admin_refunds(10, 0)', 'forbidden', 'a learner cannot see refunds');
select pg_temp.fails('select * from public.billing_refund_requests', 'permission denied', 'the table is closed to learners');
select pg_temp.fails('select public.billing_refund_refused(gen_random_uuid(), ''x'')', 'permission denied', 'only the server can close a request');

-- search
select pg_temp.act(:A);
select pg_temp.ok((public.admin_me()->'perms') ? 'subs.refund', 'a super admin may refund');
select pg_temp.ok((select jsonb_array_length(r) = 1 and r->0->>'id' = :L and jsonb_array_length(r->0->'payments') = 2 and (r->0->'payments'->0->>'latest')::boolean and (r->0->'payments'->0->>'renews')::boolean
  and not (r->0->'payments'->1->>'latest')::boolean and (r->0->'payments'->0->>'refundable')::int = 2900 from (select public.admin_refund_people('zoe refundt') r) x), 'found by name with both payments, newest first');
select pg_temp.ok((select jsonb_array_length(r) = 1 and r->0->'payments' = '[]'::jsonb from (select public.admin_refund_people('refund_none') r) x), 'someone who never paid is found too (and _ is not a wildcard)');
select pg_temp.ok((select jsonb_array_length(public.admin_refund_people(:L)) = 1), 'found by id');

-- partial refund of the current payment
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 2901, ''requested'', null, false)', (select cur from p)), 'refund_too_much', 'never more than was paid');
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 0, ''requested'', null, false)', (select cur from p)), 'refund_too_much', 'zero is refused');
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 100, ''because'', null, false)', (select cur from p)), 'validation', 'unknown reason refused');
create temp table base as select (public.admin_subscriptions('all', 5, 0)->'stats') as subs, public.admin_overview(current_date - 60, current_date, 'UTC') as ov, (public.admin_refunds(5, 0)->'stats'->>'revenue')::bigint as rev;
grant select on base to authenticated;
select pg_temp.ok((select r->>'payment_intent' = 'pi_rf2' and (r->>'livemode')::boolean and not (r->>'ends_plan')::boolean and r->>'subscription' = 'sub_rf' and r->>'status' = 'started'
  from (select public.admin_refund_start('00000000-0000-4000-8000-00000000f001', (select cur from p), 1000, 'requested', ' asked by mail ', true) r) x), 'start returns what Stripe needs');
select pg_temp.ok((select r->>'status' = 'started' from (select public.admin_refund_start('00000000-0000-4000-8000-00000000f001', (select cur from p), 1000, 'requested', null, true) r) x), 'the same request again is the same request');
select pg_temp.fails(format('select public.admin_refund_start(''00000000-0000-4000-8000-00000000f001'', %L, 1500, ''requested'', null, true)', (select cur from p)), 'validation', 'a request cannot change its amount');
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 2000, ''requested'', null, false)', (select cur from p)), 'refund_too_much', 'an amount on its way is reserved');
reset role;
select pg_temp.ok((select count(*) = 1 from public.billing_refund_requests) and (select count(*) = 1 from public.admin_audit_logs where action = 'refund.create' and target_user_id = :L), 'one request, one audit line');
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_1', 'pi_rf2', 1000, 'succeeded', 1000, '00000000-0000-4000-8000-00000000f001'));
select public.billing_apply_refund(:S, pg_temp.rf('re_1', 'pi_rf2', 1000, 'succeeded', 1000, '00000000-0000-4000-8000-00000000f001'));
reset role;
select pg_temp.ok(private.billing_has_access(:L), 'a partial refund keeps the plan');
select pg_temp.ok((select status = 'sent' and stripe_refund_id = 're_1' and note = 'asked by mail' from public.billing_refund_requests where id = '00000000-0000-4000-8000-00000000f001'), 'request marked sent');
select pg_temp.ok((select count(*) = 1 from public.billing_notifications where kind = 'refund' and ref = 're_1' and data->>'full' = 'false'), 'one e-mail, even when the webhook repeats');
select pg_temp.ok((select livemode from public.billing_refunds where stripe_refund_id = 're_1'), 'live refund marked live');
select pg_temp.act(:A);
select pg_temp.ok((select (public.admin_refunds(5, 0)->'stats'->>'revenue')::bigint = rev - 1000 from base), 'revenue goes down by exactly the refund (refund page)');
select pg_temp.ok((select (public.admin_overview(current_date - 60, current_date, 'UTC')->'revenue'->>'all_time')::bigint = (ov->'revenue'->>'all_time')::bigint - 1000 from base), 'revenue goes down by exactly the refund (overview)');
select pg_temp.ok((select (public.admin_subscriptions('all', 5, 0)->'stats'->>'mrr') = (subs->>'mrr') from base), 'monthly revenue of a running plan is unchanged');
select pg_temp.ok((select r->>'email' = 'refund-payer@test.n7' and r->>'by' = 'refund-super@test.n7' and (r->>'amount')::int = 1000 and r->>'status' = 'succeeded' and r->>'reason' = 'requested' and r->>'email_status' = 'pending'
  from (select public.admin_refunds(5, 0)->'rows'->0 r) x), 'history: who, how much, by whom');
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 1901, ''requested'', null, false)', (select cur from p)), 'refund_too_much', 'only the rest can be refunded');

-- refused by Stripe: the amount is free again, and the closed request cannot be reused
select public.admin_refund_start('00000000-0000-4000-8000-00000000f002', (select cur from p), 1900, 'technical', null, false);
select pg_temp.act(null);
select public.billing_refund_refused('00000000-0000-4000-8000-00000000f002', 'balance_low');
select pg_temp.act(:A);
select pg_temp.fails(format('select public.admin_refund_start(''00000000-0000-4000-8000-00000000f002'', %L, 1900, ''technical'', null, false)', (select cur from p)), 'refund_closed', 'a refused request stays closed');
select pg_temp.ok((select r->>'status' = 'failed' and r->>'error' = 'balance_low' from (select e r from jsonb_array_elements(public.admin_refunds(9, 0)->'rows') e where e->>'error' is not null) x), 'the refusal is in the history');

-- the whole OLD payment back: the current period stays
select pg_temp.ok((select not (public.admin_refund_start('00000000-0000-4000-8000-00000000f003', (select old from p), 2900, 'duplicate', null, false)->>'ends_plan')::boolean), 'an old payment does not end the plan');
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_3', 'pi_rf1', 2900, 'succeeded', 2900, '00000000-0000-4000-8000-00000000f003'));
reset role;
select pg_temp.ok(private.billing_has_access(:L), 'access kept after an old payment is refunded');

-- the bank sends it back: counts as revenue again, no e-mail for it, staff are told
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_3', 'pi_rf1', 2900, 'failed', 2900, '00000000-0000-4000-8000-00000000f003', 'expired_or_canceled_card'));
reset role;
select pg_temp.ok((select status = 'succeeded' and amount_refunded = 0 from public.billing_payments where stripe_invoice_id = 'in_rf1'), 'a failed refund gives the revenue back');
select pg_temp.ok((select status = 'failed' and error = 'expired_or_canceled_card' from public.billing_refund_requests where stripe_refund_id = 're_3'), 'request marked failed');
select pg_temp.ok((select count(*) = 1 from public.admin_notifications where title like 'Refund failed%'), 'staff notified once');

-- a refund that failed at once never e-mails the learner
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_4', 'pi_rf1', 500, 'failed', 0));
reset role;
select pg_temp.ok((select count(*) = 0 from public.billing_notifications where ref = 're_4'), 'no e-mail for a refund that failed at once');

-- the rest of the current payment: the plan ends
select pg_temp.act(:A);
select pg_temp.ok((select (public.admin_refund_start('00000000-0000-4000-8000-00000000f005', (select cur from p), 1900, 'requested', null, false)->>'ends_plan')::boolean), 'the rest of the latest payment ends the plan');
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_5', 'pi_rf2', 1900, 'succeeded', 2900, '00000000-0000-4000-8000-00000000f005'));
reset role;
select pg_temp.ok(not private.billing_has_access(:L), 'access ends with the full refund');
select pg_temp.ok((select data->>'full' = 'true' from public.billing_notifications where ref = 're_5'), 'the e-mail says the plan ended');
-- made inside Stripe: also listed
select pg_temp.act(null);
select public.billing_apply_refund(:S, pg_temp.rf('re_6', 'pi_rf1', 300, 'succeeded', 300));
-- disputed: refused
reset role;
select pg_temp.act(:A);
select pg_temp.ok((select e->'by' = 'null'::jsonb and (e->>'amount')::int = 300 from jsonb_array_elements(public.admin_refunds(9, 0)->'rows') e where e->>'ref' = 're_6'), 'a refund made in Stripe is listed');
reset role; update public.billing_payments set disputed = true where stripe_invoice_id = 'in_rf1';
select pg_temp.act(:A);
select pg_temp.fails(format('select public.admin_refund_start(gen_random_uuid(), %L, 100, ''requested'', null, false)', (select old from p)), 'payment_disputed', 'a disputed payment is refused');
reset role;
select count(*) || ' refund checks passed' from _results where ok;
rollback;
