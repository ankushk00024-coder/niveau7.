-- Creator dashboard: who can issue keys, what a key opens, what it never shows, commission maths. Rolled back
-- ("PORTAL TESTS OK" is raised as an exception). Needs one super admin and one learner.
do $$
declare adm uuid; a uuid; cid uuid; cid2 uuid; r jsonb; n int := 0; ok boolean; h1 text := repeat('a', 64); h2 text := repeat('b', 64); txt text;
begin
  select id into adm from public.profiles where role = 'super_admin' order by created_at limit 1;
  select id into a from public.profiles where role = 'learner' and not exists (select 1 from public.referral_attributions x where x.user_id = profiles.id) order by created_at limit 1;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin perform public.admin_creator_save('{"name":"Zed","slug":"zz-portal","email":"not an email"}'); ok := false; exception when others then ok := sqlerrm = 'bad_email'; end;
  assert ok, 'bad e-mail refused'; n := n + 1;
  begin perform public.admin_creator_save('{"name":"Zed","slug":"zz-portal","commission_type":"percent","commission_percent":"150"}'); ok := false; exception when others then ok := sqlerrm = 'bad_commission'; end;
  assert ok, 'commission over 100% refused'; n := n + 1;
  cid := public.admin_creator_save('{"name":"Zed Portal","slug":"zz-portal","email":"Zed@Example.com","commission_type":"percent","commission_percent":"20"}');
  cid2 := public.admin_creator_save('{"name":"Other Creator","slug":"zz-portal-other"}');

  -- learners can't issue or revoke
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  begin perform public.admin_creator_portal_issue(cid, h1, null); ok := false; exception when others then ok := true; end;
  assert ok, 'learner cannot issue a dashboard key'; n := n + 1;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  begin perform public.admin_creator_portal_issue(cid, h1, 'someone@else.com'); ok := false; exception when others then ok := sqlerrm = 'no_email'; end;
  assert ok, 'link only e-mailed to the creator''s own address'; n := n + 1;
  begin perform public.admin_creator_portal_issue(cid2, h2, 'x@y.com'); ok := false; exception when others then ok := sqlerrm = 'no_email'; end;
  assert ok, 'no e-mail on file → cannot send'; n := n + 1;
  r := public.admin_creator_portal_issue(cid, h1, 'zed@example.com');
  assert r->>'email' = 'zed@example.com', 'issued and recorded'; n := n + 1;
  r := public.admin_creator_detail(cid);
  assert not (r->'creator' ? 'portal_token_hash') and (r->'creator'->>'portal_active')::boolean and r->'creator'->>'portal_sent_to' = 'zed@example.com', 'staff never see the key, see status'; n := n + 1;
  assert (r->>'commission')::int = 0, 'commission 20% of nothing = 0'; n := n + 1;

  -- a learner joins through the link, then the creator opens the dashboard
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform public.referral_attach('zz-portal', 'insta');
  r := public.creator_portal(h1);
  assert r->'creator'->>'name' = 'Zed Portal' and (r->'stats'->>'joined')::int = 1, 'key opens this creator''s numbers'; n := n + 1;
  assert (r->'earnings'->>'total_cents')::int = 0, 'nothing earned yet'; n := n + 1;
  insert into public.billing_payments (user_id, stripe_payment_intent_id, payment_type, amount, currency, status, livemode) values (a, 'pi_zz_portal', 'subscription', 13735, 'cad', 'succeeded', true);
  r := public.creator_portal(h1);
  assert (r->'earnings'->>'total_cents')::int = 2747 and (r->'stats'->>'paid')::int = 1, '20% of what the learner paid'; n := n + 1;
  assert jsonb_typeof(r->'earnings'->'each_cents') = 'null' and not (r ? 'commission'), 'a percentage is never sent with the total'; n := n + 1;
  assert r::text not like '%13735%' and r::text !~ 'revenue|amount_paid|discount_given|commission', 'never our revenue'; n := n + 1;
  update public.creators set commission_type = 'flat', commission_percent = null, commission_flat_cents = 1000 where id = cid;
  r := public.creator_portal(h1);
  assert (r->'earnings'->>'total_cents')::int = 1000 and (r->'earnings'->>'each_cents')::int = 1000, '$10 for one paying learner'; n := n + 1;
  update public.billing_payments set status = 'refunded', amount_refunded = 13735 where stripe_payment_intent_id = 'pi_zz_portal';
  assert (public.creator_portal(h1)->'earnings'->>'total_cents')::int = 0, 'a refunded learner no longer counts'; n := n + 1;
  update public.creators set commission_type = null, commission_flat_cents = null where id = cid;
  r := public.creator_portal(h1);
  assert jsonb_typeof(r->'earnings') = 'null', 'no commission set, no earnings shown'; n := n + 1;
  txt := r::text;
  assert (select display_name from public.profiles where id = a) is null or txt not like '%' || (select display_name from public.profiles where id = a) || '%', 'no learner name'; n := n + 1;
  assert txt not like '%' || coalesce(private.user_email(a), '§none§') || '%', 'no learner e-mail'; n := n + 1;
  assert txt not like '%' || a::text || '%', 'no learner id'; n := n + 1;
  assert not (r->'joins'->0 ? 'name') and not (r->'joins'->0 ? 'email') and not (r->'joins'->0 ? 'user_id'), 'joins carry no identity'; n := n + 1;
  assert txt not like '%Other Creator%' and txt not like '%zz-portal-other%', 'no other creator'; n := n + 1;
  assert txt not like '%stripe%' and txt not like '%' || h1 || '%', 'no Stripe ids, no key'; n := n + 1;
  assert (select portal_views from public.creators where id = cid) = 5, 'views counted'; n := n + 1;
  assert public.creator_portal(h2) is null and public.creator_portal('nope') is null, 'unknown key opens nothing'; n := n + 1;

  -- a new link replaces the old one; switching off and archiving close it
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  perform public.admin_creator_portal_issue(cid, h2, null);
  assert public.creator_portal(h1) is null and public.creator_portal(h2) is not null, 'new link replaces the old'; n := n + 1;
  perform public.admin_creator_portal_revoke(cid);
  assert public.creator_portal(h2) is null, 'switch off closes it'; n := n + 1;
  perform public.admin_creator_portal_issue(cid, h1, null);
  perform public.admin_creator_save(jsonb_build_object('id', cid, 'name', 'Zed Portal', 'email', 'zed@example.com', 'status', 'archived'));
  assert public.creator_portal(h1) is null, 'archiving closes it'; n := n + 1;
  perform public.admin_creator_save(jsonb_build_object('id', cid2, 'name', 'Other Creator', 'commission_type', 'flat', 'commission_flat_cents', 1000));
  assert (public.admin_creator_detail(cid2)->>'commission')::int = 0 and (select commission_flat_cents from public.creators where id = cid2) = 1000, 'flat commission stored'; n := n + 1;

  -- browsers can't call the dashboard function directly
  execute 'set local role anon';
  begin perform public.creator_portal(h1); ok := false; exception when others then ok := true; end;
  assert ok, 'anon cannot call creator_portal'; n := n + 1;
  execute 'reset role';
  execute 'set local role authenticated';
  begin perform public.creator_portal(h1); ok := false; exception when others then ok := true; end;
  assert ok, 'signed-in users cannot call creator_portal'; n := n + 1;
  execute 'reset role';
  raise exception 'PORTAL TESTS OK (% checks)', n;
end $$;
