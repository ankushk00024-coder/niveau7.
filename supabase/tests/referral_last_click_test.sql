-- Creator attribution: last link wins until payment; a typed code credits its creator; changes are logged; the right
-- Stripe promotion code is picked per plan. Runs in a transaction and always rolls back (raises at the end with the report).
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  r jsonb; log text[] := '{}'; ok int := 0; bad int := 0;
  p_ank text; p_gar text; p_har text; v text;
  procedure_check text;
begin
  select stripe_promotion_code_id into p_ank from referral_codes where code = 'ANKUSH123' and status = 'active';
  select stripe_promotion_code_id into p_gar from referral_codes where code = 'GARIMA5' and status = 'active';
  select stripe_promotion_code_id into p_har from referral_codes where code = 'HARNAAZ5' and status = 'active';
  insert into auth.users (id, email, aud, role, created_at, updated_at) values
    (a, 'p7-test-a-' || left(a::text, 8) || '@example.invalid', 'authenticated', 'authenticated', now(), now()),
    (b, 'p7-test-b-' || left(b::text, 8) || '@example.invalid', 'authenticated', 'authenticated', now(), now());

  -- learner A clicks Ankush, then Garima (no payment yet) → Garima
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := referral_attach('ankush', 'insta');
  if r->>'slug' = 'ankush' then ok := ok + 1; else bad := bad + 1; log := log || ('1 first link: ' || r::text); end if;
  if (select (referral_my_offer())->>'code') = 'ANKUSH123' then ok := ok + 1; else bad := bad + 1; log := log || '2 my_offer ankush'; end if;
  if referral_checkout_promo(a, 'premium_monthly', true) = p_ank then ok := ok + 1; else bad := bad + 1; log := log || '3 promo premium ankush'; end if;
  if referral_checkout_promo(a, 'pro_monthly', true) is null then ok := ok + 1; else bad := bad + 1; log := log || '4 ankush code is premium-only'; end if;
  r := referral_attach('real-with-garima', 'yt');
  if r->>'slug' = 'real-with-garima' then ok := ok + 1; else bad := bad + 1; log := log || ('5 last link wins: ' || r::text); end if;
  if (select (referral_my_offer())->>'code') = 'GARIMA5' then ok := ok + 1; else bad := bad + 1; log := log || '6 my_offer garima'; end if;
  if referral_checkout_promo(a, 'pro_6m', true) = p_gar and referral_checkout_promo(a, 'premium_monthly', true) = p_gar then ok := ok + 1; else bad := bad + 1; log := log || '7 promo garima both plans'; end if;
  if (select count(*) from referral_attribution_changes where user_id = a and to_creator = (select id from creators where slug='real-with-garima')) = 1 then ok := ok + 1; else bad := bad + 1; log := log || '8 change logged'; end if;
  if (select source from referral_attributions where user_id = a) = 'yt' then ok := ok + 1; else bad := bad + 1; log := log || '9 source follows the last link'; end if;
  -- same link again: nothing changes, no extra log row
  perform referral_attach('real-with-garima', 'yt');
  if (select count(*) from referral_attribution_changes where user_id = a) = 1 then ok := ok + 1; else bad := bad + 1; log := log || '10 no duplicate log'; end if;
  -- A pays → locked: Harnaaz's link no longer moves them
  insert into billing_payments (user_id, amount, currency, status, payment_type, livemode, plan_id) values (a, 2400, 'cad', 'succeeded', 'subscription', true, 'premium_monthly');
  r := referral_attach('harnaaz-lodhi', null);
  if r->>'slug' = 'real-with-garima' and (r->>'switched')::boolean = false then ok := ok + 1; else bad := bad + 1; log := log || ('11 locked after payment: ' || r::text); end if;
  -- first-payment-only: after paying, no automatic code
  if referral_checkout_promo(a, 'premium_monthly', true) is null then ok := ok + 1; else bad := bad + 1; log := log || '12 first payment only'; end if;

  -- learner B: link Ankush, but types HARNAAZ5 at checkout → Harnaaz credited, change logged
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform referral_attach('ankush', null);
  if referral_checkout_record(b, p_har, 'cs_test_' || left(b::text, 8), null, 'pro_monthly', 5400, 500, 'cad', true) then ok := ok + 1; else bad := bad + 1; log := log || '13 record'; end if;
  if (select k.slug from referral_attributions x join creators k on k.id = x.creator_id where x.user_id = b) = 'harnaaz-lodhi' then ok := ok + 1; else bad := bad + 1; log := log || '14 typed code wins'; end if;
  if (select count(*) from referral_redemptions where user_id = b and creator_id = (select id from creators where slug='harnaaz-lodhi') and amount_discount = 500) = 1 then ok := ok + 1; else bad := bad + 1; log := log || '15 redemption stored'; end if;
  if (select via from referral_attribution_changes where user_id = b order by id desc limit 1) = 'code' then ok := ok + 1; else bad := bad + 1; log := log || '16 code change logged'; end if;
  -- B now locked: Garima's link does nothing
  r := referral_attach('real-with-garima', null);
  if r->>'slug' = 'harnaaz-lodhi' then ok := ok + 1; else bad := bad + 1; log := log || '17 locked after code'; end if;
  -- admin numbers follow: Garima has A as a payer, Harnaaz has B's redemption
  if ((private.creator_stats((select id from creators where slug='real-with-garima')))->>'paid')::int >= 1 then ok := ok + 1; else bad := bad + 1; log := log || '18 garima paid count'; end if;
  if ((private.creator_stats((select id from creators where slug='harnaaz-lodhi')))->>'code_uses')::int >= 1 then ok := ok + 1; else bad := bad + 1; log := log || '19 harnaaz code uses'; end if;
  -- anonymous callers cannot attach
  perform set_config('request.jwt.claims', '{}', true);
  begin perform referral_attach('ankush', null); bad := bad + 1; log := log || '20 anon attach allowed';
  exception when others then ok := ok + 1; end;

  raise exception 'REPORT ok=% bad=% %', ok, bad, array_to_string(log, ' | ');
end $$;
