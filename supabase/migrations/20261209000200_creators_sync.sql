-- Creator codes: keep Stripe's on/off switch in step with the code's timeline.
-- A code with a future start date is created in Stripe switched off; every 15 minutes /api/referral/sync switches on the
-- codes whose start has come (and off any that should no longer work), so a typed code works exactly from its start date.

alter table public.referral_codes add column if not exists stripe_active boolean not null default false;
update public.referral_codes set stripe_active = (status = 'active' and starts_at <= now()) where stripe_promotion_code_id is not null;

/** Codes whose Stripe switch is wrong: should be on (active, started, not expired) but is off, or the reverse. */
create or replace function public.referral_codes_out_of_sync() returns table (id uuid, promotion_code text, want boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id, c.stripe_promotion_code_id, w.want
    from public.referral_codes c
    cross join lateral (select (c.status = 'active' and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now())) as want) w
   where c.stripe_promotion_code_id is not null and c.livemode is not null and c.stripe_active is distinct from w.want
     and (w.want or c.expires_at is null or c.expires_at > now() - interval '2 days' or c.status <> 'active')
   limit 50
$$;

create or replace function public.referral_code_stripe_active(p_id uuid, p_active boolean) returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.referral_codes set stripe_active = p_active, updated_at = now() where id = p_id
$$;

revoke execute on function public.referral_codes_out_of_sync(), public.referral_code_stripe_active(uuid, boolean) from public, anon, authenticated;
grant execute on function public.referral_codes_out_of_sync(), public.referral_code_stripe_active(uuid, boolean) to service_role;

select cron.unschedule('referral-sync') where exists (select 1 from cron.job where jobname = 'referral-sync');
select cron.schedule('referral-sync', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://www.parle7.com/api/referral/sync',
    headers := jsonb_build_object('content-type', 'application/json', 'x-p7-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'p7_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
$job$);

-- learner-only functions: not callable without signing in (Supabase grants anon by default)
revoke execute on function public.referral_attach(text, text), public.referral_my_offer() from anon;
