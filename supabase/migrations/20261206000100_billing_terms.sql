-- Plans can now be paid for 1, 3, 6 or 12 months at a time (plan ids premium_monthly / premium_3m / premium_6m / premium_12m,
-- and the same for pro_*). Access already follows the plan-id prefix (private.plan_rank), so only the admin money views change:
-- 1. monthly revenue (MRR) spreads a multi-month payment over its months (a $174 six-month payment counts as $29 a month);
-- 2. the subscriptions list shows how much each subscription has paid so far (finance permission only).

create or replace function private.plan_months(p_plan text) returns int
language sql immutable set search_path = '' as $$
  select case when p_plan like '%\_3m' then 3 when p_plan like '%\_6m' then 6 when p_plan like '%\_12m' then 12 else 1 end
$$;
revoke execute on function private.plan_months(text) from public, anon, authenticated;

do $$
declare
  f text;
  d text;
  n int;
begin
  foreach f in array array['admin_overview', 'admin_product', 'admin_subscriptions'] loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname = 'public' and p.proname = f and p.prokind = 'f';
    if d is null then raise exception 'function % not found', f; end if;
    n := (length(d) - length(replace(d, 'sum(lp.amount)', ''))) / length('sum(lp.amount)');
    if n = 0 and d not like '%private.plan_months(s.plan_id)%' then raise exception 'no MRR sum in %', f; end if;
    d := replace(d, 'sum(lp.amount)', 'sum(lp.amount / private.plan_months(s.plan_id))');
    if f = 'admin_subscriptions' and d not like '%as paid_total%' then
      if d not like '%s.stripe_customer_id as customer, null::text as reason%' or d not like '%e.id::text, null, e.grant_reason%' then
        raise exception 'subscriptions rows changed shape';
      end if;
      d := replace(d, 's.stripe_customer_id as customer, null::text as reason',
        's.stripe_customer_id as customer, null::text as reason, case when fin then (select coalesce(sum(p.amount - coalesce(p.amount_refunded, 0)), 0) from public.billing_payments p where p.stripe_subscription_id = s.stripe_subscription_id and p.status = ''succeeded'') end as paid_total');
      d := replace(d, 'e.id::text, null, e.grant_reason', 'e.id::text, null, e.grant_reason, null::bigint');
    end if;
    execute d;
  end loop;
end $$;
