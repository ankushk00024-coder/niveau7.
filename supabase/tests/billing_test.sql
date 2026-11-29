-- Parlé 7 · billing suite: provisioning rules, idempotency, ordering, refunds/disputes, trials, RLS and the server-only gate.
-- Runs in one transaction and rolls back. Concurrency is covered separately (billing_concurrency.sh).
begin;

create temp table _results (n serial, label text, ok boolean);
grant all on _results to anon, authenticated, service_role; grant usage on sequence _results_n_seq to anon, authenticated, service_role;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  insert into _results(label, ok) values (label, coalesce(cond, false));
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
end $$;
create function pg_temp.fails(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then insert into _results(label, ok) values (label, true); return; end;
  insert into _results(label, ok) values (label, false);
  raise exception 'FAIL (no error): %', label;
end $$;
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;
create function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  execute 'set local role service_role';
end $$;
create function pg_temp.sub(id text, cus text, uid text, st text, cpe bigint, synced bigint, cancel_end boolean default false, ended bigint default null) returns jsonb
language sql as $$
  select jsonb_build_object('id', id, 'customer', cus, 'user_id', uid, 'status', st, 'price_id', 'price_test', 'plan_id', 'premium_monthly', 'currency', 'cad',
    'interval', 'month', 'current_period_start', cpe - 2592000, 'current_period_end', cpe, 'cancel_at_period_end', cancel_end, 'ended_at', ended,
    'livemode', false, 'synced_at', synced) $$;

insert into private.billing_config (secret_hash) values ('\x00') on conflict (id) do nothing;
\set S '''ssssssssssssssssssssssssssssssssssssssssssssssss'''

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000aaa1', 'pay.a@test.n7'),
  ('00000000-0000-4000-8000-00000000bbb1', 'pay.b@test.n7'),
  ('00000000-0000-4000-8000-00000000ccc1', 'pay.c@test.n7');

-- ── server-only gate: only the service role (the server's secret key) may call billing functions ───
select pg_temp.as_anon();
select pg_temp.fails($$select public.billing_customer_get(null, '00000000-0000-4000-8000-00000000aaa1', false)$$, 'anonymous caller is refused');
select pg_temp.fails($$select public.billing_apply_subscription(null, '{}'::jsonb)$$, 'anonymous caller cannot apply a subscription');
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-00000000aaa1');
select pg_temp.fails($$select public.billing_customer_get(null, '00000000-0000-4000-8000-00000000aaa1', false)$$, 'signed-in learner is refused');
reset role;
select pg_temp.as_service();
select pg_temp.ok(public.billing_customer_put(:S, '00000000-0000-4000-8000-00000000aaa1', 'cus_A', false) = 'cus_A', 'server links customer A (anon key + secret)');
select pg_temp.ok(public.billing_customer_put(:S, '00000000-0000-4000-8000-00000000aaa1', 'cus_A2', false) = 'cus_A', 'second customer for same user is not linked (first wins)');
select pg_temp.ok(public.billing_customer_put(:S, '00000000-0000-4000-8000-00000000bbb1', 'cus_B', false) = 'cus_B', 'server links customer B');
reset role;

-- ── checkout: one live attempt per user + plan ──────────────────────────────
select pg_temp.as_service();
create temp table _a as select public.billing_checkout_begin(:S, '00000000-0000-4000-8000-00000000aaa1', 'premium_monthly', false) j;
select pg_temp.ok((select (j->>'attempt_id') is not null from _a), 'checkout begin returns an attempt');
select pg_temp.ok((select public.billing_checkout_begin(:S, '00000000-0000-4000-8000-00000000aaa1', 'premium_monthly', false)->>'attempt_id' = j->>'attempt_id' from _a),
                  'double click reuses the same attempt (same idempotency key)');
select pg_temp.ok((select (j->>'claimed')::boolean from _a), 'first request claims the attempt (it creates the session)');
select pg_temp.ok(not (public.billing_checkout_begin(:S, '00000000-0000-4000-8000-00000000aaa1', 'premium_monthly', false)->>'claimed')::boolean,
                  'a concurrent click does not claim it (it waits and reuses the URL)');
reset role;
update public.billing_checkout_attempts set claimed_at = now() - interval '1 minute' where user_id = '00000000-0000-4000-8000-00000000aaa1';
select pg_temp.as_service();
create temp table _b as select public.billing_checkout_begin(:S, '00000000-0000-4000-8000-00000000aaa1', 'premium_monthly', false) j;
select pg_temp.ok((select (j->>'claimed')::boolean and (j->>'claim_no')::int = 2 from _b), 'a claim stuck for 30 s is taken over with a new claim number (new key)');
select public.billing_checkout_opened(:S, (select (j->>'attempt_id')::uuid from _a), 'cs_A1', 'https://checkout.stripe.com/c/pay/cs_A1', now() + interval '30 minutes');
select pg_temp.ok((select public.billing_checkout_begin(:S, '00000000-0000-4000-8000-00000000aaa1', 'premium_monthly', false)->>'url' = 'https://checkout.stripe.com/c/pay/cs_A1'),
                  'open session URL is returned again instead of a new session');
reset role;

-- ── events: claim / duplicate / busy / retry ───────────────────────────────
select pg_temp.as_service();
select pg_temp.ok(public.billing_event_claim(:S, 'evt_1', 'invoice.paid', 'in_1', false, '2026-11-18.endive', 1800000000) = 'claimed', 'new event is claimed');
select pg_temp.ok(public.billing_event_claim(:S, 'evt_1', 'invoice.paid', 'in_1', false, '2026-11-18.endive', 1800000000) = 'busy', 'concurrent delivery of same event is busy');
select public.billing_event_finish(:S, 'evt_1', 'failed', 'boom');
select pg_temp.ok(public.billing_event_claim(:S, 'evt_1', 'invoice.paid', 'in_1', false, '2026-11-18.endive', 1800000000) = 'claimed', 'failed event can be retried');
select public.billing_event_finish(:S, 'evt_1', 'processed', null);
select pg_temp.ok(public.billing_event_claim(:S, 'evt_1', 'invoice.paid', 'in_1', false, '2026-11-18.endive', 1800000000) = 'duplicate', 'processed event is a duplicate (replay ignored)');
reset role;
select pg_temp.ok((select attempt_count = 2 and status = 'processed' from public.stripe_events where stripe_event_id = 'evt_1'), 'event row keeps attempts + status');

-- ── subscription lifecycle ──────────────────────────────────────────────────
select pg_temp.as_service();
-- created but unpaid: no access
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'incomplete', extract(epoch from now() + interval '30 days')::bigint, 1000));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'incomplete subscription gives no access');

select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'active', extract(epoch from now() + interval '30 days')::bigint, 2000));
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A1', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'paid', 'currency', 'cad',
  'subtotal', 2900, 'tax', 0, 'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'billing_reason', 'subscription_create', 'payment_status', 'succeeded',
  'payment_intent', 'pi_A1', 'charge', 'ch_A1', 'paid_at', extract(epoch from now())::bigint, 'created', extract(epoch from now())::bigint, 'livemode', false));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'active + paid first invoice gives access');
select pg_temp.ok((select tier = 'premium' and source = 'stripe' and will_renew from public.entitlements where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'summary row says premium, renewing');
select pg_temp.ok((select count(*) = 1 from public.billing_payments where user_id = '00000000-0000-4000-8000-00000000aaa1' and status = 'succeeded' and amount = 2900), 'payment recorded once in cents');
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'user B has no access from A''s payment');

-- same invoice event again (or invoice.payment_succeeded for the same invoice): nothing duplicated
select pg_temp.as_service();
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A1', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'paid', 'currency', 'cad',
  'subtotal', 2900, 'tax', 0, 'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'payment_status', 'succeeded', 'livemode', false));
-- a late "open" snapshot of the same invoice must not undo paid
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A1', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'open', 'currency', 'cad',
  'subtotal', 2900, 'total', 2900, 'amount_due', 2900, 'amount_paid', 0, 'payment_status', 'processing', 'livemode', false));
reset role;
select pg_temp.ok((select count(*) = 1 from public.billing_payments where stripe_invoice_id = 'in_A1'), 'duplicate invoice event: still one payment');
select pg_temp.ok((select count(*) = 1 from public.billing_entitlements where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'duplicate events: still one grant');
select pg_temp.ok((select status = 'paid' from public.billing_invoices where stripe_invoice_id = 'in_A1'), 'late open snapshot does not undo paid');
select pg_temp.ok((select status = 'succeeded' from public.billing_payments where stripe_invoice_id = 'in_A1'), 'late snapshot does not undo payment success');

-- stale subscription snapshot (older synced_at) is ignored
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'incomplete', extract(epoch from now() + interval '30 days')::bigint, 1500));
reset role;
select pg_temp.ok((select status = 'active' from public.billing_subscriptions where stripe_subscription_id = 'sub_A'), 'out-of-order older snapshot ignored');

-- renewal: new invoice, period extended, no second subscription
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'active', extract(epoch from now() + interval '60 days')::bigint, 3000));
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A2', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'paid', 'currency', 'cad',
  'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'billing_reason', 'subscription_cycle', 'payment_status', 'succeeded', 'livemode', false));
reset role;
select pg_temp.ok((select count(*) = 1 from public.billing_subscriptions where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'renewal: still one subscription');
select pg_temp.ok((select count(*) = 2 from public.billing_payments where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'renewal: history keeps both payments');
select pg_temp.ok((select expires_at > now() + interval '59 days' from public.billing_entitlements where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'renewal extends access');

-- failed renewal → past_due keeps access for the grace period, then none
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'past_due', extract(epoch from now() - interval '2 days')::bigint, 4000));
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A3', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'open', 'currency', 'cad',
  'total', 2900, 'amount_due', 2900, 'payment_status', 'failed', 'failure_code', 'card_declined', 'failure_reason', 'Your card was declined.', 'attempt_count', 1, 'livemode', false));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'past_due inside the grace period keeps access');
select pg_temp.ok((select status = 'failed' and failure_code = 'card_declined' from public.billing_payments where stripe_invoice_id = 'in_A3'), 'failed renewal recorded with reason');
select pg_temp.ok((select count(*) = 1 from public.billing_notifications where kind = 'payment_failed'), 'failed payment queued for a future email');
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'past_due', extract(epoch from now() - interval '9 days')::bigint, 4100));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'past_due beyond the 7-day grace loses access');
select pg_temp.as_service();
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_A3', 'customer', 'cus_A', 'subscription', 'sub_A', 'status', 'paid', 'currency', 'cad',
  'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'payment_status', 'succeeded', 'livemode', false));
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'active', extract(epoch from now() + interval '30 days')::bigint, 4200));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'recovered payment restores access');
select pg_temp.ok((select status = 'succeeded' and failure_code is null from public.billing_payments where stripe_invoice_id = 'in_A3'), 'retry success clears the failure');

-- scheduled cancellation keeps access until period end; deletion at period end ends it
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'active', extract(epoch from now() + interval '30 days')::bigint, 5000, true));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'cancel at period end keeps paid access');
select pg_temp.ok((select not will_renew from public.entitlements where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'summary shows it will not renew');
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_A', 'cus_A', '00000000-0000-4000-8000-00000000aaa1', 'canceled', extract(epoch from now() - interval '1 minute')::bigint, 6000, true,
  extract(epoch from now() - interval '1 minute')::bigint));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000aaa1'), 'ended subscription removes access');
select pg_temp.ok((select tier = 'free' from public.entitlements where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'summary back to free');
select pg_temp.ok((select count(*) = 3 from public.billing_payments where user_id = '00000000-0000-4000-8000-00000000aaa1'), 'history preserved after cancellation');

-- immediate cancellation mid-period ends access now
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_B', 'cus_B', '00000000-0000-4000-8000-00000000bbb1', 'active', extract(epoch from now() + interval '30 days')::bigint, 1000));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'B active');
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_B', 'cus_B', '00000000-0000-4000-8000-00000000bbb1', 'canceled', extract(epoch from now() + interval '30 days')::bigint, 2000, false,
  floor(extract(epoch from now()))::bigint - 1));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'immediate cancellation ends access now');

-- paused / unpaid → no access
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_B', 'cus_B', '00000000-0000-4000-8000-00000000bbb1', 'paused', extract(epoch from now() + interval '30 days')::bigint, 3000));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'paused subscription gives no access');
select pg_temp.as_service();
select public.billing_apply_subscription(:S, pg_temp.sub('sub_B', 'cus_B', '00000000-0000-4000-8000-00000000bbb1', 'active', extract(epoch from now() + interval '30 days')::bigint, 4000));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'resumed subscription restores access');

-- ── refunds & disputes (user B) ─────────────────────────────────────────────
select pg_temp.as_service();
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_B1', 'customer', 'cus_B', 'subscription', 'sub_B', 'status', 'paid', 'currency', 'cad',
  'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'payment_status', 'succeeded', 'payment_intent', 'pi_B1', 'charge', 'ch_B1',
  'paid_at', extract(epoch from now() - interval '1 hour')::bigint, 'livemode', false));
select public.billing_apply_refund(:S, jsonb_build_object('id', 're_B1', 'charge', 'ch_B1', 'payment_intent', 'pi_B1', 'amount', 1000, 'currency', 'cad', 'status', 'succeeded',
  'charge_amount_refunded', 1000, 'livemode', false));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'partial refund keeps access');
select pg_temp.ok((select status = 'partially_refunded' and amount_refunded = 1000 from public.billing_payments where stripe_invoice_id = 'in_B1'), 'partial refund recorded');
select pg_temp.as_service();
select public.billing_apply_refund(:S, jsonb_build_object('id', 're_B2', 'charge', 'ch_B1', 'payment_intent', 'pi_B1', 'amount', 1900, 'currency', 'cad', 'status', 'succeeded',
  'charge_amount_refunded', 2900, 'livemode', false));
select public.billing_apply_refund(:S, jsonb_build_object('id', 're_B2', 'charge', 'ch_B1', 'payment_intent', 'pi_B1', 'amount', 1900, 'currency', 'cad', 'status', 'succeeded',
  'charge_amount_refunded', 2900, 'livemode', false));
-- a later subscription.updated must not silently re-grant refunded access
select public.billing_apply_subscription(:S, pg_temp.sub('sub_B', 'cus_B', '00000000-0000-4000-8000-00000000bbb1', 'active', extract(epoch from now() + interval '30 days')::bigint, 5000));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'full refund revokes access (and stays revoked)');
select pg_temp.ok((select count(*) = 2 from public.billing_refunds where user_id = '00000000-0000-4000-8000-00000000bbb1'), 'each refund recorded once');
select pg_temp.as_service();
select public.billing_apply_invoice(:S, jsonb_build_object('id', 'in_B2', 'customer', 'cus_B', 'subscription', 'sub_B', 'status', 'paid', 'currency', 'cad',
  'total', 2900, 'amount_due', 2900, 'amount_paid', 2900, 'payment_status', 'succeeded', 'payment_intent', 'pi_B2', 'charge', 'ch_B2',
  'paid_at', extract(epoch from now() + interval '1 second')::bigint, 'livemode', false));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'a newer paid invoice restores access after a refund');
select pg_temp.as_service();
select public.billing_apply_dispute(:S, jsonb_build_object('id', 'dp_B2', 'charge', 'ch_B2', 'payment_intent', 'pi_B2', 'amount', 2900, 'currency', 'cad', 'status', 'needs_response',
  'reason', 'fraudulent', 'livemode', false));
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'open dispute keeps access');
select pg_temp.as_service();
select public.billing_apply_dispute(:S, jsonb_build_object('id', 'dp_B2', 'charge', 'ch_B2', 'payment_intent', 'pi_B2', 'amount', 2900, 'currency', 'cad', 'status', 'lost', 'livemode', false));
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-00000000bbb1'), 'lost dispute revokes access');
select pg_temp.ok((select disputed from public.billing_payments where stripe_charge_id = 'ch_B2'), 'payment flagged as disputed');

-- ── identity safety ─────────────────────────────────────────────────────────
select pg_temp.as_service();
select pg_temp.fails($$select public.billing_apply_subscription('ssssssssssssssssssssssssssssssssssssssssssssssss',
  pg_temp.sub('sub_X', 'cus_A', '00000000-0000-4000-8000-00000000bbb1', 'active', 1900000000, 1))$$, 'metadata user that disagrees with the customer map is refused');
select pg_temp.fails($$select public.billing_apply_subscription('ssssssssssssssssssssssssssssssssssssssssssssssss',
  pg_temp.sub('sub_Y', 'cus_unknown', null, 'active', 1900000000, 1))$$, 'unknown customer without a user is refused (event fails, kept for review)');
reset role;
select pg_temp.ok(not exists (select 1 from public.billing_subscriptions where stripe_subscription_id in ('sub_X', 'sub_Y')), 'refused events wrote nothing');

-- ── one-time purchase (future products) ─────────────────────────────────────
select pg_temp.as_service();
select public.billing_customer_put(:S, '00000000-0000-4000-8000-00000000ccc1', 'cus_C', false);
select public.billing_apply_checkout(:S, jsonb_build_object('id', 'cs_C1', 'mode', 'payment', 'status', 'complete', 'payment_status', 'paid', 'customer', 'cus_C',
  'user_id', '00000000-0000-4000-8000-00000000ccc1', 'payment_intent', 'pi_C1', 'amount_total', 3900, 'currency', 'cad', 'plan_id', 'course_x', 'access_days', null, 'livemode', false));
select public.billing_apply_checkout(:S, jsonb_build_object('id', 'cs_C1', 'mode', 'payment', 'status', 'complete', 'payment_status', 'paid', 'customer', 'cus_C',
  'user_id', '00000000-0000-4000-8000-00000000ccc1', 'payment_intent', 'pi_C1', 'amount_total', 3900, 'currency', 'cad', 'plan_id', 'course_x', 'livemode', false));
reset role;
select pg_temp.ok((select count(*) = 1 from public.billing_entitlements where user_id = '00000000-0000-4000-8000-00000000ccc1' and entitlement_type = 'one_time'), 'one-time purchase: one grant even if delivered twice');
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-00000000ccc1'), 'one-time purchase grants access');

-- ── learner side: RLS, no writes, trials ────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-00000000bbb1');
select pg_temp.ok((select count(*) = 0 from public.billing_payments where user_id <> '00000000-0000-4000-8000-00000000bbb1'), 'B cannot see others'' payments');
select pg_temp.ok((select count(*) = 0 from public.billing_invoices where user_id <> '00000000-0000-4000-8000-00000000bbb1'), 'B cannot see others'' invoices');
select pg_temp.ok((select count(*) = 0 from public.billing_subscriptions where user_id <> '00000000-0000-4000-8000-00000000bbb1'), 'B cannot see others'' subscriptions');
select pg_temp.ok((select count(*) = 0 from public.stripe_events), 'learners cannot read webhook events');
select pg_temp.fails($$insert into public.billing_entitlements (user_id, entitlement_type, status) values ('00000000-0000-4000-8000-00000000bbb1', 'manual', 'active')$$, 'learner cannot grant themselves access');
select pg_temp.fails($$update public.entitlements set tier = 'premium' where user_id = '00000000-0000-4000-8000-00000000bbb1'$$, 'learner cannot edit the summary');
select pg_temp.fails($$select public.billing_apply_subscription('nope', '{}'::jsonb)$$, 'learner cannot call server functions');
select pg_temp.ok((public.billing_me()->>'has_access')::boolean = false, 'billing_me reflects revoked access');
select pg_temp.ok(jsonb_array_length(public.billing_me()->'invoices') = 2, 'billing_me lists own invoices only');
select pg_temp.ok((public.feature_trial_take('writing')->>'allowed')::boolean, 'writing is free');
select pg_temp.ok(public.feature_access('listening'), 'listening is free');
select pg_temp.ok(not public.feature_access('speaking'), 'speaking is closed before the free try');
select pg_temp.ok((public.feature_trial_take('speaking')->>'allowed')::boolean, 'first try of speaking is allowed');
select pg_temp.ok(public.feature_access('speaking'), 'server sees the free try as open');
select pg_temp.fails($$select public.feature_trial_take('not_a_feature')$$, 'unknown feature refused');
reset role;
update public.feature_trials set started_at = now() - interval '2 hours' where user_id = '00000000-0000-4000-8000-00000000bbb1';
select pg_temp.as_user('00000000-0000-4000-8000-00000000bbb1');
select pg_temp.ok(not (public.feature_trial_take('speaking')->>'allowed')::boolean, 'used free try does not reopen');
select pg_temp.ok(not public.feature_access('speaking'), 'server refuses after the free try');
reset role;
select pg_temp.as_user('00000000-0000-4000-8000-00000000ccc1');
select pg_temp.ok(public.feature_access('speaking') and public.feature_access('mock'), 'paying learner opens every feature');
reset role;
select pg_temp.as_anon();
select pg_temp.fails($$select public.billing_me()$$, 'anonymous cannot read billing');
select pg_temp.fails($$select public.feature_trial_take('speaking')$$, 'anonymous cannot take trials');
reset role;

-- ── reconciliation helper ──────────────────────────────────────────────────
select pg_temp.as_service();
select public.billing_event_claim(:S, 'evt_fail', 'invoice.paid', 'in_9', false, null, null);
select public.billing_event_finish(:S, 'evt_fail', 'failed', 'db down');
select pg_temp.ok((select public.billing_reconcile_targets(:S)->'events' ? 'evt_fail'), 'reconcile picks up failed events');
select pg_temp.ok((select public.billing_reconcile_targets(:S)->'subscriptions' ? 'sub_B'), 'reconcile re-checks live subscriptions');
reset role;

select count(*) filter (where ok) || '/' || count(*) || ' billing checks passed' from _results;
rollback;
