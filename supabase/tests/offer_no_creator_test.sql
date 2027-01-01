-- Our own low prices pay no creator. PRACTICE DATABASE ONLY (rolls back; "OFFER CREATOR TESTS OK" is raised as an exception). Needs one super admin and four free learners.
do $$
declare adm uuid; a uuid; b uuid; d uuid; e uuid; cr uuid; cr2 uuid; code uuid; r jsonb; n int := 0;
begin
  delete from loyalty_offers; delete from billing_payments; delete from referral_redemptions; delete from referral_attributions; delete from referral_attribution_changes;
  select id into adm from profiles where role = 'super_admin' limit 1;
  select v[1], v[2], v[3], v[4] into a, b, d, e from (select array_agg(id order by created_at, id) v from profiles where role = 'learner') q;
  insert into creators (name, slug, commission_type, commission_flat_cents) values ('Flat', 'zz-flat', 'flat', 500) returning id into cr;
  insert into creators (name, slug, commission_type, commission_percent) values ('Percent', 'zz-pct', 'percent', 20) returning id into cr2;
  insert into referral_codes (creator_id, code, discount_type, amount_off_cents, currency, applies_to, duration, status, stripe_promotion_code_id, livemode) values (cr, 'ZZTEST5', 'amount', 500, 'cad', 'both', 'once', 'active', 'promo_zz', true) returning id into code;
  insert into referral_attributions (user_id, creator_id, via, new_account, created_at) values (a, cr, 'link', true, now() - interval '9 days'), (b, cr, 'link', true, now() - interval '9 days'), (d, cr2, 'link', true, now() - interval '9 days');
  insert into loyalty_offers (user_id, kind, price_cents, full_cents, months, score, expires_at) values (a, 'thanks', 1100, 2900, 3, 40, now() + interval '3 days'), (b, 'thanks', 1100, 2900, 3, 40, now() + interval '3 days');
  assert (select count(*) from referral_attributions) = 3, 'an offer nobody has used changes nothing'; n := n + 1;
  insert into billing_payments (user_id, stripe_invoice_id, stripe_subscription_id, amount, currency, status, livemode, plan_id, payment_type, created_at) values
    (a, 'in_a', 'sub_a', 1100, 'cad', 'succeeded', true, 'premium_monthly', 'subscription', now()), (b, 'in_b', 'sub_b', 2900, 'cad', 'succeeded', true, 'premium_monthly', 'subscription', now()),
    (d, 'in_d', 'sub_d', 1500, 'cad', 'succeeded', true, 'premium_monthly', 'subscription', now());
  perform loyalty_paid(a, 'sub_a'); -- $11
  r := private.creator_stats(cr);
  assert (r->>'paid')::int = 1 and (r->>'revenue')::int = 2900 and private.creator_commission((select c from creators c where id = cr), r) = 500, 'no commission for the $11 buyer, still one for the full price: ' || r::text; n := n + 1;
  perform loyalty_paid(d, 'sub_d'); -- New Year price, never had a message
  r := private.creator_stats(cr2); assert (r->>'paid')::int = 0 and private.creator_commission((select c from creators c where id = cr2), r) = 0, 'nor a share of the New Year price'; n := n + 1;
  assert (select count(*) from referral_attribution_changes where via = 'offer' and to_creator is null and was->>'via' = 'link') = 2, 'kept in the log'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  assert not exists (select 1 from jsonb_array_elements(admin_creator_detail(cr)->'learners') x where x->>'user_id' = a::text), 'gone from the creator''s page'; n := n + 1;
  assert (select (x->>'bonus')::int from jsonb_array_elements(admin_net_revenue(null, null, 'UTC')->'creators') x where x->>'id' = cr::text) = 500
     and not exists (select 1 from private.money_auto() m where m.key = 'creator:' || cr2 and m.calc <> 0), 'and from revenue and the Money page'; n := n + 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform referral_attach('zz-flat', 'ig'); assert not exists (select 1 from referral_attributions where user_id = a), 'opening the link again changes nothing'; n := n + 1;
  perform referral_checkout_record(a, 'promo_zz', 'cs_later', 'sub_a2', 'premium_monthly', 2400, 500, 'cad', true); assert not exists (select 1 from referral_attributions where user_id = a), 'nor does a code'; n := n + 1;
  perform loyalty_paid(a, 'sub_a'); perform set_config('request.jwt.claims', jsonb_build_object('sub', e, 'role', 'authenticated')::text, true);
  perform referral_attach('zz-flat', 'ig'); assert (select creator_id from referral_attributions where user_id = e) = cr, 'everyone else still counts'; n := n + 1;
  raise exception 'OFFER CREATOR TESTS OK (% checks)', n;
end $$;
