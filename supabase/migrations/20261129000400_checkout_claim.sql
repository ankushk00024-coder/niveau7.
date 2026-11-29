-- Checkout attempts get a claim: exactly one request creates the Stripe session for a live attempt; concurrent clicks
-- wait for it and reuse its URL. A claim stuck for 30 s (crashed request) can be taken over with a new claim number,
-- which gives the Stripe call a new idempotency key with fixed parameters.
alter table public.billing_checkout_attempts
  add column if not exists claim_no int not null default 1,
  add column if not exists claimed_at timestamptz not null default now();

create or replace function public.billing_checkout_begin(p_secret text, p_user uuid, p_plan text, p_livemode boolean) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a record; claimed boolean := false;
begin
  perform private.billing_auth(p_secret);
  perform pg_advisory_xact_lock(hashtextextended('billing:user:' || p_user::text, 0));
  if private.billing_has_access(p_user) then return jsonb_build_object('already_active', true); end if;
  update public.billing_checkout_attempts set status = 'expired', updated_at = now()
   where user_id = p_user and status in ('creating', 'open')
     and ((status = 'open' and expires_at is not null and expires_at < now() + interval '2 minutes') or (status = 'creating' and created_at < now() - interval '10 minutes'));
  select * into a from public.billing_checkout_attempts where user_id = p_user and plan_id = p_plan and status in ('creating', 'open') for update;
  if not found then
    insert into public.billing_checkout_attempts (user_id, plan_id, livemode) values (p_user, p_plan, p_livemode) returning * into a;
    claimed := true;
  elsif a.status = 'creating' and a.claimed_at < now() - interval '30 seconds' then
    update public.billing_checkout_attempts set claim_no = claim_no + 1, claimed_at = now(), updated_at = now() where id = a.id returning * into a;
    claimed := true;
  end if;
  return jsonb_build_object('already_active', false, 'attempt_id', a.id, 'status', a.status, 'url', a.url, 'session_id', a.stripe_checkout_session_id,
                            'claimed', claimed, 'claim_no', a.claim_no, 'claimed_at', extract(epoch from a.claimed_at)::bigint);
end $$;

/** A session that can't be used (creation failed, or Stripe says it is no longer open) frees the slot for a new attempt. */
create or replace function public.billing_checkout_failed(p_secret text, p_attempt uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.billing_auth(p_secret);
  update public.billing_checkout_attempts set status = case when status = 'creating' then 'failed' else 'expired' end, updated_at = now()
   where id = p_attempt and status in ('creating', 'open');
end $$;

revoke all on function public.billing_checkout_begin(text, uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.billing_checkout_begin(text, uuid, text, boolean) to service_role;
revoke all on function public.billing_checkout_failed(text, uuid) from public, anon, authenticated;
grant execute on function public.billing_checkout_failed(text, uuid) to service_role;
