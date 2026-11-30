-- Parlé 7 · transactional e-mail (Brevo).
-- Payment e-mails are sent from the existing billing_notifications outbox (one row per business event, deduplicated);
-- sign-in alerts get their own small log. Only the server (secret key) claims and completes rows, so each e-mail goes once.

alter table public.billing_notifications
  add column if not exists email_status text check (email_status in ('pending', 'sent', 'skipped', 'failed')),
  add column if not exists email_attempts int not null default 0,
  add column if not exists email_error text,
  add column if not exists email_message_id text,
  add column if not exists claimed_at timestamptz;

-- everything that happened before e-mail existed is history: never send it now
update public.billing_notifications set email_status = 'skipped', delivered_at = coalesce(delivered_at, now()) where email_status is null;

create index if not exists billing_notifications_outbox on public.billing_notifications (created_at) where delivered_at is null;

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('sign_in')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'skipped', 'failed')),
  data jsonb not null default '{}'::jsonb,
  message_id text,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_log_user on public.email_log (user_id, kind, created_at desc);
alter table public.email_log enable row level security;
create policy "email_log: staff read" on public.email_log for select to authenticated using ((select public.is_staff()));
revoke insert, update, delete, truncate on public.email_log from anon, authenticated;

/** Server: claim up to p_limit unsent billing e-mails (with the recipient), at most 5 attempts, newer than 7 days. */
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
           'email', au.email, 'name', p.display_name, 'locale', p.ui_locale, 'timezone', p.timezone,
           'livemode', coalesce(i.livemode, s.livemode),
           'invoice', case when i.id is null then null else jsonb_build_object('number', i.number, 'total', i.total, 'amount_due', i.amount_due,
             'currency', i.currency, 'url', i.hosted_invoice_url, 'pdf', i.invoice_pdf, 'period_end', i.period_end) end,
           'subscription', case when s.id is null then null else jsonb_build_object('status', s.status, 'period_end', s.current_period_end,
             'cancel_at_period_end', s.cancel_at_period_end) end)), '[]'::jsonb)
    into res
    from u left join auth.users au on au.id = u.user_id left join public.profiles p on p.id = u.user_id
      left join public.billing_invoices i on i.stripe_invoice_id = coalesce(u.data->>'invoice', case when u.kind = 'invoice_paid' then u.ref end)
      left join public.billing_subscriptions s on s.stripe_subscription_id = coalesce(u.data->>'subscription', i.stripe_subscription_id);
  return res;
end $$;

create or replace function public.email_outbox_done(p_id uuid, p_status text, p_message_id text, p_error text) returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.billing_notifications set
    email_status = p_status, email_message_id = left(p_message_id, 200), email_error = left(p_error, 500), claimed_at = null,
    delivered_at = case when p_status in ('sent', 'skipped') or email_attempts >= 5 then now() else null end
   where id = p_id
$$;

/** Learner (own JWT): register a sign-in alert. At most one per 10 minutes; blocked accounts get none. */
create or replace function public.email_sign_in_claim(p_meta jsonb) returns jsonb
language plpgsql security definer set search_path = public, private, auth, pg_temp as $$
declare uid uuid := auth.uid(); lid uuid; em text;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return null; end if;
  if exists (select 1 from public.email_log where user_id = uid and kind = 'sign_in' and created_at > now() - interval '10 minutes') then return null; end if;
  select email into em from auth.users where id = uid;
  if em is null then return null; end if;
  insert into public.email_log (user_id, kind, data) values (uid, 'sign_in', coalesce(p_meta, '{}'::jsonb) - 'email') returning id into lid;
  return (select jsonb_build_object('id', lid, 'email', em, 'name', p.display_name, 'locale', p.ui_locale, 'timezone', p.timezone)
            from public.profiles p where p.id = uid);
end $$;

create or replace function public.email_log_done(p_id uuid, p_status text, p_message_id text, p_error text) returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.email_log set status = p_status, message_id = left(p_message_id, 200), error = left(p_error, 500),
    sent_at = case when p_status = 'sent' then now() end where id = p_id
$$;

revoke execute on function public.email_outbox_claim(int), public.email_outbox_done(uuid, text, text, text), public.email_log_done(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.email_outbox_claim(int), public.email_outbox_done(uuid, text, text, text), public.email_log_done(uuid, text, text, text) to service_role;
revoke execute on function public.email_sign_in_claim(jsonb) from public, anon;
grant execute on function public.email_sign_in_claim(jsonb) to authenticated;
