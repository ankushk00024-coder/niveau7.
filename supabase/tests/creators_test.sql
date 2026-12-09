-- Creators (referral links + promo codes): permissions, link clicks, attribution, checkout promo, redemptions, stats, sync.
-- Needs one super admin and one learner; everything is rolled back ("CREATOR TESTS OK" is raised as an exception).
do $$
declare adm uuid; a uuid; cid uuid; cid2 uuid; code jsonb; code2 jsonb; r jsonb; n int := 0; cnt int; ok boolean; t text;
begin
  select id into adm from public.profiles where role = 'super_admin' order by created_at limit 1;
  select id into a from public.profiles where role = 'learner' and not exists (select 1 from public.referral_attributions x where x.user_id = profiles.id)
    and not exists (select 1 from public.billing_payments p where p.user_id = profiles.id) order by created_at limit 1;

  -- learners can't manage creators
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  begin perform public.admin_creator_save('{"name":"X","slug":"xx-test"}'); ok := false; exception when others then ok := true; end;
  assert ok, 'learner cannot create a creator'; n := n + 1;
  begin perform public.admin_creators_list(); ok := false; exception when others then ok := true; end;
  assert ok, 'learner cannot list creators'; n := n + 1;

  -- staff: creator + code
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin perform public.admin_creator_save('{"name":"Bad","slug":"-bad-"}'); ok := false; exception when others then ok := sqlerrm = 'bad_slug'; end;
  assert ok, 'bad link name refused'; n := n + 1;
  cid := public.admin_creator_save('{"name":"Zed Tester","slug":"zz-test-creator","handle":"@zed","bio":"Test"}');
  begin perform public.admin_creator_save('{"name":"Dup","slug":"zz-test-creator"}'); ok := false; exception when others then ok := sqlerrm = 'slug_taken'; end;
  assert ok, 'link names are unique'; n := n + 1;
  begin perform public.admin_referral_code_create(jsonb_build_object('creator_id', cid, 'code', 'ZZTEST', 'discount_type', 'percent', 'percent_off', 0)); ok := false;
  exception when others then ok := sqlerrm = 'bad_discount'; end;
  assert ok, '0% refused'; n := n + 1;
  begin perform public.admin_referral_code_create(jsonb_build_object('creator_id', cid, 'code', 'ZZTEST', 'discount_type', 'percent', 'percent_off', 20, 'duration', 'repeating')); ok := false;
  exception when others then ok := sqlerrm = 'bad_duration'; end;
  assert ok, 'repeating needs months'; n := n + 1;
  code := public.admin_referral_code_create(jsonb_build_object('creator_id', cid, 'code', 'zztest20', 'discount_type', 'percent', 'percent_off', 20, 'applies_to', 'both'));
  assert code->>'status' = 'pending' and code->>'code' = 'ZZTEST20', 'code stored upper-case, pending until Stripe'; n := n + 1;
  begin perform public.admin_referral_code_create(jsonb_build_object('creator_id', cid, 'code', 'ZZTEST20', 'discount_type', 'percent', 'percent_off', 10)); ok := false;
  exception when others then ok := sqlerrm = 'code_taken'; end;
  assert ok, 'live codes are unique'; n := n + 1;
  begin perform public.admin_referral_code_status((code->>'id')::uuid, 'paused'); ok := false; exception when others then ok := sqlerrm = 'locked'; end;
  assert ok, 'a pending code cannot be paused'; n := n + 1;

  -- server (service role) stores the Stripe objects
  perform public.referral_code_stripe_set((code->>'id')::uuid, 'coupon_test', 'promo_test_zz', false, null);
  perform public.referral_code_stripe_active((code->>'id')::uuid, true);
  r := public.referral_info('ZZ-TEST-CREATOR');
  assert r->'offer'->>'code' = 'ZZTEST20' and r->'offer'->>'creator' = 'Zed Tester', 'public offer behind the link'; n := n + 1;
  assert not (r->'offer' ? 'stripe_promotion_code_id'), 'no Stripe ids in the public offer'; n := n + 1;

  -- clicks: one per visitor per day; bad visitor ids aren't counted
  perform public.referral_click('zz-test-creator', 'visitor_aaaaaaaa', 'insta', 'instagram.com');
  perform public.referral_click('zz-test-creator', 'visitor_aaaaaaaa', 'insta', 'instagram.com');
  perform public.referral_click('zz-test-creator', 'visitor_bbbbbbbb', 'y<t>', null);
  perform public.referral_click('zz-test-creator', 'x', null, null);
  select count(*) into cnt from public.referral_clicks where creator_id = cid;
  assert cnt = 2, 'unique visitors per day'; n := n + 1;
  select source into t from public.referral_clicks where creator_id = cid and visitor = 'visitor_bbbbbbbb';
  assert t = 'yt', 'source cleaned'; n := n + 1;

  -- learner arrives through the link
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := public.referral_attach('zz-test-creator', 'insta');
  assert r->'offer'->>'code' = 'ZZTEST20', 'attach returns the offer'; n := n + 1;
  r := public.referral_my_offer();
  assert r->>'code' = 'ZZTEST20', 'learner sees their offer'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  cid2 := public.admin_creator_save('{"name":"Other","slug":"zz-test-other"}');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.referral_attach('zz-test-other', null);
  select creator_id::text into t from public.referral_attributions where user_id = a;
  assert t = cid::text, 'first creator wins'; n := n + 1;

  -- checkout: the code is applied for this learner in the right mode only
  assert public.referral_checkout_promo(a, 'premium_monthly', false) = 'promo_test_zz', 'promo applied at checkout'; n := n + 1;
  assert public.referral_checkout_promo(a, 'premium_monthly', true) is null, 'test-mode code never used in live mode'; n := n + 1;
  assert public.referral_checkout_record(a, 'promo_test_zz', 'cs_test_zz1', 'sub_zz', 'premium_monthly', 2320, 580, 'CAD', false), 'redemption recorded'; n := n + 1;
  perform public.referral_checkout_record(a, 'promo_test_zz', 'cs_test_zz1', 'sub_zz', 'premium_monthly', 2320, 580, 'CAD', false);
  select count(*) into cnt from public.referral_redemptions where code_id = (code->>'id')::uuid;
  assert cnt = 1, 'same checkout recorded once'; n := n + 1;
  assert not public.referral_checkout_record(a, 'promo_not_ours', 'cs_test_zz2', null, null, 0, 0, 'cad', false), 'other promo codes ignored'; n := n + 1;

  -- staff numbers
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  select c into r from jsonb_array_elements(public.admin_creators_list()->'creators') c where c->>'id' = cid::text;
  assert (r->'stats'->>'clicks')::int = 2 and (r->'stats'->>'joined')::int = 1 and (r->'stats'->>'code_uses')::int = 1 and (r->'stats'->>'discount_given')::int = 580, 'leaderboard stats'; n := n + 1;
  assert r->'code'->>'state' = 'active', 'live code shown with its state'; n := n + 1;
  r := public.admin_creator_detail(cid);
  assert jsonb_array_length(r->'learners') = 1 and r->'learners'->0->>'via' = 'link' and r->'learners'->0->>'source' = 'insta', 'joiners list'; n := n + 1;
  assert jsonb_array_length(r->'daily') = 30 and (r->'daily'->-1->>'clicks')::int = 2, '30-day chart'; n := n + 1;
  assert r->'sources'->0->>'source' in ('insta', 'yt'), 'sources breakdown'; n := n + 1;

  -- pause → not applied, and the sync wants it off in Stripe
  r := public.admin_referral_code_status((code->>'id')::uuid, 'paused');
  assert r->>'promotion_code' = 'promo_test_zz' and r->>'previous' = 'active', 'pause returns the Stripe id'; n := n + 1;
  assert public.referral_checkout_promo(a, 'premium_monthly', false) is null, 'paused code not applied'; n := n + 1;
  select count(*) into cnt from public.referral_codes_out_of_sync() s where s.id = (code->>'id')::uuid and not s.want;
  assert cnt = 1, 'sync switches the paused code off'; n := n + 1;
  perform public.admin_referral_code_status((code->>'id')::uuid, 'ended');
  begin perform public.admin_referral_code_status((code->>'id')::uuid, 'active'); ok := false; exception when others then ok := sqlerrm = 'locked'; end;
  assert ok, 'an ended code stays ended'; n := n + 1;
  code2 := public.admin_referral_code_create(jsonb_build_object('creator_id', cid, 'code', 'ZZTEST20', 'discount_type', 'amount', 'amount_off_cents', 1000, 'applies_to', 'pro',
    'starts_at', (now() + interval '3 days')::text));
  assert code2->>'applies_to' = 'pro', 'an ended code''s name can be reused'; n := n + 1;
  perform public.referral_code_stripe_set((code2->>'id')::uuid, 'coupon_test2', 'promo_test_zz2', false, null);
  assert public.referral_checkout_promo(a, 'pro_monthly', false) is null, 'scheduled code not applied before its start'; n := n + 1;
  select count(*) into cnt from public.admin_audit_logs where action like 'creator.%' and created_at > now() - interval '1 minute';
  assert cnt >= 5, 'every change audited'; n := n + 1;

  -- tables are closed to browsers
  execute 'set local role authenticated';
  begin select count(*) into cnt from public.referral_codes; ok := false; exception when others then ok := true; end;
  assert ok, 'learners cannot read codes'; n := n + 1;
  execute 'reset role';
  execute 'set local role anon';
  begin perform public.referral_click('zz-test-creator', 'visitor_cccccccc', null, null); ok := false; exception when others then ok := true; end;
  assert ok, 'clicks only through the server'; n := n + 1;
  r := public.referral_info('zz-test-creator');
  assert r->>'slug' = 'zz-test-creator', 'anyone can read the public offer'; n := n + 1;
  execute 'reset role';
  raise exception 'CREATOR TESTS OK (% checks)', n;
end $$;
