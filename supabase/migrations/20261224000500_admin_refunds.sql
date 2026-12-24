-- Refunds from the admin panel (super admins). The database decides what may be refunded and keeps who / how much / why;
-- the server then asks Stripe (idempotency key = the request id) and Stripe's answer is applied by billing_apply_refund,
-- the same step the webhook uses. Also fixes: a partial refund removed the whole payment from revenue, a refund that failed
-- stayed deducted, and a full refund of an OLD payment ended the current paid period.

create table if not exists public.billing_refund_requests (
  id uuid primary key,
  payment_id uuid references public.billing_payments(id) on delete set null,
  user_id uuid references public.profiles(id) on delete set null,
  admin_id uuid,
  admin_email text,
  amount bigint not null check (amount > 0),
  currency text not null,
  reason text not null check (reason in ('requested', 'duplicate', 'technical', 'other')),
  note text,
  stop_autopay boolean not null default false,
  status text not null default 'started' check (status in ('started', 'sent', 'failed')),
  stripe_refund_id text unique,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_refund_requests_payment on public.billing_refund_requests (payment_id);
create index if not exists billing_refund_requests_user on public.billing_refund_requests (user_id);
alter table public.billing_refund_requests enable row level security; -- no policies: only the functions below
revoke all on public.billing_refund_requests from anon, authenticated;

create or replace function private.role_perms(r text) returns text[] language sql immutable set search_path to '' as $$
  select case r
    when 'super_admin' then array['users.view','users.activity','users.manage','users.delete','premium.grant','premium.revoke','subs.view',
                                  'subs.finance','subs.refund','analytics.view','analytics.export','audit.view','admins.manage','settings.manage','notifications.view']
    when 'admin' then array['users.view','users.activity','users.manage','premium.grant','premium.revoke','subs.view','subs.finance',
                            'analytics.view','analytics.export','notifications.view']
    when 'support' then array['users.view','users.activity','subs.view','notifications.view']
    else array[]::text[] end
$$;

/** Cents that can still be refunded: paid − refunded − requests on their way to Stripe right now. */
create or replace function private.refundable(p_payment uuid) returns bigint language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select greatest(0, p.amount - coalesce(p.amount_refunded, 0)
    - coalesce((select sum(q.amount) from public.billing_refund_requests q where q.payment_id = p.id and q.status = 'started' and q.created_at > now() - interval '10 minutes'), 0))::bigint
    from public.billing_payments p where p.id = p_payment and p.status in ('succeeded', 'partially_refunded')
$$;

/** Is this the payment behind the current paid period (nothing newer paid on the same subscription)? */
create or replace function private.payment_is_latest(p_payment uuid) returns boolean language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select not exists (select 1 from public.billing_payments p join public.billing_payments n on n.stripe_subscription_id = p.stripe_subscription_id
                      where p.id = p_payment and n.id <> p.id and n.amount > 0 and n.status in ('succeeded', 'partially_refunded')
                        and coalesce(n.paid_at, n.created_at) > coalesce(p.paid_at, p.created_at))
$$;
revoke all on function private.refundable(uuid), private.payment_is_latest(uuid) from public, anon, authenticated;

create or replace function public.billing_apply_refund(p_secret text, p jsonb) returns jsonb
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare pay record; dead boolean := p->>'status' in ('failed', 'canceled'); was text; known bigint; back bigint; full_refund boolean; ends boolean;
begin
  perform private.billing_auth(p_secret);
  select * into pay from public.billing_payments
   where (p->>'payment_intent' is not null and stripe_payment_intent_id = p->>'payment_intent') or (p->>'charge' is not null and stripe_charge_id = p->>'charge')
   limit 1 for update;
  if not found then raise exception 'billing_payment_not_found'; end if;
  select status into was from public.billing_refunds where stripe_refund_id = p->>'id';
  insert into public.billing_refunds as x (user_id, payment_id, stripe_refund_id, stripe_charge_id, stripe_payment_intent_id, amount, currency, status, reason, livemode)
  values (pay.user_id, pay.id, p->>'id', p->>'charge', p->>'payment_intent', (p->>'amount')::bigint, p->>'currency', p->>'status', p->>'reason', pay.livemode)
  on conflict (stripe_refund_id) do update set status = excluded.status, amount = excluded.amount, updated_at = now();
  select coalesce(sum(amount), 0) into known from public.billing_refunds where payment_id = pay.id and status not in ('failed', 'canceled');
  -- money that came back to us (failed refund) counts as revenue again
  back := case when dead then known else greatest(known, coalesce(pay.amount_refunded, 0), coalesce((p->>'charge_amount_refunded')::bigint, 0)) end;
  full_refund := back >= pay.amount and pay.amount > 0;
  update public.billing_payments set amount_refunded = back, stripe_charge_id = coalesce(stripe_charge_id, p->>'charge'),
    status = case when full_refund then 'refunded' when back > 0 then 'partially_refunded' when status in ('refunded', 'partially_refunded') then 'succeeded' else status end,
    updated_at = now()
   where id = pay.id;
  ends := full_refund and not dead and private.payment_is_latest(pay.id);
  if ends and p->>'status' = 'succeeded' then perform private.billing_revoke_for_payment(pay.id, 'refund'); end if;
  update public.billing_refund_requests set stripe_refund_id = p->>'id', status = case when dead then 'failed' else 'sent' end,
    error = case when dead then coalesce(p->>'failure_reason', 'bank_refused') end, updated_at = now()
   where id::text = p->>'request' and (stripe_refund_id is null or stripe_refund_id = p->>'id');
  if dead then
    if was is distinct from (p->>'status') then
      perform private.admin_notify('payment_failed', pay.user_id, 'Refund failed: the money came back to Stripe', private.user_email(pay.user_id),
        jsonb_build_object('amount', p->>'amount', 'currency', p->>'currency', 'reason', p->>'failure_reason'), 'refundfail:' || (p->>'id'));
    end if;
  elsif pay.user_id is not null then
    perform private.billing_notify(pay.user_id, 'refund', p->>'id', jsonb_build_object('amount', p->>'amount', 'currency', p->>'currency', 'full', ends));
  end if;
  return jsonb_build_object('user_id', pay.user_id, 'full', full_refund, 'has_access', private.billing_has_access(pay.user_id));
end $$;

/** People and their payments: by name, e-mail or id; without a search, whoever paid last. */
create or replace function public.admin_refund_people(p_q text) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private', 'auth', 'pg_temp' as $$
declare q text := nullif(trim(coalesce(p_q, '')), ''); pat text;
begin
  perform private.admin_require('subs.refund');
  pat := '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(to_jsonb(x) - 'ord') from (
    select pr.id, coalesce(nullif(pr.display_name, ''), u.raw_user_meta_data->>'full_name') as name, u.email,
           coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') as avatar, u.created_at as joined, lp.at as ord,
           coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'paid_at', coalesce(p.paid_at, p.created_at), 'amount', p.amount, 'refunded', coalesce(p.amount_refunded, 0),
               'refundable', coalesce(private.refundable(p.id), 0), 'currency', p.currency, 'status', p.status, 'plan', p.plan_id, 'livemode', p.livemode, 'disputed', p.disputed,
               'latest', private.payment_is_latest(p.id),
               'renews', exists (select 1 from billing_subscriptions s where s.stripe_subscription_id = p.stripe_subscription_id and s.status in ('active', 'trialing', 'past_due') and not s.cancel_at_period_end))
               order by coalesce(p.paid_at, p.created_at) desc)
             from billing_payments p where p.user_id = pr.id and p.amount > 0 and p.status in ('succeeded', 'partially_refunded', 'refunded')), '[]'::jsonb) as payments
      from profiles pr join auth.users u on u.id = pr.id
      left join lateral (select max(coalesce(p.paid_at, p.created_at)) as at from billing_payments p where p.user_id = pr.id and p.amount > 0 and p.status in ('succeeded', 'partially_refunded', 'refunded')) lp on true
     where case when q is null then lp.at is not null
                else u.email ilike pat or pr.display_name ilike pat or u.raw_user_meta_data->>'full_name' ilike pat or pr.id::text = q end
     order by lp.at desc nulls last, u.created_at desc limit 20) x), '[]'::jsonb);
end $$;

/** Step 1, as the staff member: check, reserve and record. The same id again returns the same request (a retry never refunds twice). */
create or replace function public.admin_refund_start(p_id uuid, p_payment uuid, p_amount bigint, p_reason text, p_note text, p_stop boolean) returns jsonb
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare pay record; req record; full_now boolean;
begin
  perform private.admin_require('subs.refund');
  select * into pay from billing_payments where id = p_payment for update;
  if not found or p_id is null then raise exception 'payment_not_found'; end if;
  select * into req from billing_refund_requests where id = p_id;
  if found then
    if req.payment_id is distinct from p_payment or req.amount <> p_amount or req.admin_id is distinct from auth.uid() then raise exception 'validation'; end if;
    if req.status = 'failed' then raise exception 'refund_closed'; end if;
  else
    if p_reason is null or p_reason not in ('requested', 'duplicate', 'technical', 'other') then raise exception 'validation'; end if;
    if pay.disputed then raise exception 'payment_disputed'; end if;
    if pay.stripe_payment_intent_id is null and pay.stripe_charge_id is null then raise exception 'payment_not_found'; end if;
    if p_amount is null or p_amount < 1 or p_amount > coalesce(private.refundable(p_payment), 0) then raise exception 'refund_too_much'; end if;
    insert into billing_refund_requests (id, payment_id, user_id, admin_id, admin_email, amount, currency, reason, note, stop_autopay)
    values (p_id, pay.id, pay.user_id, auth.uid(), private.user_email(auth.uid()), p_amount, pay.currency, p_reason, nullif(left(trim(coalesce(p_note, '')), 500), ''), coalesce(p_stop, false))
    returning * into req;
    perform private.audit('refund.create', pay.user_id, jsonb_build_object('paid', pay.amount, 'refunded', pay.amount_refunded),
      jsonb_build_object('amount', p_amount, 'currency', pay.currency, 'stop_autopay', coalesce(p_stop, false)), concat_ws(': ', p_reason, req.note), p_id::text);
  end if;
  full_now := req.amount + coalesce(pay.amount_refunded, 0) >= pay.amount and private.payment_is_latest(pay.id);
  return jsonb_build_object('status', req.status, 'refund', req.stripe_refund_id, 'payment_intent', pay.stripe_payment_intent_id, 'charge', pay.stripe_charge_id,
    'livemode', pay.livemode, 'reason', req.reason, 'amount', req.amount, 'user_id', pay.user_id,
    'subscription', (select s.stripe_subscription_id from billing_subscriptions s where s.stripe_subscription_id = pay.stripe_subscription_id and s.status in ('active', 'trialing', 'past_due', 'unpaid')),
    'ends_plan', full_now, 'stop_autopay', req.stop_autopay);
end $$;

/** Stripe refused it (server only): nothing was sent, the amount can be refunded again. */
create or replace function public.billing_refund_refused(p_id uuid, p_error text) returns void
language sql security definer set search_path to 'public', 'pg_temp' as $$
  update public.billing_refund_requests set status = 'failed', error = left(p_error, 300), updated_at = now() where id = p_id and status = 'started'
$$;

/** Everything refunded, newest first, also refunds made inside Stripe and requests that failed. */
create or replace function public.admin_refunds(p_limit int, p_offset int) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private', 'auth', 'pg_temp' as $$
begin
  perform private.admin_require('subs.refund');
  return jsonb_build_object(
    'stats', (select jsonb_build_object('total', coalesce(sum(r.amount), 0), 'count', count(*), 'people', count(distinct r.user_id),
                'last_30d', coalesce(sum(r.amount) filter (where r.created_at > now() - interval '30 days'), 0)) from billing_refunds r where r.livemode and r.status not in ('failed', 'canceled'))
             || jsonb_build_object('revenue', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from billing_payments where livemode and status in ('succeeded', 'partially_refunded'))),
    'rows', coalesce((select jsonb_agg(x) from (
      select coalesce(q.created_at, r.created_at) as at, coalesce(r.id, q.id) as id, coalesce(r.user_id, q.user_id) as user_id, private.user_email(coalesce(r.user_id, q.user_id)) as email,
             (select nullif(pr.display_name, '') from profiles pr where pr.id = coalesce(r.user_id, q.user_id)) as name,
             coalesce(r.amount, q.amount) as amount, coalesce(r.currency, q.currency) as currency, coalesce(r.status, q.status) as status, q.reason, q.note, q.error,
             q.admin_email as by, p.plan_id as plan, p.amount as paid, coalesce(p.livemode, r.livemode) as livemode, r.stripe_refund_id as ref, p.stripe_payment_intent_id as payment_ref,
             (select coalesce(n.email_status, 'pending') from billing_notifications n where n.kind = 'refund' and n.ref = r.stripe_refund_id) as email_status
        from billing_refunds r full join billing_refund_requests q on q.stripe_refund_id = r.stripe_refund_id
        left join billing_payments p on p.id = coalesce(r.payment_id, q.payment_id)
       order by 1 desc limit least(greatest(coalesce(p_limit, 25), 1), 100) offset greatest(coalesce(p_offset, 0), 0)) x), '[]'::jsonb));
end $$;

revoke all on function public.admin_refund_people(text), public.admin_refunds(int, int), public.admin_refund_start(uuid, uuid, bigint, text, text, boolean), public.billing_refund_refused(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_refund_people(text), public.admin_refunds(int, int), public.admin_refund_start(uuid, uuid, bigint, text, text, boolean) to authenticated;
grant execute on function public.billing_refund_refused(uuid, text) to service_role;

-- revenue everywhere = paid − refunded, also for partly refunded payments (they used to disappear completely)
do $$
declare f record; src text; fixed text;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_overview', 'admin_subscriptions', 'admin_product', 'admin_cancellations', 'billing_me') loop
    src := pg_get_functiondef(f.oid);
    fixed := replace(src, 'status = ''succeeded''', 'status in (''succeeded'', ''partially_refunded'')');
    if fixed <> src then execute fixed;
    elsif src not like '%partially_refunded%' then raise exception 'revenue rule not found in %', f.proname; end if;
  end loop;
end $$;
