-- PDF packs (Pro) + mock-test AI quota. Runs on any project with one learner; everything is rolled back.
-- Ends with "PDF PACKS TESTS OK" raised as an exception (that is what rolls it back).
do $$
declare u uuid; pid uuid; draft uuid; n int := 0; ok boolean; cnt int;
begin
  select id into u from public.profiles where role = 'learner' order by created_at limit 1;
  delete from public.billing_entitlements where user_id = u;
  perform private.billing_refresh_summary(u);
  insert into public.pdf_packs (title_en, title_fr, file_path, published) values ('Test pack', 'Pack test', 'packs/test-pack.pdf', true) returning id into pid;
  insert into public.pdf_packs (title_en, title_fr, file_path, published) values ('Draft pack', 'Pack brouillon', 'packs/draft-pack.pdf', false) returning id into draft;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated')::text, true);

  -- free learner: no access, no file path, no mock generation, no admin writes
  assert not public.pdf_access(), 'free: no PDF access'; n := n + 1;
  begin perform public.pdf_pack_open(pid); ok := false; exception when others then ok := sqlerrm = 'pro_required'; end;
  assert ok, 'free: open refused'; n := n + 1;
  assert not public.ai_quota_take('mock'), 'free: no mock generation'; n := n + 1;
  begin perform public.admin_pdf_pack_save('{"title_en":"Hack","title_fr":"Hack","file_path":"packs/x.pdf"}'); ok := false; exception when others then ok := sqlerrm = 'forbidden'; end;
  assert ok, 'learner cannot create packs'; n := n + 1;
  begin perform public.admin_pdf_pack_delete(pid); ok := false; exception when others then ok := sqlerrm = 'forbidden'; end;
  assert ok, 'learner cannot delete packs'; n := n + 1;

  -- RLS: learners see published packs only and cannot write
  execute 'set local role authenticated';
  select count(*) into cnt from public.pdf_packs where id in (pid, draft);
  assert cnt = 1, 'learner sees published packs only'; n := n + 1;
  begin update public.pdf_packs set downloads = 999 where id = pid; get diagnostics cnt = row_count; ok := cnt = 0; exception when others then ok := true; end;
  assert ok, 'learner cannot update packs'; n := n + 1;
  execute 'reset role';

  -- Premium: still no PDFs (Pro only)
  -- a paying Premium subscriber (a complimentary grant would open Pro too)
  insert into public.billing_subscriptions (id, user_id, stripe_subscription_id, stripe_customer_id, status, currency, livemode, plan_id, synced_at)
  values (gen_random_uuid(), u, 'sub_test_' || replace(u::text, '-', ''), 'cus_test_' || replace(u::text, '-', ''), 'active', 'cad', false, 'premium_monthly', now());
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, source_subscription_id, status, starts_at, expires_at)
  values (u, 'premium_monthly', 'subscription', (select id from public.billing_subscriptions where user_id = u order by created_at desc limit 1), 'active', now(), now() + interval '30 days');
  perform private.billing_refresh_summary(u);
  assert not public.pdf_access(), 'premium: no PDF access'; n := n + 1;

  -- Pro: open counts the download and returns the path; drafts stay hidden; mock generation allowed
  insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at) values (u, 'pro_complimentary', 'manual', 'active', now(), now() + interval '30 days');
  perform private.billing_refresh_summary(u);
  assert public.pdf_access(), 'pro: PDF access'; n := n + 1;
  assert public.pdf_pack_open(pid) = 'packs/test-pack.pdf', 'pro: open returns the path'; n := n + 1;
  assert (select downloads from public.pdf_packs where id = pid) = 1, 'download counted'; n := n + 1;
  begin perform public.pdf_pack_open(draft); ok := false; exception when others then ok := sqlerrm = 'not found'; end;
  assert ok, 'pro: drafts are not downloadable'; n := n + 1;
  delete from public.ai_usage where user_id = u and kind = 'mock' and day = current_date;
  assert public.ai_quota_take('mock'), 'pro: mock generation allowed'; n := n + 1;

  raise exception 'PDF PACKS TESTS OK (% checks)', n;
end $$;
