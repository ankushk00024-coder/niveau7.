#!/bin/bash
# Parlé 7 · billing concurrency suite. Runs many real Postgres sessions at the same time against a scratch database that
# already has every migration applied (local only — never point this at production).
#   usage: billing_concurrency.sh <psql connection args...>     e.g. billing_concurrency.sh -d n7test
set -u
PSQL=(psql -q -At -v ON_ERROR_STOP=1 "$@")
# every session acts as the server (Supabase service role)
export PGOPTIONS='-c request.jwt.claims={"role":"service_role"}'
S="'$(printf 's%.0s' $(seq 1 48))'"
pass=0; fail=0
check() { if [ "$1" = "$2" ]; then echo "ok   $3"; pass=$((pass+1)); else echo "FAIL $3 (got '$1', want '$2')"; fail=$((fail+1)); fi; }
q() { "${PSQL[@]}" -c "$1"; }

q "insert into private.billing_config (secret_hash) values ('\\x00') on conflict (id) do nothing;" >/dev/null
q "delete from auth.users where email like 'conc%@test.n7';" >/dev/null
for i in $(seq -w 1 12); do q "insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000c00$i', 'conc$i@test.n7');" >/dev/null; done
for i in $(seq -w 1 12); do q "select public.billing_customer_put($S, '00000000-0000-4000-8000-0000000c00$i', 'cus_c$i', false);" >/dev/null; done

# 1 ── 12 different learners pay at the same moment (two plans) ────────────────────────────────────────
for i in $(seq -w 1 12); do
  plan=$([ $((10#$i % 2)) -eq 0 ] && echo plan_a || echo plan_b)
  ( q "set role service_role; select public.billing_apply_subscription($S, jsonb_build_object('id','sub_c$i','customer','cus_c$i','user_id','00000000-0000-4000-8000-0000000c00$i',
       'status','active','price_id','price_$plan','plan_id','$plan','currency','cad','interval','month','current_period_end', extract(epoch from now()+interval '30 days')::bigint,
       'livemode',false,'synced_at', (extract(epoch from clock_timestamp())*1000)::bigint));" >/dev/null
    q "set role service_role; select public.billing_apply_invoice($S, jsonb_build_object('id','in_c$i','customer','cus_c$i','subscription','sub_c$i','status','paid','currency','cad',
       'total',2900,'amount_due',2900,'amount_paid',2900,'payment_status','succeeded','payment_intent','pi_c$i','plan_id','$plan','livemode',false));" >/dev/null ) &
done
wait
check "$(q "select count(*) from public.billing_subscriptions where stripe_subscription_id like 'sub_c%'")" 12 "12 simultaneous purchases → 12 subscriptions"
check "$(q "select count(*) from public.billing_payments where stripe_invoice_id like 'in_c%' and status='succeeded'")" 12 "12 simultaneous purchases → 12 payments"
check "$(q "select count(*) from public.billing_subscriptions s join auth.users u on u.id=s.user_id where s.stripe_subscription_id = 'sub_c' || substr(u.email,5,2)")" 12 "every subscription belongs to the learner who paid"
check "$(q "select count(*) from public.billing_payments p join auth.users u on u.id=p.user_id where p.stripe_invoice_id = 'in_c' || substr(u.email,5,2)")" 12 "every payment belongs to the learner who paid"
check "$(q "select count(*) from public.billing_entitlements e join public.billing_subscriptions s on s.id=e.source_subscription_id where e.product_id = s.plan_id and e.user_id = s.user_id and e.status='active'")" \
      "$(q "select count(*) from public.billing_subscriptions")" "each learner got the plan they bought"
check "$(q "select count(*) from public.billing_entitlements where user_id::text like '00000000-0000-4000-8000-0000000c00%' group by user_id having count(*)>1" | wc -l | tr -d ' ')" 0 "no duplicate grants"

# 2 ── the same learner clicks Pay 15 times at once ───────────────────────────────────────────────────
q "delete from public.billing_entitlements where user_id='00000000-0000-4000-8000-0000000c0012'; select private.billing_refresh_summary('00000000-0000-4000-8000-0000000c0012');" >/dev/null
q "delete from public.billing_subscriptions where user_id='00000000-0000-4000-8000-0000000c0012';" >/dev/null
for k in $(seq 1 15); do q "set role service_role; select public.billing_checkout_begin($S,'00000000-0000-4000-8000-0000000c0012','premium_monthly',false)->>'attempt_id';" > /tmp/n7conc_$k & done
wait
check "$(cat /tmp/n7conc_* | sort -u | wc -l | tr -d ' ')" 1 "15 concurrent Pay clicks share one checkout attempt"
check "$(q "select count(*) from public.billing_checkout_attempts where user_id='00000000-0000-4000-8000-0000000c0012' and status in ('creating','open')")" 1 "one live checkout row"
rm -f /tmp/n7conc_*

# 3 ── Stripe delivers the same event to 10 workers at once ──────────────────────────────────────────
for k in $(seq 1 10); do q "set role service_role; select public.billing_event_claim($S,'evt_conc','invoice.paid','in_c01',false,null,null);" > /tmp/n7ev_$k & done
wait
check "$(cat /tmp/n7ev_* | grep -c claimed)" 1 "same event delivered 10× concurrently → claimed exactly once"
rm -f /tmp/n7ev_*

# 4 ── the same paid invoice applied 10× at once (duplicate + related events) ─────────────────────────
for k in $(seq 1 10); do
  q "set role service_role; select public.billing_apply_invoice($S, jsonb_build_object('id','in_dup','customer','cus_c03','subscription','sub_c03','status','paid','currency','cad',
     'total',2900,'amount_due',2900,'amount_paid',2900,'payment_status','succeeded','payment_intent','pi_dup','livemode',false));" >/dev/null &
done
wait
check "$(q "select count(*) from public.billing_payments where stripe_invoice_id='in_dup'")" 1 "invoice applied 10× concurrently → one payment"
check "$(q "select count(*) from public.billing_entitlements where user_id='00000000-0000-4000-8000-0000000c0003'")" 1 "…and one grant"
check "$(q "select count(*) from public.billing_notifications where kind='invoice_paid' and ref='in_dup'")" 1 "…and one queued notification"

# 5 ── renewal and cancellation for the same learner race ─────────────────────────────────────────────
T1=$(q "select (extract(epoch from clock_timestamp())*1000)::bigint")
T2=$((T1 + 5))
( q "set role service_role; select public.billing_apply_invoice($S, jsonb_build_object('id','in_c05_r','customer','cus_c05','subscription','sub_c05','status','paid','currency','cad',
     'total',2900,'amount_due',2900,'amount_paid',2900,'payment_status','succeeded','livemode',false));" >/dev/null ) &
( q "set role service_role; select public.billing_apply_subscription($S, jsonb_build_object('id','sub_c05','customer','cus_c05','user_id','00000000-0000-4000-8000-0000000c0005',
     'status','active','plan_id','plan_b','currency','cad','current_period_end', extract(epoch from now()+interval '60 days')::bigint,'cancel_at_period_end',true,
     'livemode',false,'synced_at',$T2));" >/dev/null ) &
( q "set role service_role; select public.billing_apply_subscription($S, jsonb_build_object('id','sub_c05','customer','cus_c05','user_id','00000000-0000-4000-8000-0000000c0005',
     'status','active','plan_id','plan_b','currency','cad','current_period_end', extract(epoch from now()+interval '60 days')::bigint,'cancel_at_period_end',false,
     'livemode',false,'synced_at',$T1));" >/dev/null ) &
wait
check "$(q "select cancel_at_period_end from public.billing_subscriptions where stripe_subscription_id='sub_c05'")" t "renewal vs cancellation race: newest snapshot (cancelled at period end) wins"
check "$(q "select private.billing_has_access('00000000-0000-4000-8000-0000000c0005')")" t "…and paid access stays until period end"
check "$(q "select will_renew from public.entitlements where user_id='00000000-0000-4000-8000-0000000c0005'")" f "…and the summary says it won't renew"

# 6 ── two different payment events for one learner at once ──────────────────────────────────────────
( q "set role service_role; select public.billing_apply_invoice($S, jsonb_build_object('id','in_c07_x','customer','cus_c07','subscription','sub_c07','status','paid','currency','cad',
     'total',2900,'amount_due',2900,'amount_paid',2900,'payment_status','succeeded','payment_intent','pi_c07_x','livemode',false));" >/dev/null ) &
( q "set role service_role; select public.billing_apply_invoice($S, jsonb_build_object('id','in_c07_y','customer','cus_c07','subscription','sub_c07','status','open','currency','cad',
     'total',2900,'amount_due',2900,'payment_status','failed','failure_code','card_declined','payment_intent','pi_c07_y','livemode',false));" >/dev/null ) &
wait
check "$(q "select string_agg(status, ',' order by stripe_invoice_id) from public.billing_payments where stripe_invoice_id in ('in_c07_x','in_c07_y')")" "succeeded,failed" "two payment events for one learner at once stay separate"

echo "── $pass passed, $fail failed"
q "delete from auth.users where email like 'conc%@test.n7'; delete from public.stripe_events where stripe_event_id='evt_conc';" >/dev/null
[ $fail -eq 0 ]
