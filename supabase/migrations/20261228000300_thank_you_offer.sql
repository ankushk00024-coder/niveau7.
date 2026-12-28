-- "Thank-you" price: free learners whose Growth score is warm or hot get Premium for $11 a month for their first 3 months (then the normal
-- price), once per person, open for 7 days. Tied to the account: there is no code to type or share. Off until staff switch it on.
create table if not exists private.loyalty_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  price_cents int not null default 1100 check (price_cents between 100 and 2899),
  full_cents int not null default 2900,
  months int not null default 3 check (months between 1 and 12),
  days int not null default 7 check (days between 1 and 60),
  min_score int not null default 35 check (min_score between 1 and 100),
  -- the business's street or PO box address, required at the bottom of a promotional e-mail (Canada's anti-spam law). Empty = no e-mail.
  mailing_address text
);
insert into private.loyalty_config (id) values (true) on conflict do nothing;

create table if not exists public.loyalty_offers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  price_cents int not null, full_cents int not null, months int not null,
  score int not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  seen_at timestamptz,
  paid_at timestamptz,
  stripe_subscription_id text
);
alter table public.loyalty_offers enable row level security;
revoke all on public.loyalty_offers from anon, authenticated;

alter table public.engage_events drop constraint if exists engage_events_kind_check;
alter table public.engage_events add constraint engage_events_kind_check check (kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss', 'cap',
  'msg_install', 'msg_upgrade', 'msg_winback', 'msg_daily', 'msg_cancel', 'msg_push', 'msg_offer', 'cancel_ask'));

-- Who should get the offer: warm or hot, on the free plan, active in the last 14 days, never paid, never offered.
create or replace function private.loyalty_due() returns table (user_id uuid, score int)
language sql stable security definer set search_path = '' as $$
  select x.id, (x.p->>'score')::int
    from (select pr.id, private.engage_profile(pr.id) as p from public.profiles pr
           where pr.role::text = 'learner' and not private.account_blocked(pr.id)
             and exists (select 1 from public.learning_sessions l where l.user_id = pr.id and l.last_beat_at > now() - interval '14 days')
             and not exists (select 1 from public.loyalty_offers o where o.user_id = pr.id)
             and not exists (select 1 from public.billing_payments b where b.user_id = pr.id and b.livemode and b.status in ('succeeded', 'partially_refunded', 'refunded'))
           offset 0) x
   where x.p->>'tier' = 'free' and (x.p->>'score')::int >= (select c.min_score from private.loyalty_config c)
$$;
revoke all on function private.loyalty_due() from public, anon, authenticated;

-- Server job: gives the next people their offer (in-app message at once) and returns whom to notify. Daytime only, in their own time zone.
create or replace function public.loyalty_offers_claim(p_limit int default 40, p_mail boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c private.loyalty_config; u record; o public.loyalty_offers; res jsonb := '[]'::jsonb; n int := 0; tz text; f text; ev bigint; mail boolean; en text; fr text;
        day_en text; day_fr text; mon text[] := array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
begin
  select * into c from private.loyalty_config;
  if not c.enabled then return res; end if;
  for u in select d.user_id, d.score, pr.display_name, pr.ui_locale, au.email, coalesce(rp.email, true) as pe, coalesce(rp.push, true) as pp
             from private.loyalty_due() d join public.profiles pr on pr.id = d.user_id join auth.users au on au.id = d.user_id
             left join public.reminder_prefs rp on rp.user_id = d.user_id order by d.score desc, d.user_id
  loop
    exit when n >= greatest(1, least(coalesce(p_limit, 40), 200));
    tz := private.tz_of(u.user_id);
    continue when (now() at time zone tz)::time not between '10:00' and '19:59';
    -- the usual limit of two messages a day also holds here: tomorrow is fine
    continue when (select count(*) from public.engage_events e where e.user_id = u.user_id and e.kind like 'msg_%' and e.created_at >= private.local_day_start(u.user_id))
                  >= coalesce((private.engage_cfg()->>'engage_max_per_day')::int, 2);
    insert into public.loyalty_offers (user_id, price_cents, full_cents, months, score, expires_at)
    -- the whole last day counts, in the learner's time zone
    values (u.user_id, c.price_cents, c.full_cents, c.months, u.score, (((now() at time zone tz)::date + c.days + 1)::timestamp at time zone tz) - interval '1 second')
    on conflict do nothing returning * into o;
    continue when not found;
    f := nullif(split_part(btrim(coalesce(u.display_name, '')), ' ', 1), '');
    if f ~ '@|[0-9]{3,}' then f := null; end if;
    day_en := to_char(o.expires_at at time zone tz, 'FMMonth FMDD');
    day_fr := to_char(o.expires_at at time zone tz, 'FMDD') || ' ' || mon[extract(month from o.expires_at at time zone tz)::int];
    en := format('You practise so regularly that we saved you a personal price: Premium for $%s a month for your first %s months, then $%s. Open until %s.', c.price_cents / 100, c.months, c.full_cents / 100, day_en);
    fr := format('Vous pratiquez si régulièrement que nous vous offrons un prix personnel : Premium à %s $ par mois pendant vos %s premiers mois, puis %s $. Jusqu’au %s.', c.price_cents / 100, c.months, c.full_cents / 100, day_fr);
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href)
    values (u.user_id, 'reminder', 'A thank-you price for you' || coalesce(', ' || f, ''), 'Un prix merci pour vous' || coalesce(', ' || f, ''), en, fr, '/app/plans?from=offer');
    mail := p_mail and u.pe and u.email is not null and c.mailing_address is not null;
    insert into public.engage_events (user_id, kind, data) values (u.user_id, 'msg_offer', jsonb_build_object('email', mail, 'push', u.pp, 'score', u.score)) returning id into ev;
    res := res || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.user_id, 'email', case when mail then u.email end, 'push', u.pp, 'name', u.display_name,
             'locale', u.ui_locale, 'timezone', tz, 'price', o.price_cents, 'full', o.full_cents, 'months', o.months, 'expires_at', o.expires_at, 'address', c.mailing_address));
    n := n + 1;
  end loop;
  return res;
end $$;

-- Checkout: the learner's own price for the monthly Premium plan, or null (no offer, over, already used, already paid once).
create or replace function public.loyalty_checkout(p_user uuid, p_plan text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('price', o.price_cents, 'full', o.full_cents, 'months', o.months) from public.loyalty_offers o
   where o.user_id = p_user and p_plan = 'premium_monthly' and o.paid_at is null and o.expires_at > now()
     and not exists (select 1 from public.billing_payments b where b.user_id = p_user and b.livemode and b.status in ('succeeded', 'partially_refunded', 'refunded'))
$$;
create or replace function public.loyalty_paid(p_user uuid, p_subscription text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.loyalty_offers set paid_at = now(), stripe_subscription_id = p_subscription where user_id = p_user and paid_at is null;
  return found;
end $$;
revoke all on function public.loyalty_offers_claim(int, boolean), public.loyalty_checkout(uuid, text), public.loyalty_paid(uuid, text) from public, anon, authenticated;
grant execute on function public.loyalty_offers_claim(int, boolean), public.loyalty_checkout(uuid, text), public.loyalty_paid(uuid, text) to service_role;

-- The learner's own offer: open (can still be used) or running (paying the lower price until ends_at). Null otherwise.
create or replace function public.my_loyalty_offer() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.loyalty_offers;
begin
  select * into o from public.loyalty_offers where user_id = auth.uid();
  if not found then return null; end if;
  if o.paid_at is not null then
    if o.paid_at + make_interval(months => o.months) > now() and exists (select 1 from public.billing_subscriptions s
         where s.stripe_subscription_id = o.stripe_subscription_id and s.plan_id = 'premium_monthly' and s.status in ('active', 'trialing', 'past_due')) then
      return jsonb_build_object('state', 'running', 'price', o.price_cents, 'full', o.full_cents, 'months', o.months, 'ends_at', o.paid_at + make_interval(months => o.months));
    end if;
    return null;
  end if;
  if private.billing_tier(o.user_id) <> 'free' or public.loyalty_checkout(o.user_id, 'premium_monthly') is null then return null; end if;
  return jsonb_build_object('state', 'open', 'price', o.price_cents, 'full', o.full_cents, 'months', o.months, 'ends_at', o.expires_at);
end $$;
create or replace function public.my_loyalty_offer_seen() returns void
language sql security definer set search_path = '' as $$
  update public.loyalty_offers set seen_at = now() where user_id = auth.uid() and seen_at is null;
$$;
revoke all on function public.my_loyalty_offer(), public.my_loyalty_offer_seen() from public, anon;
grant execute on function public.my_loyalty_offer(), public.my_loyalty_offer_seen() to authenticated;

-- Staff: Admin → Growth
create or replace function public.admin_loyalty() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare r text; c private.loyalty_config;
begin
  r := private.admin_require('users.view');
  select * into c from private.loyalty_config;
  return jsonb_build_object('enabled', c.enabled, 'price', c.price_cents, 'full', c.full_cents, 'months', c.months, 'days', c.days, 'address', c.mailing_address,
    'hot', (select count(*) from private.loyalty_due() where score >= 60), 'warm', (select count(*) from private.loyalty_due() where score < 60),
    'offered', (select count(*) from loyalty_offers), 'seen', (select count(*) from loyalty_offers where seen_at is not null),
    'open', (select count(*) from loyalty_offers where paid_at is null and expires_at > now()), 'paid', (select count(*) from loyalty_offers where paid_at is not null),
    'revenue', case when 'subs.finance' = any (private.role_perms(r)) then (select coalesce(sum(b.amount - coalesce(b.amount_refunded, 0)), 0) from billing_payments b
        join loyalty_offers o on o.stripe_subscription_id = b.stripe_subscription_id where b.livemode and b.status in ('succeeded', 'partially_refunded')) end,
    'people', coalesce((select jsonb_agg(x order by x->>'at' desc) from (select jsonb_build_object('id', o.user_id, 'name', p.display_name, 'email', private.user_email(o.user_id), 'score', o.score,
        'at', o.created_at, 'expires_at', o.expires_at, 'seen_at', o.seen_at, 'paid_at', o.paid_at,
        'result', (select e.data from engage_events e where e.user_id = o.user_id and e.kind = 'msg_offer' order by e.created_at desc limit 1)) x
        from loyalty_offers o join profiles p on p.id = o.user_id order by o.created_at desc limit 200) y), '[]'::jsonb));
end $$;
create or replace function public.admin_loyalty_set(p_enabled boolean, p_address text) returns void
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare a text := nullif(btrim(regexp_replace(coalesce(p_address, ''), '\s+', ' ', 'g')), ''); c private.loyalty_config;
begin
  perform private.admin_require('premium.grant');
  if a is not null and (length(a) not between 10 and 200 or a like '%@%') then raise exception 'validation'; end if;
  select * into c from private.loyalty_config for update;
  update private.loyalty_config set enabled = coalesce(p_enabled, c.enabled), mailing_address = a where id;
  perform private.audit('loyalty.offer', null, jsonb_build_object('enabled', c.enabled, 'address', c.mailing_address), jsonb_build_object('enabled', coalesce(p_enabled, c.enabled), 'address', a), null);
end $$;
revoke all on function public.admin_loyalty(), public.admin_loyalty_set(boolean, text) from public, anon;
grant execute on function public.admin_loyalty(), public.admin_loyalty_set(boolean, text) to authenticated;
