-- Two plans + one free use a day. Runs on any project with one learner; everything is rolled back.
-- Ends with "PLANS TESTS OK" raised as an exception (that is what rolls it back).
do $$
declare u uuid; r jsonb; n int := 0;
begin
  select id into u from public.profiles where role = 'learner' order by created_at limit 1;
  delete from public.feature_trials where user_id = u;
  delete from public.billing_entitlements where user_id = u;
  update public.entitlements set tier = 'free', source = null where user_id = u;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- free learner: writing/vocab always, speaking once a day, mock/pdfs never
  assert public.feature_access('writing') and public.feature_access('vocab'), 'free features open'; n := n + 1;
  assert not public.feature_access('speaking'), 'speaking closed before today''s use'; n := n + 1;
  r := public.feature_trial_take('speaking');
  assert (r->>'allowed')::boolean and not (r->>'paid')::boolean and r ? 'next_at', 'first open of the day starts the free use'; n := n + 1;
  assert public.feature_access('speaking'), 'open during the hour'; n := n + 1;
  update public.feature_trials set started_at = greatest(private.local_day_start(u), now() - interval '61 minutes') where user_id = u and feature = 'speaking';
  if (select started_at from public.feature_trials where user_id = u and feature = 'speaking') <= now() - interval '60 minutes' then
    r := public.feature_trial_take('speaking');
    assert not (r->>'allowed')::boolean, 'after the hour: closed until tomorrow'; n := n + 1;
  end if;
  update public.feature_trials set started_at = private.local_day_start(u) - interval '3 hours' where user_id = u and feature = 'speaking';
  r := public.feature_trial_take('speaking');
  assert (r->>'allowed')::boolean, 'a new day gives a new free use'; n := n + 1;
  r := public.feature_trial_take('mock');
  assert not (r->>'allowed')::boolean and (r->>'pro_only')::boolean, 'mock tests are Pro only'; n := n + 1;
  assert not public.feature_access('pdfs'), 'PDF packs are Pro only'; n := n + 1;

  -- Premium: everything but the Pro features
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at) values (u, 'premium_complimentary', 'manual', 'active', now(), now() + interval '30 days');
  perform private.billing_refresh_summary(u);
  assert private.billing_tier(u) = 'premium' and public.feature_access('story') and not public.feature_access('mock'), 'premium: all but Pro'; n := n + 1;
  assert (public.billing_me()->>'plan') = 'premium', 'billing_me says premium'; n := n + 1;

  -- Pro: everything
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at) values (u, 'pro_complimentary', 'manual', 'active', now(), now() + interval '30 days');
  perform private.billing_refresh_summary(u);
  assert private.billing_tier(u) = 'pro' and public.feature_access('mock') and public.feature_access('pdfs'), 'pro: everything'; n := n + 1;
  assert (select tier::text from public.entitlements where user_id = u) = 'pro', 'summary row says pro'; n := n + 1;

  raise exception 'PLANS TESTS OK (% checks)', n;
end $$;
