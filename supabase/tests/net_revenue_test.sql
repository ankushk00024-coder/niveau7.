-- Revenue after the referral bonus. Compares before/after so it also runs on a database with real rows. Rolled back
-- ("NET REVENUE TESTS OK" is raised as an exception). Needs one super admin and four learners without a creator.
do $$
declare adm uuid; u uuid[]; pct uuid; flat uuid; none uuid; b jsonb; r jsonb; n int := 0; ok boolean; today date := (now() at time zone 'America/Toronto')::date;
begin
  select id into adm from profiles where role = 'super_admin' order by created_at limit 1;
  select array_agg(id) into u from (select id from profiles p where role = 'learner' and not exists (select 1 from referral_attributions a where a.user_id = p.id)
     and not exists (select 1 from billing_payments x where x.user_id = p.id) order by created_at limit 4) x;
  assert array_length(u, 1) = 4, 'four free learners';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u[1], 'role', 'authenticated')::text, true);
  begin perform admin_net_revenue(null, null, null); ok := false; exception when insufficient_privilege then ok := true; end;
  assert ok, 'learners cannot read it'; n := n + 1;
  assert not has_function_privilege('anon', 'public.admin_net_revenue(date, date, text)', 'execute'), 'nor visitors'; n := n + 1;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  b := admin_net_revenue(today - 6, today, 'America/Toronto');
  pct := admin_creator_save('{"name":"Zz Percent","slug":"zz-net-pct","commission_type":"percent","commission_percent":"20"}');
  flat := admin_creator_save('{"name":"Zz Flat","slug":"zz-net-flat","commission_type":"flat","commission_flat_cents":"500"}');
  none := admin_creator_save('{"name":"Zz None","slug":"zz-net-none"}');
  insert into referral_attributions (user_id, creator_id, via, new_account, created_at) values
    (u[1], pct, 'link', true, now() - interval '60 days'), (u[2], flat, 'link', true, now() - interval '60 days'), (u[3], none, 'link', true, now() - interval '60 days');
  insert into billing_payments (user_id, stripe_payment_intent_id, payment_type, amount, amount_refunded, currency, status, livemode, created_at, paid_at) values
    (u[1], 'pi_zz_1', 'subscription', 2900, 0, 'cad', 'succeeded', true, now() - interval '1 day', now() - interval '1 day'),
    (u[1], 'pi_zz_2', 'subscription', 5900, 900, 'cad', 'partially_refunded', true, now() - interval '40 days', now() - interval '40 days'),
    (u[2], 'pi_zz_3', 'subscription', 2400, 0, 'cad', 'succeeded', true, now() - interval '40 days', now() - interval '40 days'),
    (u[2], 'pi_zz_4', 'subscription', 2400, 0, 'cad', 'succeeded', true, now() - interval '1 day', now() - interval '1 day'),
    (u[2], 'pi_zz_5', 'subscription', 9900, 9900, 'cad', 'refunded', true, now() - interval '1 day', now() - interval '1 day'),
    (u[3], 'pi_zz_6', 'subscription', 2900, 0, 'cad', 'succeeded', true, now() - interval '1 day', now() - interval '1 day'),
    (u[4], 'pi_zz_7', 'subscription', 1000, 0, 'cad', 'succeeded', true, now() - interval '1 day', now() - interval '1 day'),
    (u[1], 'pi_zz_8', 'subscription', 7700, 0, 'cad', 'succeeded', false, now() - interval '1 day', now() - interval '1 day');
  r := admin_net_revenue(today - 6, today, 'America/Toronto');
  -- all time: 2900 + 5000 + 2400 + 2400 + 2900 + 1000 = 16600; bonus 20% of 7900 = 1580, plus 500 once
  assert (r->'all_time'->>'revenue')::int - (b->'all_time'->>'revenue')::int = 16600, 'refunds and test money left out'; n := n + 1;
  assert (r->'all_time'->>'bonus')::int - (b->'all_time'->>'bonus')::int = 2080, 'percent of each payment, fixed amount once'; n := n + 1;
  assert (r->'all_time'->>'net')::int = (r->'all_time'->>'revenue')::int - (r->'all_time'->>'bonus')::int, 'net = revenue - bonus'; n := n + 1;
  -- last 7 days: 2900 + 2400 + 2900 + 1000 = 9200; bonus 580 (the fixed one was owed 40 days ago)
  assert (r->'range'->>'revenue')::int - (b->'range'->>'revenue')::int = 9200, 'period revenue'; n := n + 1;
  assert (r->'range'->>'bonus')::int - (b->'range'->>'bonus')::int = 580, 'fixed bonus belongs to the first payment''s day'; n := n + 1;
  assert (select sum((x->>'net')::int) from jsonb_array_elements(r->'series') x) = (r->'range'->>'net')::int, 'chart adds up to the period'; n := n + 1;
  assert (r->>'not_set')::int - (b->>'not_set')::int = 1, 'one creator without a bonus'; n := n + 1;
  assert (r->'range'->>'revenue')::int = (admin_overview(today - 6, today, 'America/Toronto')->'revenue'->>'in_range')::int, 'same revenue as the overview'; n := n + 1;
  assert (select (x->>'bonus')::int from jsonb_array_elements(r->'creators') x where x->>'id' = flat::text) = (admin_creator_detail(flat)->>'commission')::int, 'same bonus as the creator''s page'; n := n + 1;
  raise exception 'NET REVENUE TESTS OK (% checks)', n;
end $$;
