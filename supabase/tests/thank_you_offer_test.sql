-- Thank-you price. PRACTICE DATABASE ONLY (empties activity tables, then rolls back; "OFFER TESTS OK" is raised as an exception). Needs one super admin and five learners without payments.
do $$
declare adm uuid; h uuid; w uuid; cold uuid; payer uuid; blk uuid; r jsonb; n int := 0; ok boolean; x uuid; z text;
begin
  delete from loyalty_offers; delete from engage_events; delete from learning_sessions; delete from user_devices;
  select id into adm from profiles where role = 'super_admin' order by created_at limit 1;
  select a[1], a[2], a[3], a[4], a[5] into h, w, cold, payer, blk from (select array_agg(id order by created_at, id) a from profiles p where role = 'learner'
     and private.billing_tier(id) = 'free' and not exists (select 1 from billing_payments b where b.user_id = p.id)) q;
  -- a time zone where it is between 10:00 and 19:59 now
  select name into z from (values ('UTC'), ('Asia/Kolkata'), ('America/Toronto'), ('Asia/Tokyo'), ('Pacific/Auckland'), ('Pacific/Honolulu')) t(name) where (now() at time zone name)::time between '10:00' and '19:59' limit 1;
  update profiles set timezone = z where id in (h, w, cold, payer, blk);
  foreach x in array array[h, w, payer, blk] loop
    insert into learning_sessions (user_id, module, day, active_seconds, started_at, last_beat_at)
      select x, case when x = w then 'writing' else (array['speaking', 'reading', 'mock', 'premium'])[1 + g % 4] end, (now() - make_interval(days => g % 7))::date, 1200, now() - make_interval(days => g % 7, hours => 1), now() - make_interval(days => g % 7) from generate_series(0, 19) g;
  end loop;
  insert into learning_sessions (user_id, module, day, active_seconds, started_at, last_beat_at) values (cold, 'writing', current_date, 300, now() - interval '1 hour', now());
  insert into billing_payments (user_id, stripe_invoice_id, amount, currency, status, livemode, plan_id, payment_type) values (payer, 'in_offer_test', 2900, 'cad', 'refunded', true, 'premium_monthly', 'subscription');
  insert into account_suspensions (user_id, kind, reason, starts_at) values (blk, 'suspension', 'test', now() - interval '1 day');
  assert (select array_agg(user_id order by score desc) from private.loyalty_due()) @> array[h, w] and not exists (select 1 from private.loyalty_due() where user_id in (cold, payer, blk)), 'warm and hot only; never a past payer, a cold or a blocked account'; n := n + 1;
  update private.loyalty_config set enabled = false, mailing_address = null;
  assert loyalty_offers_claim() = '[]'::jsonb and not exists (select 1 from loyalty_offers), 'off = nothing goes out'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', h, 'role', 'authenticated')::text, true);
  begin perform admin_loyalty(); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'learners cannot see the admin page'; n := n + 1;
  begin perform admin_loyalty_set(true, null); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'nor switch it on'; n := n + 1;
  assert not has_function_privilege('authenticated', 'public.loyalty_offers_claim(int, boolean)', 'execute') and not has_function_privilege('authenticated', 'public.loyalty_checkout(uuid, text)', 'execute')
     and not has_function_privilege('authenticated', 'public.loyalty_paid(uuid, text)', 'execute') and not has_function_privilege('anon', 'public.my_loyalty_offer()', 'execute')
     and not has_table_privilege('authenticated', 'public.loyalty_offers', 'select'), 'nobody can give themselves an offer'; n := n + 1;
  assert my_loyalty_offer() is null and loyalty_checkout(h, 'premium_monthly') is null, 'normal price before an offer'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin perform admin_loyalty_set(true, 'hello@parle7.com'); ok := false; exception when others then ok := sqlerrm = 'validation'; end; assert ok, 'an e-mail address is not a postal address'; n := n + 1;
  r := admin_loyalty(); assert (r->>'hot')::int + (r->>'warm')::int = (select count(*) from private.loyalty_due()) and not (r->>'enabled')::boolean, 'count before switching on'; n := n + 1;
  perform admin_loyalty_set(true, null);
  assert exists (select 1 from admin_audit_logs where action = 'loyalty.offer' and admin_id = adm), 'the switch is logged'; n := n + 1;
  -- two messages already today: wait
  insert into engage_events (user_id, kind) values (w, 'msg_daily'), (w, 'msg_install');
  r := loyalty_offers_claim();
  assert exists (select 1 from loyalty_offers where user_id = h) and not exists (select 1 from loyalty_offers where user_id = w), 'at most two messages a day'; n := n + 1;
  assert (select e->>'email' is null and (e->>'push')::boolean from jsonb_array_elements(r) e where e->>'user_id' = h::text), 'no e-mail without a postal address'; n := n + 1;
  assert (select body_en like '%$11 a month for your first 3 months, then $29.%' and body_fr like '%11 $ par mois%' and href = '/app/plans?from=offer' from notifications where user_id = h order by sent_at desc limit 1), 'in-app message'; n := n + 1;
  assert loyalty_offers_claim() = '[]'::jsonb and (select count(*) from loyalty_offers where user_id = h) = 1, 'once per person'; n := n + 1;
  delete from engage_events where user_id = w; perform admin_loyalty_set(true, '12 Example Street, Toronto ON M5V 1A1');
  r := loyalty_offers_claim(); assert (select e->>'email' = (select email from auth.users where id = w) and e->>'address' like '12 Example%' from jsonb_array_elements(r) e where e->>'user_id' = w::text), 'e-mail with the address'; n := n + 1;
  assert (select (expires_at at time zone z)::date = (now() at time zone z)::date + 7 and (expires_at at time zone z)::time > '23:59' from loyalty_offers where user_id = h), 'seven days, to the end of the last day'; n := n + 1;
  assert loyalty_checkout(h, 'premium_monthly') = '{"full": 2900, "kind": "thanks", "price": 1100, "months": 3}'::jsonb and loyalty_checkout(h, 'pro_monthly') is null and loyalty_checkout(h, 'premium_12m') is null and loyalty_checkout(cold, 'premium_monthly') is null, 'monthly Premium only, own account only'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', h, 'role', 'authenticated')::text, true);
  perform my_loyalty_offer_seen(); r := my_loyalty_offer();
  assert r->>'state' = 'open' and (r->>'price')::int = 1100 and (select seen_at is not null from loyalty_offers where user_id = h), 'learner sees the offer'; n := n + 1;
  update private.loyalty_config set enabled = false; assert my_loyalty_offer() is not null, 'switching off keeps promises already made'; n := n + 1;
  update loyalty_offers set expires_at = now() - interval '1 minute' where user_id = h;
  assert my_loyalty_offer() is null and loyalty_checkout(h, 'premium_monthly') is null, 'over after the deadline'; n := n + 1;
  update loyalty_offers set expires_at = now() + interval '1 day' where user_id = h;
  insert into billing_subscriptions (user_id, stripe_subscription_id, stripe_customer_id, status, plan_id, livemode, current_period_end, synced_at) values (h, 'sub_offer_test', 'cus_offer_test', 'active', 'premium_monthly', true, now() + interval '30 days', now());
  insert into billing_payments (user_id, stripe_invoice_id, stripe_subscription_id, amount, currency, status, livemode, plan_id, payment_type) values (h, 'in_offer_test2', 'sub_offer_test', 1100, 'cad', 'succeeded', true, 'premium_monthly', 'subscription');
  assert loyalty_paid(h, 'sub_offer_test') and not loyalty_paid(h, 'sub_other'), 'paid is recorded once'; n := n + 1;
  assert loyalty_checkout(h, 'premium_monthly') is null, 'cannot be used twice'; n := n + 1;
  r := my_loyalty_offer(); assert r->>'state' = 'running' and (r->>'ends_at')::timestamptz > now() + interval '85 days', 'billing knows until when $11 lasts'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  r := admin_loyalty(); assert (r->>'paid')::int = 1 and (r->>'revenue')::int = 1100 and (r->>'seen')::int = 1 and (r->>'offered')::int = (select count(*) from loyalty_offers), 'staff numbers'; n := n + 1;
  raise exception 'OFFER TESTS OK (% checks)', n;
end $$;
