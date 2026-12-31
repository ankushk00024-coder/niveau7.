-- New Year price, $11 reminder, a teacher a day, two free months. PRACTICE DATABASE ONLY (rolls back; "CAMPAIGN TESTS OK" is raised as an exception). Needs one super admin and four free learners (more is fine).
do $$
declare adm uuid; k int; a uuid; b uuid; c uuid; e uuid; r jsonb; n int := 0; ok boolean; z text; d date; t1 uuid; t2 uuid; x timestamptz;
begin
  delete from loyalty_offers; delete from engage_events; delete from notifications; delete from teacher_news; update instructors set status = 'draft'; delete from billing_payments;
  select id into adm from profiles where role = 'super_admin' limit 1;
  select v[1], v[2], v[3], v[4] into a, b, c, e from (select array_agg(id order by created_at, id) v from profiles where role = 'learner' and private.billing_tier(id) = 'free' and not private.account_blocked(id)) q;
  select name into z from (values ('UTC'), ('Asia/Kolkata'), ('America/Toronto'), ('Asia/Tokyo'), ('Pacific/Auckland'), ('Pacific/Honolulu')) t(name) where (now() at time zone name)::time between '10:00' and '19:59' limit 1;
  select count(*) into k from profiles p where role = 'learner' and private.billing_tier(id) = 'free' and not private.account_blocked(id);
  update profiles set timezone = z, created_at = now() - interval '9 days' where role = 'learner'; d := (now() at time zone z)::date;
  update private.loyalty_config set enabled = true, mailing_address = '12 Example Street, Toronto', ny_enabled = false, remind = false, teachers_enabled = false, ny_starts = d, ny_ends = d + 6, teachers_start = (now() at time zone 'America/Toronto')::date;
  insert into loyalty_offers (user_id, price_cents, full_cents, months, score, expires_at, told_at) values (a, 1100, 2900, 3, 70, now() + interval '4 days', now() - interval '2 days'), (b, 1100, 2900, 3, 70, now() - interval '1 day', now() - interval '8 days');
  assert offer_news_claim() = '[]' and teacher_news_claim() is null and loyalty_checkout(c, 'premium_monthly') is null and new_year_public() is null, 'everything is off by default'; n := n + 1;
  assert not has_function_privilege('authenticated', 'public.offer_news_claim(int, boolean)', 'execute') and not has_function_privilege('authenticated', 'public.teacher_news_claim(int, boolean)', 'execute')
    and not has_function_privilege('authenticated', 'public.sorry_finish(uuid, text, timestamptz)', 'execute') and not has_function_privilege('authenticated', 'public.loyalty_paid(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.admin_campaigns_set(boolean, boolean, boolean, int, boolean)', 'execute') and not has_table_privilege('authenticated', 'public.sorry_gifts', 'select') and not has_table_privilege('authenticated', 'public.teacher_news', 'select'), 'server and staff only'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  begin perform admin_campaigns_set(true); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'learners cannot switch it on';
  begin perform admin_sorry_start(c); ok := false; exception when insufficient_privilege then ok := true; end; assert ok, 'nor give free months'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);

  -- the $11 reminder
  perform admin_campaigns_set(p_remind => true); r := offer_news_claim();
  assert jsonb_array_length(r) = 1 and r->0->>'user_id' = a::text and r->0->>'what' = 'thanks_again' and (r->0->>'price')::int = 1100 and r->0->>'email' is not null, 'only an open, unused $11 offer'; n := n + 1;
  assert offer_news_claim() = '[]' and (select expires_at > now() + interval '3 days' from loyalty_offers where user_id = a), 'one reminder, same end date'; n := n + 1;

  -- the New Year price
  perform admin_campaigns_set(p_new_year => true);
  assert (admin_campaigns()->'new_year'->>'waiting')::int = k - 2, 'who would get it'; n := n + 1;
  assert loyalty_checkout(c, 'premium_monthly') = '{"full": 2900, "kind": "new_year", "price": 1500, "months": 3}'::jsonb and loyalty_checkout(c, 'pro_monthly') is null and loyalty_checkout(c, 'premium_12m') is null, '$15, monthly Premium only'; n := n + 1;
  assert (loyalty_checkout(a, 'premium_monthly')->>'price')::int = 1100 and loyalty_checkout(b, 'premium_monthly') is null, 'an $11 offer keeps its own price; an ended one is not replaced by $15'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', c, 'role', 'authenticated')::text, true);
  r := my_loyalty_offer(); assert r->>'kind' = 'new_year' and r->>'state' = 'open' and ((r->>'ends_at')::timestamptz at time zone z)::date = d + 6, 'on screen before any message, to the end of the last day in their time'; n := n + 1;
  perform my_loyalty_offer_seen(); assert (select seen_at is not null and told_at is null from loyalty_offers where user_id = c), 'seen is not told'; n := n + 1;
  r := offer_news_claim(); assert jsonb_array_length(r) = k - 2 and (select bool_and(v->>'what' = 'new_year' and v->>'address' is not null) from jsonb_array_elements(r) v), 'told once, also after seeing it'; n := n + 1;
  assert offer_news_claim() = '[]' and (select count(*) from notifications where user_id = c and href = '/app/plans?from=offer') = 1, 'never twice'; n := n + 1;
  assert loyalty_offers_claim() = '[]' and (private.ny_busy()), 'no new $11 offers that week'; n := n + 1;
  update loyalty_offers set told_at = now() - interval '3 days' where kind = 'new_year'; update private.loyalty_config set ny_ends = d;
  r := offer_news_claim(); assert jsonb_array_length(r) = k - 2 and (select bool_and(v->>'what' = 'new_year_last' and v->>'email' is null) from jsonb_array_elements(r) v) and offer_news_claim() = '[]', 'last day: phone and app only, once'; n := n + 1;
  assert loyalty_paid(c, 'sub_ny') and not loyalty_paid(c, 'sub_ny'), 'recorded once'; n := n + 1;
  insert into billing_payments (user_id, stripe_invoice_id, stripe_subscription_id, amount, currency, status, livemode, plan_id, payment_type) values (c, 'in_ny', 'sub_ny', 1500, 'cad', 'succeeded', true, 'premium_monthly', 'subscription');
  assert loyalty_checkout(c, 'premium_monthly') is null, 'not for someone who has paid'; n := n + 1;
  update private.loyalty_config set ny_starts = d - 7, ny_ends = d - 3; update loyalty_offers set expires_at = now() - interval '1 minute' where user_id = e;
  assert loyalty_checkout(e, 'premium_monthly') is null and new_year_public() is null and offer_news_claim() = '[]', 'over after the week'; n := n + 1;
  assert (select (admin_loyalty()->>'offered')::int from (select set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true)) q) = 2, 'the $11 card counts $11 offers only'; n := n + 1;

  -- a teacher a day
  insert into instructors (slug, name, status, photo_path, published_at, hours, formats) values ('t-one', 'Test One', 'live', 'photos/a.jpg', now() - interval '3 days', '[{"day":1}]', '{One-on-one}') returning id into t1;
  insert into instructors (slug, name, status, photo_path, published_at, formats) values ('t-two', 'Test Two', 'live', 'photos/b.jpg', now() - interval '2 days', '{"Exam advisor"}') returning id into t2;
  insert into instructors (slug, name, status, photo_path) values ('t-draft', 'Test Draft', 'draft', 'photos/c.jpg');
  perform admin_campaigns_set(p_teachers => true, p_teacher_emails => 2);
  r := teacher_news_claim(); assert r->'teacher'->>'slug' = 't-one' and jsonb_array_length(r->'people') = (select count(*) from profiles p where role = 'learner' and not private.account_blocked(id)) and (select count(*) from jsonb_array_elements(r->'people') v where v->>'email' is not null) = 2, 'everyone in the app, e-mail to the number staff chose'; n := n + 1;
  assert r::text not like '%price%', 'never a price'; n := n + 1;
  assert jsonb_array_length(teacher_news_claim()->'people') = 0 and (select count(*) from teacher_news) = 1, 'one teacher a day, once each'; n := n + 1;
  update teacher_news set day = day - 1; r := teacher_news_claim(); assert r->'teacher'->>'slug' = 't-two' and (select title_en from notifications where bucket = 'teacher:' || t2 limit 1) = 'Meet Test, your exam advisor', 'next day, next teacher, advisor wording'; n := n + 1;
  update teacher_news set day = day - 1; assert teacher_news_claim() is null, 'a draft is never announced'; n := n + 1;
  insert into instructors (slug, name, status, photo_path, published_at) values ('t-late', 'Test Late', 'live', 'photos/c.jpg', now()) returning id into t2;
  assert teacher_news_claim() is null and not exists (select 1 from teacher_news where instructor_id = t2), 'live today: announced from tomorrow, with a whole day for every time zone'; n := n + 1;
  update instructors set published_at = date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto' - interval '1 minute' where id = t2;
  assert teacher_news_claim()->'teacher'->>'slug' = 't-late', 'live last night: announced today'; n := n + 1;
  begin perform admin_campaigns_set(p_teacher_emails => 9999); ok := false; exception when others then ok := sqlerrm = 'validation'; end; assert ok, 'sane number'; n := n + 1;

  -- two free months
  insert into app_reviews (user_id, rating, source) values (a, 4, 'home'), (b, 1, 'home'), (e, 2, 'home');
  begin perform admin_sorry_start(a); ok := false; exception when others then ok := sqlerrm = 'not_low_rating'; end; assert ok, '1 or 2 stars only'; n := n + 1;
  r := admin_sorry_start(b); assert r->>'subscription' is null, 'no plan'; r := sorry_finish(b, 'access', null);
  assert private.billing_tier(b) = 'pro' and (r->>'until')::timestamptz between now() + interval '59 days' and now() + interval '61 days', 'everything open for 60 days'; n := n + 1;
  begin perform admin_sorry_start(b); ok := false; exception when others then ok := sqlerrm = 'already_given'; end; assert ok, 'once'; n := n + 1;
  insert into billing_subscriptions (user_id, stripe_subscription_id, stripe_customer_id, status, plan_id, livemode, current_period_end, synced_at) values (e, 'sub_sorry', 'cus_sorry', 'active', 'premium_monthly', true, now() + interval '20 days', now());
  assert admin_sorry_start(e)->>'subscription' = 'sub_sorry', 'a paying learner: Stripe first'; x := now() + interval '80 days';
  r := sorry_finish(e, 'payments', x); assert (r->>'until')::timestamptz = x and not exists (select 1 from billing_entitlements where user_id = e and entitlement_type = 'manual'), 'their plan stays theirs'; n := n + 1;
  assert (select count(*) from jsonb_object_keys(admin_sorry_list())) = 2 and (select count(*) from notifications where href = '/app?review=1') = 2, 'staff see it, learners are asked what went wrong'; n := n + 1;
  raise exception 'CAMPAIGN TESTS OK (% checks)', n;
end $$;
