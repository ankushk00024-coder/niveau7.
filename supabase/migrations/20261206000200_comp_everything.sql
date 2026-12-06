-- Parlé 7 · Complimentary access = everything (team decision 6 Dec).
-- Any active staff grant (billing_entitlements.entitlement_type = 'manual', product premium_complimentary or
-- pro_complimentary) now unlocks every feature of both paid plans: Premium ($29) and Pro ($59: full mock tests,
-- PDF packs). Paying learners are unchanged: their tier still comes from the Stripe price they pay for.

/** The learner's paid tier right now: 'pro', 'premium' or 'free'. A complimentary grant counts as Pro. */
create or replace function private.billing_tier(p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when exists (select 1 from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null
                   and e.starts_at <= now() and (e.expires_at is null or e.expires_at > now())
                   and (private.plan_rank(e.product_id) = 2 or e.entitlement_type = 'manual')) then 'pro'
    when private.billing_has_access(p_user) then 'premium'
    else 'free' end
$$;

-- the summary row (what the app reads) follows the same rule: a complimentary grant shows as Pro
create or replace function private.billing_refresh_summary(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare g record; renew boolean := false; src text; tr public.plan_tier;
begin
  select e.* into g from public.billing_entitlements e
   where e.user_id = p_user and e.status = 'active' and e.revoked_at is null and e.starts_at <= now()
     and (e.expires_at is null or e.expires_at > now())
   order by (case when e.entitlement_type = 'manual' then 2 else private.plan_rank(e.product_id) end) desc,
            (e.entitlement_type <> 'manual') desc, e.expires_at desc nulls first limit 1;
  if found then
    src := case when g.entitlement_type = 'manual' then 'manual' else 'stripe' end;
    tr := case when private.plan_rank(g.product_id) = 2 or g.entitlement_type = 'manual' then 'pro'::public.plan_tier else 'premium'::public.plan_tier end;
    if g.source_subscription_id is not null then
      select s.status in ('active', 'trialing') and not s.cancel_at_period_end and not s.collection_paused into renew
        from public.billing_subscriptions s where s.id = g.source_subscription_id;
    end if;
    insert into public.entitlements as x (user_id, tier, source, product_id, expires_at, will_renew, updated_at)
    values (p_user, tr, src, g.product_id, g.expires_at, coalesce(renew, false), now())
    on conflict (user_id) do update set tier = excluded.tier, source = excluded.source, product_id = excluded.product_id,
      expires_at = excluded.expires_at, will_renew = excluded.will_renew, updated_at = now()
    where x.source is null or x.source in ('stripe', 'manual') or x.tier = 'free'
       or (x.expires_at is not null and x.expires_at < now());
  else
    update public.entitlements set tier = 'free', will_renew = false, updated_at = now()
     where user_id = p_user and source in ('stripe', 'manual') and tier <> 'free';
  end if;
end $$;

revoke execute on function private.billing_tier(uuid), private.billing_refresh_summary(uuid) from public, anon, authenticated;

-- learners who already have a complimentary grant get Pro access now
do $$
declare u uuid;
begin
  for u in select distinct user_id from public.billing_entitlements
            where entitlement_type = 'manual' and status = 'active' and revoked_at is null and user_id is not null
  loop
    perform private.billing_refresh_summary(u);
  end loop;
end $$;
