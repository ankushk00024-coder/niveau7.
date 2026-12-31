-- One reminder, ever, for a learner who opened the payment page and didn't pay. Off until staff switch it on (Admin → Growth → Campaigns).
alter table private.loyalty_config add column if not exists checkout_remind boolean not null default false;
alter table public.engage_events drop constraint if exists engage_events_kind_check;
alter table public.engage_events add constraint engage_events_kind_check check (kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss', 'cap', 'msg_install', 'msg_upgrade', 'msg_winback',
  'msg_daily', 'msg_cancel', 'msg_push', 'msg_offer', 'msg_teacher', 'msg_sorry', 'msg_checkout', 'cancel_ask'));

/** Who left the payment page: live payments, last visit 2 hours to 30 days ago, never paid, still free, never reminded. */
create or replace function private.checkout_left() returns table (user_id uuid, plan_id text, left_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select a.user_id, a.plan_id, a.created_at
    from (select distinct on (c.user_id) c.user_id, c.plan_id, c.created_at, c.status from public.billing_checkout_attempts c
           where c.livemode and c.stripe_checkout_session_id is not null order by c.user_id, c.created_at desc) a
    join public.profiles p on p.id = a.user_id
   where p.role::text = 'learner' and a.status in ('open', 'expired') and a.created_at between now() - interval '30 days' and now() - interval '2 hours'
     and private.never_paid(a.user_id) and private.billing_tier(a.user_id) = 'free' and not private.account_blocked(a.user_id)
     and not exists (select 1 from public.engage_events e where e.user_id = a.user_id and e.kind = 'msg_checkout')
$$;
revoke all on function private.checkout_left() from public, anon, authenticated;

create or replace function public.checkout_reminders_claim(p_limit int default 40, p_mail boolean default true) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare c private.loyalty_config; u record; o record; res jsonb := '[]'::jsonb; n int := 0; ev bigint; mail boolean; pro boolean; mo int; f text; ben text; bfr text; dfr text;
        mon text[] := array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
begin
  select * into c from private.loyalty_config;
  if not c.checkout_remind or not pg_try_advisory_xact_lock(hashtextextended('checkout_reminders', 0)) then return res; end if;
  for u in
    select l.*, p.display_name, p.ui_locale, au.email, z.tz, coalesce(rp.email, true) pe, coalesce(rp.push, true) pp
      from private.checkout_left() l join public.profiles p on p.id = l.user_id join auth.users au on au.id = l.user_id
      left join public.reminder_prefs rp on rp.user_id = l.user_id cross join lateral (select private.tz_of(l.user_id) tz) z
     where (now() at time zone z.tz)::time between '10:00' and '19:59'
       -- never on top of a price message: the next day is fine
       and not exists (select 1 from public.engage_events e where e.user_id = l.user_id and e.kind = 'msg_offer' and e.created_at > now() - interval '20 hours')
     order by l.left_at desc
  loop
    exit when n >= greatest(1, least(coalesce(p_limit, 40), 200));
    continue when private.msgs_today(u.user_id) >= coalesce((private.engage_cfg()->>'engage_max_per_day')::int, 2);
    pro := u.plan_id like 'pro%';
    -- their own lower price, if one is open (monthly Premium only); no row = every field is null
    select * into o from private.offer_of(u.user_id) x where not pro limit 1;
    mo := case when o.kind is not null then 1 else private.plan_months(u.plan_id) end;
    f := private.first_name(u.display_name);
    if o.kind is not null then
      dfr := to_char(o.ends_at at time zone u.tz, 'FMDD') || ' ' || mon[extract(month from o.ends_at at time zone u.tz)::int];
      ben := format('Nothing was charged. Your own price is $%s a month for %s months, then $%s, until %s.', o.price / 100, o.months, o.full_price / 100, to_char(o.ends_at at time zone u.tz, 'FMMonth FMDD'));
      bfr := format('Rien n’a été prélevé. Votre prix est de %s $ par mois pendant %s mois, puis %s $, jusqu’au %s.', o.price / 100, o.months, o.full_price / 100, dfr);
      if o.kind = 'new_year' then -- this message is their New Year message too
        insert into public.loyalty_offers as x (user_id, kind, price_cents, full_cents, months, score, expires_at, told_at)
          values (u.user_id, 'new_year', o.price, o.full_price, o.months, 0, o.ends_at, now()) on conflict (user_id) do update set told_at = now() where x.told_at is null;
      end if;
    else
      ben := 'You opened the payment page and nothing was charged. If something didn’t work, write to hello@parle7.com and we’ll help.';
      bfr := 'Vous avez ouvert la page de paiement et rien n’a été prélevé. Si quelque chose n’a pas marché, écrivez à hello@parle7.com, nous vous aiderons.';
    end if;
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href)
      values (u.user_id, 'reminder', format('Still want %s%s?', case when pro then 'Pro' else 'Premium' end, coalesce(', ' || f, '')), format('Toujours envie de %s%s ?', case when pro then 'Pro' else 'Premium' end, coalesce(', ' || f, '')),
        ben, bfr, '/app/plans?from=checkout&months=' || mo);
    mail := p_mail and u.pe and u.email is not null and c.mailing_address is not null;
    insert into public.engage_events (user_id, kind, data) values (u.user_id, 'msg_checkout', jsonb_build_object('plan', u.plan_id, 'email', mail, 'push', u.pp)) returning id into ev;
    res := res || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.user_id, 'plan', u.plan_id, 'email', case when mail then u.email end, 'push', u.pp, 'name', u.display_name, 'locale', u.ui_locale, 'timezone', u.tz,
      'offer', case when o.kind is not null then jsonb_build_object('price', o.price, 'full', o.full_price, 'months', o.months) end, 'expires_at', o.ends_at, 'address', c.mailing_address));
    n := n + 1;
  end loop;
  return res;
end $$;
revoke all on function public.checkout_reminders_claim(int, boolean) from public, anon, authenticated;
grant execute on function public.checkout_reminders_claim(int, boolean) to service_role;

-- the Campaigns card: one more line
do $$
declare fn regprocedure := 'public.admin_campaigns()'; d text := pg_get_functiondef(fn); a text := $a$    'teachers', jsonb_build_object('on', c.teachers_enabled$a$;
  b text := $b$    'checkout', jsonb_build_object('on', c.checkout_remind, 'waiting', (select count(*) from private.checkout_left()),
      'sent', (select count(*) from engage_events where kind = 'msg_checkout'),
      'paid', (select count(distinct e.user_id) from engage_events e join billing_payments b on b.user_id = e.user_id and b.livemode and b.status in ('succeeded', 'partially_refunded') and b.created_at > e.created_at where e.kind = 'msg_checkout')),
$b$;
begin
  if position('checkout_remind' in d) > 0 then return; end if;
  if length(d) - length(replace(d, a, '')) <> length(a) then raise exception 'admin_campaigns changed: check by hand'; end if;
  execute replace(d, a, b || a);
end $$;

drop function if exists public.admin_campaigns_set(boolean, boolean, boolean, int);
create or replace function public.admin_campaigns_set(p_new_year boolean default null, p_remind boolean default null, p_teachers boolean default null, p_teacher_emails int default null, p_checkout boolean default null) returns void
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare a private.loyalty_config; b private.loyalty_config;
begin
  perform private.admin_require('premium.grant');
  if p_teacher_emails is not null and p_teacher_emails not between 0 and 5000 then raise exception 'validation'; end if;
  select * into a from private.loyalty_config for update;
  update private.loyalty_config set ny_enabled = coalesce(p_new_year, ny_enabled), remind = coalesce(p_remind, remind), teachers_enabled = coalesce(p_teachers, teachers_enabled),
    teachers_emails = coalesce(p_teacher_emails, teachers_emails), checkout_remind = coalesce(p_checkout, checkout_remind) where id returning * into b;
  perform private.audit('campaigns.set', null, jsonb_build_object('new_year', a.ny_enabled, 'remind', a.remind, 'teachers', a.teachers_enabled, 'teacher_emails', a.teachers_emails, 'checkout', a.checkout_remind),
    jsonb_build_object('new_year', b.ny_enabled, 'remind', b.remind, 'teachers', b.teachers_enabled, 'teacher_emails', b.teachers_emails, 'checkout', b.checkout_remind), null);
end $$;
revoke all on function public.admin_campaigns_set(boolean, boolean, boolean, int, boolean) from public, anon;
grant execute on function public.admin_campaigns_set(boolean, boolean, boolean, int, boolean) to authenticated;
notify pgrst, 'reload schema';
