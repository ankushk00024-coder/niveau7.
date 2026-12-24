-- Pronunciation checks a day by plan. Everything is rolled back: ends with "PRONUNCIATION QUOTA OK" raised as an exception.
do $$
declare u uuid; ok boolean;
begin
  select id into u from public.profiles where role = 'learner' and not private.account_blocked(id) order by created_at limit 1;
  delete from public.billing_entitlements where user_id = u;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);
  insert into public.ai_usage (user_id, day, kind, n) values (u, current_date, 'pronunciation', 39)
  on conflict (user_id, day, kind) do update set n = 39;
  ok := public.ai_quota_take('pronunciation'); assert ok, 'free: the 40th check works';
  ok := public.ai_quota_take('pronunciation'); assert not ok, 'free: the 41st does not';
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at) values (u, 'premium_monthly', 'manual', 'active', now());
  assert private.billing_tier(u) = 'pro', 'now on a plan';
  update public.ai_usage set n = 299 where user_id = u and kind = 'pronunciation' and day = current_date;
  ok := public.ai_quota_take('pronunciation'); assert ok, 'plan: the 300th check works';
  ok := public.ai_quota_take('pronunciation'); assert not ok, 'plan: the 301st does not';
  update public.ai_usage set n = 0 where user_id = u and kind = 'pronunciation' and day = current_date;
  assert not public.ai_quota_take('nonsense'), 'unknown kinds stay closed';
  raise exception 'PRONUNCIATION QUOTA OK';
end $$;
