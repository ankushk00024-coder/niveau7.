-- Unfinished payments: one reminder. PRACTICE DATABASE ONLY (rolls back; "UNFINISHED PAYMENT TESTS OK" is raised as an exception). Needs one super admin and four free learners.
do $$
declare adm uuid; a uuid; b uuid; c uuid; e uuid; r jsonb; n int := 0; ok boolean; z text; d date;
begin
  delete from loyalty_offers; delete from engage_events; delete from notifications; delete from billing_payments; delete from billing_checkout_attempts;
  select id into adm from profiles where role = 'super_admin' limit 1;
  select v[1], v[2], v[3], v[4] into a, b, c, e from (select array_agg(id order by created_at, id) v from profiles where role = 'learner' and private.billing_tier(id) = 'free' and not private.account_blocked(id)) q;
  select name into z from (values ('UTC'), ('Asia/Kolkata'), ('America/Toronto'), ('Asia/Tokyo'), ('Pacific/Auckland'), ('Pacific/Honolulu')) t(name) where (now() at time zone name)::time between '10:00' and '19:59' limit 1;
  update profiles set timezone = z where role = 'learner'; d := (now() at time zone z)::date;
  update private.loyalty_config set mailing_address = '12 Example Street, Toronto', ny_enabled = false, checkout_remind = false;
  insert into billing_checkout_attempts (user_id, plan_id, livemode, status, stripe_checkout_session_id, created_at) values
    (a, 'premium_3m', true, 'expired', 'cs_a', now() - interval '3 days'), (b, 'pro_monthly', true, 'open', 'cs_b', now() - interval '4 hours'),
    (c, 'premium_monthly', true, 'open', 'cs_c', now() - interval '20 minutes'), (e, 'premium_monthly', false, 'expired', 'cs_e', now() - interval '3 days');
  assert checkout_reminders_claim() = '[]', 'off by default'; n := n + 1;
  assert not has_function_privilege('authenticated', 'public.checkout_reminders_claim(int, boolean)', 'execute') and not has_function_privilege('anon', 'public.admin_campaigns_set(boolean, boolean, boolean, int, boolean)', 'execute')
    and has_function_privilege('service_role', 'public.checkout_reminders_claim(int, boolean)', 'execute') and has_function_privilege('authenticated', 'public.admin_campaigns_set(boolean, boolean, boolean, int, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'private.checkout_left()', 'execute'), 'server and staff only'; n := n + 1;
  assert (select count(*) from pg_proc where proname = 'admin_campaigns_set') = 1, 'one version only'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin perform admin_campaigns_set(p_checkout => true); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'learners cannot switch it on'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  perform admin_campaigns_set(p_checkout => true); r := admin_campaigns()->'checkout';
  assert (r->>'on')::boolean and (r->>'waiting')::int = 2 and (r->>'sent')::int = 0, 'two people: not the one still paying, not a test payment'; n := n + 1;
  insert into engage_events (user_id, kind, data) values (a, 'msg_offer', '{}'); 
  r := checkout_reminders_claim(); assert jsonb_array_length(r) = 1 and r->0->>'user_id' = b::text and r->0->>'plan' = 'pro_monthly' and r->0->'offer' = 'null'::jsonb and r->0->>'email' is not null, 'not on top of a price message'; n := n + 1;
  assert (select href = '/app/plans?from=checkout&months=1' and title_en like 'Still want Pro%' from notifications where user_id = b), 'in-app message'; n := n + 1;
  delete from engage_events where user_id = a; r := checkout_reminders_claim(p_mail => false);
  assert jsonb_array_length(r) = 1 and r->0->>'user_id' = a::text and r->0->>'email' is null and (select href from notifications where user_id = a) = '/app/plans?from=checkout&months=3', 'their own plan length; no e-mail when there is no room'; n := n + 1;
  assert checkout_reminders_claim() = '[]', 'never twice'; insert into billing_checkout_attempts (user_id, plan_id, livemode, status, stripe_checkout_session_id, created_at) values (a, 'premium_monthly', true, 'expired', 'cs_a2', now() - interval '5 hours');
  assert checkout_reminders_claim() = '[]', 'not even after another try'; n := n + 1;
  -- New Year price: the message carries it and counts as the New Year message
  update private.loyalty_config set ny_enabled = true, ny_starts = d, ny_ends = d + 6; update billing_checkout_attempts set created_at = now() - interval '3 hours' where user_id = c;
  insert into reminder_prefs (user_id, email, push) values (c, false, true) on conflict (user_id) do update set email = false, push = true;
  r := checkout_reminders_claim(); assert jsonb_array_length(r) = 1 and (r->0->'offer'->>'price')::int = 1500 and r->0->>'email' is null and r->0->>'expires_at' is not null and (select body_en like '%$15 a month%' from notifications where user_id = c), 'their lower price; e-mail choice respected'; n := n + 1;
  assert (select told_at is not null from loyalty_offers where user_id = c), 'no second New Year message'; n := n + 1;
  update billing_checkout_attempts set livemode = true where user_id = e;
  insert into billing_payments (user_id, stripe_invoice_id, stripe_subscription_id, amount, currency, status, livemode, plan_id, payment_type, created_at) values (e, 'in_e', 'sub_e', 2900, 'cad', 'succeeded', true, 'premium_monthly', 'subscription', now()), (b, 'in_b', 'sub_b', 5900, 'cad', 'succeeded', true, 'pro_monthly', 'subscription', now() + interval '1 second');
  assert checkout_reminders_claim() = '[]', 'not for someone who has paid'; n := n + 1;
  r := admin_campaigns()->'checkout'; assert (r->>'sent')::int = 3 and (r->>'paid')::int = 1 and (r->>'waiting')::int = 0, 'staff see sent and bought'; n := n + 1;
  raise exception 'UNFINISHED PAYMENT TESTS OK (% checks)', n;
end $$;
