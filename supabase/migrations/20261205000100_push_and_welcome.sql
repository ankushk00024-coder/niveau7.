-- Push notifications that reach people + plan-aware "payment complete" messages (5 Dec 2026).
-- 1. The e-mail outbox hands the sender the plan (Premium / Pro) and the learner id, so the welcome e-mail names the right plan
--    and the same moment can also send a push notification.
-- 2. push_targets(user): the server (service role only) reads a learner's browsers to push to them.
-- 3. push_test_take(): a signed-in learner may ask for one test notification per minute.
-- 4. billing_notify(...): the server records a plan upgrade (Premium -> Pro happens in place, without a new checkout) in the same
--    deduplicated outbox, so it gets its e-mail + push like a first purchase.

create or replace function public.email_outbox_claim(p_limit int) returns jsonb
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare res jsonb;
begin
  with c as (
    select n.id from public.billing_notifications n
     where n.delivered_at is null and n.email_attempts < 5 and n.created_at > now() - interval '7 days'
       and (n.claimed_at is null or n.claimed_at < now() - interval '5 minutes')
     order by n.created_at limit least(greatest(coalesce(p_limit, 10), 1), 50)
     for update skip locked
  ), u as (
    update public.billing_notifications n set claimed_at = now(), email_attempts = n.email_attempts + 1, email_status = 'pending'
      from c where n.id = c.id returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'kind', u.kind, 'ref', u.ref, 'data', u.data, 'created_at', u.created_at,
           'user_id', u.user_id,
           'email', au.email, 'name', p.display_name, 'locale', p.ui_locale, 'timezone', p.timezone,
           'livemode', coalesce(i.livemode, s.livemode),
           'invoice', case when i.id is null then null else jsonb_build_object('number', i.number, 'total', i.total, 'amount_due', i.amount_due,
             'currency', i.currency, 'url', i.hosted_invoice_url, 'pdf', i.invoice_pdf, 'period_end', i.period_end) end,
           'subscription', case when s.id is null then null else jsonb_build_object('status', s.status, 'period_end', s.current_period_end,
             'cancel_at_period_end', s.cancel_at_period_end, 'plan', s.plan_id) end)), '[]'::jsonb)
    into res
    from u left join auth.users au on au.id = u.user_id left join public.profiles p on p.id = u.user_id
      left join public.billing_invoices i on i.stripe_invoice_id = coalesce(u.data->>'invoice', case when u.kind = 'invoice_paid' then u.ref end)
      left join public.billing_subscriptions s on s.stripe_subscription_id = coalesce(u.data->>'subscription', i.stripe_subscription_id);
  return res;
end $$;

create or replace function public.push_targets(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth) order by s.created_at desc), '[]'::jsonb)
    from (select * from public.push_subscriptions where user_id = p_user order by created_at desc limit 10) s
$$;

create table if not exists public.push_tests (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);
alter table public.push_tests enable row level security;
revoke all on public.push_tests from anon, authenticated;

create or replace function public.push_test_take() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); ok boolean;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.push_tests (user_id, at) values (uid, now())
  on conflict (user_id) do update set at = now() where public.push_tests.at < now() - interval '60 seconds'
  returning true into ok;
  return coalesce(ok, false);
end $$;

create or replace function public.billing_notify(p_user uuid, p_kind text, p_ref text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_kind not in ('plan_upgraded') then raise exception 'unknown kind' using errcode = '22023'; end if;
  insert into public.billing_notifications (user_id, kind, ref, data) values (p_user, p_kind, left(p_ref, 200), coalesce(p_data, '{}'::jsonb))
  on conflict (kind, ref) do nothing;
end $$;

revoke execute on function public.push_targets(uuid), public.billing_notify(uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.push_targets(uuid), public.billing_notify(uuid, text, text, jsonb) to service_role;
revoke execute on function public.push_test_take() from public, anon;
grant execute on function public.push_test_take() to authenticated;
