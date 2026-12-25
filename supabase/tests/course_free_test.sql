-- French from zero: 4 free lessons, then a plan. Everything is rolled back; ends with "COURSE TESTS OK" raised as an exception.
do $$
declare u uuid; n int := 0;
begin
  select id into u from public.profiles where role = 'learner' order by created_at limit 1;
  delete from public.practice_results where user_id = u;
  delete from public.billing_entitlements where user_id = u;
  perform private.billing_refresh_summary(u);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);

  perform public.practice_record(jsonb_build_object('kind', 'practice', 'module', 'basics', 'correct', 9, 'total', 10, 'ref', 'basics:' || l || ':t1'))
     from unnest(array['u1l1', 'u1l2', 'u1l3', 'u1l4', 'u2l1', 'final']) l;
  assert (select count(*) from jsonb_object_keys(public.basics_progress())) = 4, 'free: lessons 1-4 only'; n := n + 1;
  assert not public.basics_progress() ? 'u2l1' and not public.basics_progress() ? 'final', 'free: lesson 5 and final test refused'; n := n + 1;
  perform public.practice_record('{"kind":"practice","module":"writing","ref":"w:t1"}');
  assert exists (select 1 from public.practice_results where user_id = u and ref = 'w:t1'), 'other practice still recorded'; n := n + 1;

  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at)
  values (u, 'premium_complimentary', 'manual', 'active', now(), now() + interval '30 days');
  perform public.practice_record('{"kind":"practice","module":"basics","correct":9,"total":10,"ref":"basics:u2l1:t2"}');
  assert public.basics_progress() ? 'u2l1', 'with a plan: lesson 5 counts'; n := n + 1;

  delete from public.billing_entitlements where user_id = u;
  perform public.practice_record('{"kind":"practice","module":"basics","correct":9,"total":10,"ref":"basics:u2l1:t3"}');
  perform public.practice_record('{"kind":"practice","module":"basics","correct":9,"total":10,"ref":"basics:u2l2:t3"}');
  assert (public.basics_progress()->'u2l1'->>'times')::int = 2, 'plan ended: a finished lesson can be repeated'; n := n + 1;
  assert not public.basics_progress() ? 'u2l2', 'plan ended: no new lesson'; n := n + 1;

  insert into public.practice_results (user_id, kind, module, correct, total, completed, ref)
  select u, 'practice', 'basics', 9, 10, true, 'basics:u' || a || 'l' || b || ':t4' from generate_series(1, 7) a, generate_series(1, 4) b;
  perform public.practice_record('{"kind":"practice","module":"basics","correct":18,"total":20,"ref":"basics:final:t5"}');
  assert public.basics_progress() ? 'final', 'all 28 lessons done: the final test is open'; n := n + 1;

  raise exception 'COURSE TESTS OK (% checks)', n;
end $$;
