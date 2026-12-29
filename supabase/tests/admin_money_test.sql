-- Admin → Money. Compares before/after so it also runs on a database with real rows. Rolled back ("ADMIN MONEY TESTS OK" is raised as an
-- exception). Needs one super admin and four learners without a creator or payments.
do $$
declare adm uuid; u uuid[]; pct uuid; b jsonb; r jsonb; n int := 0; ok boolean; m0 date := date_trunc('month', private.money_today())::date; m1 date; e uuid; e2 uuid; k text; t timestamptz;
begin
  m1 := (m0 - interval '1 month')::date; t := (m1 + 10)::timestamp at time zone 'America/Toronto';
  select id into adm from profiles where role = 'super_admin' order by created_at limit 1;
  select array_agg(id) into u from (select id from profiles p where role = 'learner' and not exists (select 1 from referral_attributions a where a.user_id = p.id)
     and not exists (select 1 from billing_payments x where x.user_id = p.id) order by created_at limit 4) x;
  assert array_length(u, 1) = 4, 'four free learners';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u[1], 'role', 'authenticated')::text, true);
  begin perform admin_money(null); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'learners cannot read'; n := n + 1;
  begin perform admin_money_save('{"kind":"out","sector":"Marketing","title":"Ads","cents":100,"starts":"2026-12-01"}'); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'or write'; n := n + 1;
  assert not has_function_privilege('anon', 'public.admin_money(date)', 'execute') and not has_table_privilege('authenticated', 'public.money_entries', 'select')
     and not has_function_privilege('authenticated', 'private.money_auto()', 'execute'), 'closed to everyone else'; n := n + 1;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  b := admin_money(m1);
  pct := admin_creator_save('{"name":"Zz Money","slug":"zz-money","commission_type":"percent","commission_percent":"20"}');
  insert into referral_attributions (user_id, creator_id, via, new_account, created_at) values (u[1], pct, 'link', true, t - interval '20 days');
  insert into billing_payments (user_id, stripe_payment_intent_id, payment_type, plan_id, amount, amount_refunded, currency, status, livemode, created_at, paid_at) values
    (u[1], 'pi_zm_1', 'subscription', 'premium_monthly', 2900, 0, 'cad', 'succeeded', true, t, t),
    (u[2], 'pi_zm_2', 'subscription', 'pro_monthly', 5900, 900, 'cad', 'partially_refunded', true, t, t),
    (u[3], 'pi_zm_3', 'subscription', 'premium_monthly', 2900, 2900, 'cad', 'refunded', true, t, t),
    (u[4], 'pi_zm_4', 'subscription', 'premium_monthly', 9900, 0, 'cad', 'succeeded', false, t, t);
  r := admin_money(m1);
  assert (r->'total'->>'in')::int - (b->'total'->>'in')::int = 7900, 'income after refunds, no test money'; n := n + 1;
  -- bonus 580; fees 134 + 242 + 134 (3.6% + 30¢, also on the refunded one)
  assert (r->'total'->>'out')::int - (b->'total'->>'out')::int = 580 + 510, 'bonus and card fees'; n := n + 1;
  assert (r->'history'->5->>'in')::int - (b->'history'->5->>'in')::int = 7900 and r->'history'->5->>'month' = m1::text, 'in the right month'; n := n + 1;
  k := 'creator:' || pct;
  assert (select (x->>'cents')::int = 580 and x->>'sector' = 'Creators' and x->>'title' = 'Zz Money' from jsonb_array_elements(r->'lines') x where x->>'key' = k), 'creator line'; n := n + 1;
  assert (select sum((x->>'owed')::bigint) from jsonb_array_elements(r->'creators') x) - (admin_net_revenue(null, null, 'America/Toronto')->'all_time'->>'bonus')::bigint between -5 and 5, 'same bonus as the overview'; n := n + 1;

  -- correcting an automatic line keeps later payments
  perform admin_money_fix(m1, k, 1000, 'agreed extra');
  insert into billing_payments (user_id, stripe_payment_intent_id, payment_type, plan_id, amount, amount_refunded, currency, status, livemode, created_at, paid_at) values (u[1], 'pi_zm_5', 'subscription', 'premium_monthly', 2900, 0, 'cad', 'succeeded', true, t + interval '1 hour', t + interval '1 hour');
  assert (select (x->>'cents')::int = 1580 and (x->>'calc')::int = 1160 and (x->>'fixed')::boolean and x->>'note' = 'agreed extra' from jsonb_array_elements(admin_money(m1)->'lines') x where x->>'key' = k), 'correction on top'; n := n + 1;
  perform admin_money_fix(m1, k, null, null);
  assert (select (x->>'cents')::int = 1160 and x->'fixed' is null from jsonb_array_elements(admin_money(m1)->'lines') x where x->>'key' = k), 'back to automatic'; n := n + 1;
  begin perform admin_money_fix(m1, 'nope', 5, null); ok := false; exception when others then ok := sqlerrm = 'not_found'; end; assert ok, 'unknown line'; n := n + 1;

  -- a monthly cost, changed from this month on, then stopped
  b := admin_money(m0);
  e := admin_money_save(jsonb_build_object('kind', 'out', 'sector', 'Zz Tools', 'title', 'Zz Video tool', 'cents', 2000, 'starts', (m0 - interval '3 months')::date + 30, 'repeats', 'monthly', 'currency', 'USD', 'orig_cents', 1450));
  r := admin_money(m0);
  assert (r->'history'->5->>'out')::int - (b->'history'->5->>'out')::int = 2000 and (r->'history'->4->>'out')::int - (b->'history'->4->>'out')::int in (2000, 0, 4000), 'counts this month'; n := n + 1;
  assert (select count(*) from private.money_lines((m0 + interval '4 months' - interval '1 day')::date) x where x.entry = e) = (select count(distinct x.m) from private.money_lines((m0 + interval '4 months' - interval '1 day')::date) x where x.entry = e), 'once a month, also from the 31st'; n := n + 1;
  assert (r->'ahead'->0->>'planned')::int - (b->'ahead'->0->>'planned')::int = 2000, 'planned next month'; n := n + 1;
  e2 := admin_money_save(jsonb_build_object('id', e, 'from', m0, 'sector', 'zz tools', 'title', 'Zz Video tool', 'cents', 3000, 'starts', '2026-01-01', 'repeats', 'monthly'));
  assert e2 <> e, 'a new line'; n := n + 1;
  assert (select array_agg(x.cents order by x.d) from private.money_lines((m0 + interval '1 month' - interval '1 day')::date) x where x.title = 'Zz Video tool')[1:1] = array[2000::bigint]
     and (select sum(x.cents) from private.money_lines((m0 + interval '1 month' - interval '1 day')::date) x where x.title = 'Zz Video tool' and x.m = m0) = 3000, 'earlier months keep the old price'; n := n + 1;
  assert (select count(distinct sector) from money_entries where title = 'Zz Video tool') = 1, 'one spelling per sector'; n := n + 1;
  perform admin_money_delete(e2, (m0 + interval '1 month')::date);
  assert (select count(*) from private.money_lines((m0 + interval '4 months')::date) x where x.entry = e2) = 1, 'stopped from next month'; n := n + 1;
  perform admin_money_delete(e2, null); assert not exists (select 1 from money_entries where id = e2), 'removed'; n := n + 1;
  e := admin_money_save(jsonb_build_object('kind', 'out', 'sector', 'Zz Tools', 'title', 'Zz Domain', 'cents', 2500, 'starts', (m0 - interval '1 year')::date, 'repeats', 'yearly'));
  assert (select count(*) from private.money_lines((m0 + interval '4 months')::date) x where x.entry = e) = 2, 'once a year'; n := n + 1;
  foreach k in array array['{"cents":0}', '{"title":"x"}', '{"starts":"1999-01-01"}', '{"starts":"soon"}', '{"cents":"abc"}', '{"currency":"XXX"}', '{"kind":"both"}', '{"ends":"2026-01-01","repeats":"monthly"}'] loop
    begin perform admin_money_save('{"kind":"out","sector":"Zz Tools","title":"Zz bad","cents":100,"starts":"2026-12-01"}'::jsonb || k::jsonb); ok := false; exception when others then ok := sqlerrm = 'validation'; end;
    assert ok, 'refused ' || k; end loop; n := n + 1;

  -- budgets count from their month on
  perform admin_money_budget(m1, '{"Zz Tools": 5000}'); perform admin_money_budget(m0, '{"Zz Tools": 7000}');
  assert (admin_money(m1)->'budgets'->>'Zz Tools')::int = 5000 and (admin_money((m0 + interval '2 months')::date)->'budgets'->>'Zz Tools')::int = 7000 and admin_money((m1 - interval '1 month')::date)->'budgets'->'Zz Tools' is null, 'budget by month'; n := n + 1;
  perform admin_money_budget(m0, '{"Zz Tools": 0}'); assert admin_money(m0)->'budgets'->'Zz Tools' is null, 'budget removed'; n := n + 1;

  -- paying a creator lowers what is left to pay, not the profit
  b := admin_money(m0); perform admin_money_creator_paid(pct, 500, private.money_today(), 'Interac'); r := admin_money(m0);
  assert (select (x->>'owed')::int = 1160 and (x->>'paid')::int = 500 from jsonb_array_elements(r->'creators') x where x->>'id' = pct::text) and r->'total' = b->'total', 'paid, not counted twice'; n := n + 1;
  perform admin_money_creator_unpaid((select (x->>'id')::uuid from jsonb_array_elements(r->'payouts') x where x->>'name' = 'Zz Money'));
  assert (select (x->>'paid')::int from jsonb_array_elements(admin_money(m0)->'creators') x where x->>'id' = pct::text) = 0, 'taken back'; n := n + 1;
  assert (select count(*) from admin_audit_logs where action like 'money.%' and created_at >= now()) >= 10, 'every change is logged'; n := n + 1;
  raise exception 'ADMIN MONEY TESTS OK (% checks)', n;
end $$;
