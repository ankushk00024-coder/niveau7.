-- Creator attribution: the LAST creator link a learner opens wins, until they pay (was: first creator wins forever).
-- Once they have paid while linked to a creator, they stay with that creator. A code typed at checkout always credits the
-- code's creator. Every change is kept in referral_attribution_changes (nothing moves silently).

create table if not exists public.referral_attribution_changes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  from_creator uuid references public.creators (id) on delete set null,
  to_creator uuid references public.creators (id) on delete set null,
  via text not null check (via in ('link', 'code')),
  created_at timestamptz not null default now()
);
create index if not exists referral_attr_changes_user on public.referral_attribution_changes (user_id, created_at desc);
alter table public.referral_attribution_changes enable row level security;
revoke all on public.referral_attribution_changes from anon, authenticated;

/** True when the learner has paid since they were linked to their current creator (then the link no longer moves). */
create or replace function private.referral_locked(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.referral_attributions a
      join public.billing_payments p on p.user_id = a.user_id
     where a.user_id = p_user and p.status in ('succeeded', 'partially_refunded', 'refunded') and p.created_at >= a.created_at - interval '1 hour')
  or exists (select 1 from public.referral_redemptions r where r.user_id = p_user)
$$;
revoke execute on function private.referral_locked(uuid) from public, anon, authenticated;

create or replace function public.referral_attach(p_slug text, p_source text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); cr public.creators; c public.referral_codes; created timestamptz; cur public.referral_attributions;
  src text := nullif(left(regexp_replace(coalesce(p_source, ''), '[^a-zA-Z0-9_-]', '', 'g'), 40), '');
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into cr from creators where slug = lower(btrim(p_slug)) and status in ('active', 'paused');
  if cr.id is null then return null; end if;
  select u.created_at into created from auth.users u where u.id = uid;
  c := private.referral_live_code(cr.id);
  select * into cur from referral_attributions where user_id = uid for update;
  if cur.user_id is null then
    insert into referral_attributions (user_id, creator_id, code_id, via, source, new_account)
    values (uid, cr.id, c.id, 'link', src, coalesce(created > now() - interval '2 days', true))
    on conflict (user_id) do nothing;
  elsif cur.creator_id is distinct from cr.id and not private.referral_locked(uid) then
    update referral_attributions
       set creator_id = cr.id, code_id = c.id, via = 'link', source = src, created_at = now(),
           new_account = coalesce(created > now() - interval '2 days', true)
     where user_id = uid;
    insert into referral_attribution_changes (user_id, from_creator, to_creator, via) values (uid, cur.creator_id, cr.id, 'link');
  end if;
  -- what this learner actually gets now (their creator after this call)
  return (select jsonb_build_object('slug', k.slug, 'offer', private.referral_offer(private.referral_live_code(k.id)), 'switched', k.id = cr.id)
            from referral_attributions a join creators k on k.id = a.creator_id where a.user_id = uid);
end $$;

create or replace function public.referral_checkout_record(p_user uuid, p_promotion_code text, p_session text, p_subscription text, p_plan text,
  p_amount_total bigint, p_amount_discount bigint, p_currency text, p_livemode boolean) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.referral_codes; cur public.referral_attributions; earlier boolean;
begin
  select * into c from referral_codes where stripe_promotion_code_id = p_promotion_code;
  if c.id is null then return false; end if;
  -- a code redeemed before this checkout = already paid through a creator: keep that creator
  earlier := p_user is not null and exists (select 1 from referral_redemptions r where r.user_id = p_user and r.stripe_checkout_session_id <> p_session);
  insert into referral_redemptions (code_id, creator_id, user_id, stripe_checkout_session_id, stripe_subscription_id, plan_id, amount_total, amount_discount, currency, livemode)
  values (c.id, c.creator_id, p_user, p_session, p_subscription, left(p_plan, 40), greatest(coalesce(p_amount_total, 0), 0), greatest(coalesce(p_amount_discount, 0), 0), coalesce(lower(p_currency), 'cad'), p_livemode)
  on conflict (stripe_checkout_session_id) do nothing;
  if p_user is not null then
    select * into cur from referral_attributions where user_id = p_user for update;
    if cur.user_id is null then
      insert into referral_attributions (user_id, creator_id, code_id, via, new_account)
      values (p_user, c.creator_id, c.id, 'code', coalesce((select created_at > now() - interval '2 days' from auth.users where id = p_user), false))
      on conflict (user_id) do nothing;
    elsif cur.creator_id is distinct from c.creator_id and not earlier then
      -- the code used to pay decides who brought this payment
      update referral_attributions set creator_id = c.creator_id, code_id = c.id, via = 'code' where user_id = p_user;
      insert into referral_attribution_changes (user_id, from_creator, to_creator, via) values (p_user, cur.creator_id, c.creator_id, 'code');
    end if;
  end if;
  return true;
end $$;

revoke execute on function public.referral_checkout_record(uuid, text, text, text, text, bigint, bigint, text, boolean) from public, anon, authenticated;
grant execute on function public.referral_checkout_record(uuid, text, text, text, text, bigint, bigint, text, boolean) to service_role;
revoke execute on function public.referral_attach(text, text) from public, anon;
grant execute on function public.referral_attach(text, text) to authenticated;

/** Live check (server, service role): every usable creator code with its Stripe id, for /api/referral/sync {verify:true}. */
create or replace function public.referral_codes_audit() returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'code', c.code, 'creator', k.slug, 'discount_type', c.discount_type, 'percent_off', c.percent_off,
    'amount_off_cents', c.amount_off_cents, 'currency', c.currency, 'applies_to', c.applies_to, 'duration', c.duration,
    'duration_months', c.duration_months, 'livemode', c.livemode, 'promotion_code', c.stripe_promotion_code_id,
    'should_work', c.status = 'active' and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now()))
    order by k.slug), '[]'::jsonb)
    from public.referral_codes c join public.creators k on k.id = c.creator_id
   where c.status in ('active', 'paused') and c.stripe_promotion_code_id is not null
$$;
revoke execute on function public.referral_codes_audit() from public, anon, authenticated;
grant execute on function public.referral_codes_audit() to service_role;
