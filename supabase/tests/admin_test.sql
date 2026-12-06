-- Parlé 7 · admin control center suite: permissions per role, data isolation, tracking clamps, complimentary Premium,
-- suspension enforcement + auto-expiry, deletion guard, role management, append-only audit, notifications.
-- One transaction, rolled back. Runs through the Supabase SQL editor / MCP (no psql meta-commands).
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
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

-- people: SA super admin, AD admin, SU support, L1/L2 learners
insert into auth.users (id, email, raw_app_meta_data) values
  ('00000000-0000-4000-8000-0000000005a1', 'sa@test.p7', '{"provider":"google"}'),
  ('00000000-0000-4000-8000-0000000005a2', 'ad@test.p7', '{"provider":"email"}'),
  ('00000000-0000-4000-8000-0000000005a3', 'su@test.p7', '{"provider":"email"}'),
  ('00000000-0000-4000-8000-0000000005b1', 'l1@test.p7', '{"provider":"google"}'),
  ('00000000-0000-4000-8000-0000000005b2', 'l2@test.p7', '{"provider":"email"}');
insert into public.profiles (id, display_name) select id, split_part(email, '@', 1) from auth.users where email like '%@test.p7' on conflict (id) do nothing;
update public.profiles set role = 'super_admin' where id = '00000000-0000-4000-8000-0000000005a1';
update public.profiles set role = 'admin' where id = '00000000-0000-4000-8000-0000000005a2';
update public.profiles set role = 'support' where id = '00000000-0000-4000-8000-0000000005a3';

-- ── anonymous callers get nothing ────────────────────────────────────────────────────────────────
select pg_temp.as_anon();
select pg_temp.fails($$select public.admin_me()$$, 'anon cannot call admin_me');
select pg_temp.fails($$select public.admin_users(null, null, null, null, 10, 0)$$, 'anon cannot list users');
select pg_temp.fails($$select public.activity_beat('listening', 15)$$, 'anon cannot send heartbeats');

-- ── learner: tracking works, admin API refused, other learners invisible ────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005b1');
select pg_temp.ok((public.admin_me()->>'role') = 'learner' and jsonb_array_length(public.admin_me()->'perms') = 0, 'learner: admin_me shows no permissions');
select pg_temp.fails($$select public.admin_users(null, null, null, null, 10, 0)$$, 'learner cannot list users');
select pg_temp.fails($$select public.admin_overview(null, null, null)$$, 'learner cannot read analytics');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b1', 30, null, 'self grant')$$, 'learner cannot grant themselves Premium');
select pg_temp.fails($$select public.admin_set_staff_role('00000000-0000-4000-8000-0000000005b1', 'super_admin', 'escalate')$$, 'learner cannot make themselves super admin');
select pg_temp.fails($$update public.profiles set role = 'super_admin' where id = '00000000-0000-4000-8000-0000000005b1'$$, 'learner cannot edit their role column');
select pg_temp.fails($$insert into public.learning_sessions (user_id, module, day, active_seconds) values ('00000000-0000-4000-8000-0000000005b1', 'listening', current_date, 9999)$$, 'learner cannot write sessions directly');
select pg_temp.fails($$insert into public.admin_audit_logs (action) values ('fake.entry')$$, 'learner cannot write the audit log');
select public.activity_beat('listening', 15);
select public.activity_beat('listening', 15);
select pg_temp.ok((select count(*) = 1 and max(active_seconds) = 15 from public.learning_sessions where user_id = '00000000-0000-4000-8000-0000000005b1'), 'heartbeat recorded; a second beat within 8 s is ignored');
select public.activity_beat('listening', 999);
select pg_temp.ok((select max(active_seconds) <= 75 from public.learning_sessions where user_id = '00000000-0000-4000-8000-0000000005b1'), 'heartbeat seconds are clamped');
select public.practice_record('{"kind":"exam","module":"mock","skill":"listening","exam":"TEF_CANADA","score":6.5,"correct":8,"total":12,"duration_s":900,"ref":"t1"}');
select public.practice_record('{"kind":"exam","module":"mock","skill":"listening","exam":"TEF_CANADA","score":6.5,"ref":"t1"}');
select pg_temp.ok((select count(*) = 1 from public.practice_results where user_id = '00000000-0000-4000-8000-0000000005b1'), 'practice result stored once per ref');
select public.practice_record('{"kind":"practice","module":"evil;drop","score":"99"}');
select pg_temp.ok((select module = 'other' and score is null from public.practice_results where user_id = '00000000-0000-4000-8000-0000000005b1' and kind = 'practice'), 'unknown module → other; out-of-range score dropped');
select public.learner_levels_sync('[{"skill":"reading","nclc_mean":5.4,"nclc_sd":0.8,"source":"rolling"}]');
select pg_temp.ok((select nclc_mean = 5.4 from public.level_estimates where user_id = '00000000-0000-4000-8000-0000000005b1' and skill = 'reading'), 'level estimate mirrored');
select public.app_open('sign_in'); select public.app_open('open');
reset role;
select pg_temp.ok((select count(*) = 1 from public.app_opens where user_id = '00000000-0000-4000-8000-0000000005b1'), 'app opens counted at most once per 30 min');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005b2');
select public.activity_beat('writing', 20);
select pg_temp.ok((select count(*) = 0 from public.learning_sessions where user_id = '00000000-0000-4000-8000-0000000005b1'), 'a learner cannot see another learner''s sessions');
select pg_temp.ok((select count(*) = 0 from public.admin_audit_logs), 'a learner sees no audit rows');

-- ── support: view only ──────────────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a3');
select pg_temp.ok((public.admin_users(null, null, null, null, 10, 0)->>'total')::int >= 5, 'support can list users');
select pg_temp.ok((public.admin_users('l1@test', null, null, null, 10, 0)->'rows'->0->>'email') = 'l1@test.p7', 'search by e-mail finds the learner');
select pg_temp.ok((public.admin_user_detail('00000000-0000-4000-8000-0000000005b1')->'payments') = 'null'::jsonb, 'support does not see payment history');
select pg_temp.ok(jsonb_array_length(public.admin_user_activity('00000000-0000-4000-8000-0000000005b1', null, null)->'sessions') = 1, 'support sees learning activity');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b1', 30, null, 'support try')$$, 'support cannot grant Premium');
select pg_temp.fails($$select public.admin_suspend('00000000-0000-4000-8000-0000000005b1', 'suspension', 'support try', null, null, now() + interval '1 day')$$, 'support cannot suspend');
select pg_temp.fails($$select public.admin_overview(null, null, null)$$, 'support has no platform analytics');

-- ── admin: complimentary Premium ────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a2');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b2', 30, null, '')$$, 'a reason is required');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b2', 45, null, 'odd length')$$, 'only listed durations');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b2', null, null, 'lifetime')$$, 'lifetime is super-admin only');
select pg_temp.fails($$select public.admin_grant_premium('00000000-0000-4000-8000-0000000009ff', 30, null, 'nobody')$$, 'unknown user is refused (no account is created)');
select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b2', 30, null, 'Beta tester thank-you');
reset role;
select pg_temp.ok(private.billing_has_access('00000000-0000-4000-8000-0000000005b2') and private.plan_status('00000000-0000-4000-8000-0000000005b2') = 'pro_comp', 'complimentary grant opens everything (Premium + Pro)');
select pg_temp.ok((select source = 'manual' and tier = 'pro' from public.entitlements where user_id = '00000000-0000-4000-8000-0000000005b2'), 'summary row says manual (not stripe)');
select pg_temp.ok((select count(*) = 0 from public.billing_payments where user_id = '00000000-0000-4000-8000-0000000005b2')
               and (select count(*) = 0 from public.billing_invoices where user_id = '00000000-0000-4000-8000-0000000005b2'), 'no payment or invoice is created');
-- a paid (Stripe-type) grant can't be revoked from the admin console
insert into public.billing_subscriptions (id, user_id, stripe_subscription_id, stripe_customer_id, status, currency, livemode, plan_id, synced_at)
values ('00000000-0000-4000-8000-00000000d5b1', '00000000-0000-4000-8000-0000000005b1', 'sub_test_admin', 'cus_test_admin', 'active', 'cad', false, 'premium_monthly', now());
insert into public.billing_entitlements (id, user_id, product_id, entitlement_type, source_subscription_id, status, expires_at)
values ('00000000-0000-4000-8000-00000000e5b1', '00000000-0000-4000-8000-0000000005b1', 'premium_monthly', 'subscription', '00000000-0000-4000-8000-00000000d5b1', 'active', now() + interval '20 days');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a2');
select pg_temp.fails($$select public.admin_revoke_grant('00000000-0000-4000-8000-00000000e5b1', 'should not work')$$, 'revoking a paid Stripe grant is refused');
select public.admin_revoke_grant((select (r->>'id')::uuid from jsonb_array_elements(public.admin_user_detail('00000000-0000-4000-8000-0000000005b2')->'grants') r limit 1), 'Test over');
reset role;
select pg_temp.ok(not private.billing_has_access('00000000-0000-4000-8000-0000000005b2'), 'revoked complimentary grant removes access');
select pg_temp.ok((select tier = 'free' from public.entitlements where user_id = '00000000-0000-4000-8000-0000000005b2'), 'summary row back to free');
select pg_temp.ok((select status = 'active' from public.billing_subscriptions where id = '00000000-0000-4000-8000-00000000d5b1'), 'paid subscription untouched');

-- ── admin: suspension, enforcement, restore, auto-expiry ────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a2');
select pg_temp.fails($$select public.admin_suspend('00000000-0000-4000-8000-0000000005a1', 'suspension', 'try', null, null, now() + interval '1 day')$$, 'admin cannot suspend a super admin');
select pg_temp.fails($$select public.admin_suspend('00000000-0000-4000-8000-0000000005a2', 'suspension', 'self', null, null, now() + interval '1 day')$$, 'admin cannot suspend themselves');
select public.admin_suspend('00000000-0000-4000-8000-0000000005b2', 'suspension', 'Abusive chat', 'internal note', null, now() + interval '7 days');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005b2');
select pg_temp.ok((public.account_state()->>'blocked')::boolean and public.account_state()->>'kind' = 'suspension', 'suspended learner sees the block');
select public.activity_beat('writing', 20);
select pg_temp.ok((select count(*) = 1 from public.learning_sessions where user_id = '00000000-0000-4000-8000-0000000005b2'), 'suspended learner''s heartbeats are ignored');
select pg_temp.ok(not public.ai_quota_take('writing'), 'suspended learner gets no AI quota');
select pg_temp.fails($$select public.translate_take()$$, 'suspended learner cannot translate');
update public.profiles set display_name = 'changed' where id = '00000000-0000-4000-8000-0000000005b2';
select pg_temp.ok((select display_name <> 'changed' from public.profiles where id = '00000000-0000-4000-8000-0000000005b2'), 'suspended learner cannot edit their profile');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a2');
select pg_temp.fails($$select public.admin_lift('00000000-0000-4000-8000-0000000005b2', '')$$, 'restore needs a reason');
select public.admin_lift('00000000-0000-4000-8000-0000000005b2', 'Appeal accepted');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005b2');
select pg_temp.ok(not (public.account_state()->>'blocked')::boolean, 'restored learner is unblocked');
reset role;
insert into public.account_suspensions (user_id, kind, reason, starts_at, ends_at) values ('00000000-0000-4000-8000-0000000005b2', 'suspension', 'old one', now() - interval '3 days', now() - interval '1 hour');
select pg_temp.ok(not private.account_blocked('00000000-0000-4000-8000-0000000005b2'), 'a temporary suspension expires by itself');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a2');
select pg_temp.fails($$select public.admin_delete_prepare('00000000-0000-4000-8000-0000000005b2', 'l2@test.p7', 'admin try')$$, 'admin cannot delete accounts');
select pg_temp.fails($$select public.admin_set_staff_role('00000000-0000-4000-8000-0000000005b1', 'admin', 'promote')$$, 'admin cannot manage roles');
select pg_temp.ok((public.admin_audit_list(null, null, null, null, null, 50, 0)->>'total')::int = (select count(*) from public.admin_audit_logs where admin_id = '00000000-0000-4000-8000-0000000005a2'), 'admin sees only their own audit rows');

-- ── super admin: deletion guard, roles, audit ───────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a1');
select pg_temp.ok((public.admin_overview(null, null, 'America/Toronto')->'users'->>'total')::int >= 5, 'super admin reads the overview');
select pg_temp.fails($$select public.admin_delete_prepare('00000000-0000-4000-8000-0000000005b2', 'wrong@test.p7', 'cleanup')$$, 'deletion needs the exact e-mail');
select pg_temp.fails($$select public.admin_delete_prepare('00000000-0000-4000-8000-0000000005b1', 'l1@test.p7', 'cleanup')$$, 'deletion refused while a paid subscription is live');
select pg_temp.fails($$select public.admin_set_staff_role('00000000-0000-4000-8000-0000000005a1', 'learner', 'self')$$, 'super admin cannot change their own role');
select public.admin_set_staff_role('00000000-0000-4000-8000-0000000005b1', 'support', 'New support teammate');
reset role;
select pg_temp.ok((select role = 'support' from public.profiles where id = '00000000-0000-4000-8000-0000000005b1'), 'role changed');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a1');
select public.admin_grant_premium('00000000-0000-4000-8000-0000000005b2', null, null, 'Lifetime for partner');
select public.admin_delete_prepare('00000000-0000-4000-8000-0000000005b2', 'L2@test.p7', 'User asked to be forgotten');
reset role;
select pg_temp.ok((select count(*) = 1 from public.admin_audit_logs where action = 'account.delete' and target_user_id = '00000000-0000-4000-8000-0000000005b2'), 'deletion is audited');
select pg_temp.ok((select bool_and(target_email = '(deleted account)') from public.admin_audit_logs where target_user_id = '00000000-0000-4000-8000-0000000005b2'), 'earlier audit e-mails are redacted');
select pg_temp.ok((select count(*) >= 6 from public.admin_audit_logs where admin_email in ('ad@test.p7', 'sa@test.p7')), 'every action wrote an audit row');
select pg_temp.fails($$update public.admin_audit_logs set reason = 'edited' where admin_email = 'ad@test.p7'$$, 'audit rows cannot be edited');
select pg_temp.fails($$delete from public.admin_audit_logs where admin_email = 'ad@test.p7'$$, 'audit rows cannot be deleted');

-- ── notifications ───────────────────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000005a1');
select pg_temp.ok((public.admin_notifications_list(50)->>'unread')::int >= 3, 'registrations, grants and suspensions raise admin notifications');
select public.admin_notification_prefs_set(array['suspension']);
select pg_temp.ok((select bool_and(r->>'kind' = 'suspension') from jsonb_array_elements(public.admin_notifications_list(50)->'rows') r), 'preferences filter the feed');
select public.admin_notifications_read(null);
select pg_temp.ok((public.admin_notifications_list(50)->>'unread')::int = 0, 'mark all read');
select pg_temp.as_user('00000000-0000-4000-8000-0000000005b2');
select pg_temp.fails($$select public.admin_notifications_list(50)$$, 'learners cannot read admin notifications');

reset role;
select count(*) filter (where ok) as passed, count(*) as total from _results;
rollback;
