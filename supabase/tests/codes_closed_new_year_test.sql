-- Creators' codes are closed during the New Year week. PRACTICE DATABASE ONLY (rolls back; "CODES CLOSED TESTS OK" is raised as an exception).
do $$
declare a uuid; cr uuid; today date := (now() at time zone 'America/Toronto')::date; n int := 0;
begin
  delete from billing_payments; delete from referral_redemptions; delete from referral_attributions; delete from loyalty_offers;
  select id into a from profiles where role = 'learner' limit 1;
  insert into creators (name, slug, commission_type, commission_flat_cents) values ('Flat', 'zz-closed', 'flat', 500) returning id into cr;
  insert into referral_codes (creator_id, code, discount_type, amount_off_cents, currency, applies_to, duration, status, stripe_promotion_code_id, livemode) values (cr, 'ZZCLOSED', 'amount', 500, 'cad', 'both', 'once', 'active', 'promo_closed', true);
  update private.loyalty_config set ny_enabled = true, ny_starts = today + 1, ny_ends = today + 7;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  assert referral_info('zz-closed')->'offer'->>'code' = 'ZZCLOSED', 'open before the week'; n := n + 1;
  update private.loyalty_config set ny_starts = today, ny_ends = today;
  assert referral_info('zz-closed')->'offer' = 'null'::jsonb, 'nothing shown on the public pages'; n := n + 1;
  perform referral_attach('zz-closed', 'ig');
  assert (select creator_id from referral_attributions where user_id = a) = cr, 'the link still counts'; n := n + 1;
  assert referral_my_offer() is null and referral_checkout_promo(a, 'premium_monthly', true) is null and referral_checkout_promo(a, 'pro_monthly', true) is null, 'nothing shown or applied in the app'; n := n + 1;
  update private.loyalty_config set ny_starts = today - 7, ny_ends = today - 1;
  assert referral_checkout_promo(a, 'premium_monthly', true) = 'promo_closed' and referral_my_offer()->>'code' = 'ZZCLOSED', 'open again the day after, by itself'; n := n + 1;
  update private.loyalty_config set ny_ends = today, ny_enabled = false;
  assert referral_checkout_promo(a, 'premium_monthly', true) = 'promo_closed', 'and when staff switch the week off'; n := n + 1;
  raise exception 'CODES CLOSED TESTS OK (% checks)', n;
end $$;
