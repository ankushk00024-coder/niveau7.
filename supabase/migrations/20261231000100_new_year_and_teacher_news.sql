-- New Year price ($15 a month for 3 months, 1 to 7 January), one reminder of the $11 thank-you price, "meet a teacher" once a day, and
-- two free months for learners who rated us 1 or 2 stars. Every sending part is off until staff switch it on (Admin → Growth).
alter table private.loyalty_config
  add column if not exists ny_enabled boolean not null default false,
  add column if not exists ny_price_cents int not null default 1500 check (ny_price_cents between 100 and 2899),
  add column if not exists ny_months int not null default 3 check (ny_months between 1 and 12),
  add column if not exists ny_starts date not null default '2027-01-01',
  add column if not exists ny_ends date not null default '2027-01-07',
  add column if not exists remind boolean not null default false,
  add column if not exists teachers_enabled boolean not null default false,
  add column if not exists teachers_start date not null default '2027-01-02',
  add column if not exists teachers_emails int not null default 150 check (teachers_emails between 0 and 5000);

alter table public.loyalty_offers
  add column if not exists kind text not null default 'thanks' check (kind in ('thanks', 'new_year')),
  add column if not exists told_at timestamptz,
  add column if not exists reminded_at timestamptz;
update public.loyalty_offers set told_at = created_at where told_at is null and kind = 'thanks';

alter table public.engage_events drop constraint if exists engage_events_kind_check;
alter table public.engage_events add constraint engage_events_kind_check check (kind in ('nudge', 'nudge_upgrade', 'nudge_dismiss', 'cap',
  'msg_install', 'msg_upgrade', 'msg_winback', 'msg_daily', 'msg_cancel', 'msg_push', 'msg_offer', 'msg_teacher', 'msg_sorry', 'cancel_ask'));

create or replace function private.never_paid(p_user uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.billing_payments b where b.user_id = p_user and b.livemode and b.status in ('succeeded', 'partially_refunded', 'refunded'))
$$;
-- The New Year price for this learner: until when (end of the last day, their time), or null outside the week.
create or replace function private.ny_until(p_user uuid) returns timestamptz language sql stable security definer set search_path = '' as $$
  select ((c.ny_ends + 1)::timestamp at time zone z.tz) - interval '1 second'
    from private.loyalty_config c, lateral (select private.tz_of(p_user) as tz) z
   where c.ny_enabled and (now() at time zone z.tz)::date between c.ny_starts and c.ny_ends
$$;
-- While the New Year price is switched on nobody new gets the $11 one.
create or replace function private.ny_busy() returns boolean language sql stable security definer set search_path = '' as $$
  select c.ny_enabled and now() < ((c.ny_ends + 1)::timestamp at time zone 'America/Vancouver') from private.loyalty_config c
$$;
revoke all on function private.never_paid(uuid), private.ny_until(uuid), private.ny_busy() from public, anon, authenticated;

-- What checkout may use: the learner's own offer, else the New Year price.
create or replace function private.offer_of(p_user uuid) returns table (kind text, price int, full_price int, months int, ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.kind, o.price_cents, o.full_cents, o.months, o.expires_at from public.loyalty_offers o
   where o.user_id = p_user and o.paid_at is null and o.expires_at > now() and private.never_paid(p_user)
  union all
  select 'new_year', c.ny_price_cents, c.full_cents, c.ny_months, private.ny_until(p_user) from private.loyalty_config c
   where private.ny_until(p_user) is not null and private.never_paid(p_user) and not exists (select 1 from public.loyalty_offers o where o.user_id = p_user)
$$;
revoke all on function private.offer_of(uuid) from public, anon, authenticated;

create or replace function public.loyalty_checkout(p_user uuid, p_plan text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('price', o.price, 'full', o.full_price, 'months', o.months, 'kind', o.kind) from private.offer_of(p_user) o where p_plan = 'premium_monthly'
$$;
create or replace function public.loyalty_paid(p_user uuid, p_subscription text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  -- paid at the New Year price without ever having had a message (also when the page was opened just before the week ended)
  insert into public.loyalty_offers (user_id, kind, price_cents, full_cents, months, score, expires_at)
    select p_user, 'new_year', c.ny_price_cents, c.full_cents, c.ny_months, 0, now() from private.loyalty_config c on conflict do nothing;
  update public.loyalty_offers set paid_at = now(), stripe_subscription_id = p_subscription where user_id = p_user and paid_at is null;
  return found;
end $$;

create or replace function public.my_loyalty_offer() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o public.loyalty_offers; uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  select * into o from public.loyalty_offers where user_id = uid;
  if o.paid_at is not null then
    if o.paid_at + make_interval(months => o.months) > now() and exists (select 1 from public.billing_subscriptions s
         where s.stripe_subscription_id = o.stripe_subscription_id and s.plan_id = 'premium_monthly' and s.status in ('active', 'trialing', 'past_due')) then
      return jsonb_build_object('state', 'running', 'kind', o.kind, 'price', o.price_cents, 'full', o.full_cents, 'months', o.months, 'ends_at', o.paid_at + make_interval(months => o.months));
    end if;
    return null;
  end if;
  if private.billing_tier(uid) <> 'free' then return null; end if;
  return (select jsonb_build_object('state', 'open', 'kind', x.kind, 'price', x.price, 'full', x.full_price, 'months', x.months, 'ends_at', x.ends_at) from private.offer_of(uid) x);
end $$;
create or replace function public.my_loyalty_offer_seen() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.loyalty_offers (user_id, kind, price_cents, full_cents, months, score, expires_at)
    select auth.uid(), x.kind, x.price, x.full_price, x.months, 0, x.ends_at from private.offer_of(auth.uid()) x
     where x.kind = 'new_year' and private.billing_tier(auth.uid()) = 'free' on conflict do nothing;
  update public.loyalty_offers set seen_at = now() where user_id = auth.uid() and seen_at is null;
end $$;
revoke all on function public.loyalty_checkout(uuid, text), public.loyalty_paid(uuid, text) from public, anon, authenticated;
grant execute on function public.loyalty_checkout(uuid, text), public.loyalty_paid(uuid, text) to service_role;
revoke all on function public.my_loyalty_offer(), public.my_loyalty_offer_seen() from public, anon;
grant execute on function public.my_loyalty_offer(), public.my_loyalty_offer_seen() to authenticated;

-- Visitors who aren't signed in: is the New Year price on? (nothing personal)
create or replace function public.new_year_public() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('price', c.ny_price_cents, 'full', c.full_cents, 'months', c.ny_months, 'ends_at', ((c.ny_ends + 1)::timestamp at time zone 'America/Toronto') - interval '1 second')
    from private.loyalty_config c where c.ny_enabled and (now() at time zone 'America/Toronto')::date between c.ny_starts and c.ny_ends
$$;
grant execute on function public.new_year_public() to anon, authenticated;

-- Existing $11 job: pauses while the New Year price runs. Only this line is added to the live function.
do $do$
declare d text := pg_get_functiondef('public.loyalty_offers_claim(int, boolean)'::regprocedure);
begin
  if d not like '%ny_busy%' then
    d := replace(d, 'if not c.enabled then return res; end if;', 'if not c.enabled or private.ny_busy() then return res; end if;');
    d := replace(d, 'insert into public.loyalty_offers (user_id, price_cents, full_cents, months, score, expires_at)', 'insert into public.loyalty_offers (told_at, user_id, price_cents, full_cents, months, score, expires_at)');
    d := replace(d, 'values (u.user_id, c.price_cents, c.full_cents', 'values (now(), u.user_id, c.price_cents, c.full_cents');
    if d not like '%ny_busy%' or d not like '%values (now(), u.user_id%' then raise exception 'loyalty_offers_claim changed: check by hand'; end if;
    execute d;
  end if;
end $do$;

create or replace function private.first_name(p text) returns text language sql immutable set search_path = '' as $$
  select case when f ~ '@|[0-9]{3,}' then null else nullif(f, '') end from (select split_part(btrim(coalesce(p, '')), ' ', 1) f) x
$$;
create or replace function private.msgs_today(p_user uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.engage_events e where e.user_id = p_user and e.kind like 'msg_%' and e.created_at >= private.local_day_start(p_user)
$$;
revoke all on function private.first_name(text), private.msgs_today(uuid) from public, anon, authenticated;

-- Server job, every 15 minutes: the New Year message (once), its last-day note (app and phone only) and one reminder of an unused $11 price.
create or replace function public.offer_news_claim(p_limit int default 40, p_mail boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c private.loyalty_config; u record; res jsonb := '[]'::jsonb; n int := 0; ev bigint; mail boolean; f text; ten text; tfr text; ben text; bfr text; den text; dfr text; price int; mo int; fin timestamptz;
        mon text[] := array['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
begin
  select * into c from private.loyalty_config;
  if not c.ny_enabled and not c.remind then return res; end if;
  for u in
    select p.id, p.display_name, p.ui_locale, au.email, z.tz, coalesce(rp.email, true) pe, coalesce(rp.push, true) pp, o.user_id is not null as has, o.price_cents, o.full_cents, o.months, o.expires_at,
      case when o.user_id is null or (o.kind = 'new_year' and o.told_at is null) then 'new_year' when o.kind = 'new_year' then 'new_year_last' else 'thanks_again' end as what
      from public.profiles p join auth.users au on au.id = p.id
      left join public.loyalty_offers o on o.user_id = p.id
      left join public.reminder_prefs rp on rp.user_id = p.id
      cross join lateral (select private.tz_of(p.id) as tz) z
     where p.role::text = 'learner' and p.created_at < now() - interval '12 hours' and (now() at time zone z.tz)::time between '10:00' and '19:59'
       and o.paid_at is null and o.reminded_at is null and private.never_paid(p.id)
       and case when o.user_id is null or (o.kind = 'new_year' and o.told_at is null) then private.ny_until(p.id) is not null
                when o.kind = 'new_year' then private.ny_until(p.id) is not null and (now() at time zone z.tz)::date = c.ny_ends and o.told_at < now() - interval '12 hours'
                else c.remind and o.expires_at > now() and o.told_at < now() - interval '20 hours' end
     order by (o.kind = 'thanks') desc nulls last, (select max(l.last_beat_at) from public.learning_sessions l where l.user_id = p.id) desc nulls last, p.id
  loop
    exit when n >= greatest(1, least(coalesce(p_limit, 40), 200));
    continue when private.account_blocked(u.id) or private.billing_tier(u.id) <> 'free';
    continue when private.msgs_today(u.id) >= coalesce((private.engage_cfg()->>'engage_max_per_day')::int, 2);
    if u.what = 'thanks_again' then
      update public.loyalty_offers set reminded_at = now() where user_id = u.id and reminded_at is null and paid_at is null;
      price := u.price_cents; mo := u.months; fin := u.expires_at;
    elsif u.what = 'new_year_last' then
      update public.loyalty_offers set reminded_at = now() where user_id = u.id and reminded_at is null and paid_at is null;
      price := u.price_cents; mo := u.months; fin := u.expires_at;
    else
      price := c.ny_price_cents; mo := c.ny_months; fin := private.ny_until(u.id);
      insert into public.loyalty_offers as x (user_id, kind, price_cents, full_cents, months, score, expires_at, told_at) values (u.id, 'new_year', price, c.full_cents, mo, 0, fin, now())
        on conflict (user_id) do update set told_at = now() where x.kind = 'new_year' and x.told_at is null;
    end if;
    continue when not found;
    f := private.first_name(u.display_name);
    den := to_char(fin at time zone u.tz, 'FMMonth FMDD'); dfr := to_char(fin at time zone u.tz, 'FMDD') || ' ' || mon[extract(month from fin at time zone u.tz)::int];
    if u.what = 'thanks_again' then
      ten := format('Your $%s price is still here%s', price / 100, coalesce(', ' || f, '')); tfr := format('Votre prix à %s $ est toujours là%s', price / 100, coalesce(', ' || f, ''));
      ben := format('Only regular learners like you got it: Premium for $%s a month for %s months, then $%s. It closes at the end of %s.', price / 100, mo, c.full_cents / 100, den);
      bfr := format('Réservé aux apprenants réguliers comme vous : Premium à %s $ par mois pendant %s mois, puis %s $. Il se termine à la fin du %s.', price / 100, mo, c.full_cents / 100, dfr);
    elsif u.what = 'new_year_last' then
      ten := 'Last day of the New Year price'; tfr := 'Dernier jour du prix du Nouvel An';
      ben := format('Premium for $%s a month for %s months, then $%s. It closes tonight.', price / 100, mo, c.full_cents / 100);
      bfr := format('Premium à %s $ par mois pendant %s mois, puis %s $. Il se termine ce soir.', price / 100, mo, c.full_cents / 100);
    else
      ten := 'Is Canadian PR your New Year’s resolution?'; tfr := 'La RP canadienne, votre résolution du Nouvel An ?';
      ben := format('A small gift to start your French: Premium for $%s a month for %s months, then $%s. Open until %s.', price / 100, mo, c.full_cents / 100, den);
      bfr := format('Un petit cadeau pour commencer votre français : Premium à %s $ par mois pendant %s mois, puis %s $. Jusqu’au %s.', price / 100, mo, c.full_cents / 100, dfr);
    end if;
    insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href) values (u.id, 'reminder', ten, tfr, ben, bfr, '/app/plans?from=offer');
    mail := p_mail and u.pe and u.email is not null and c.mailing_address is not null and u.what <> 'new_year_last';
    insert into public.engage_events (user_id, kind, data) values (u.id, 'msg_offer', jsonb_build_object('what', u.what, 'email', mail, 'push', u.pp)) returning id into ev;
    res := res || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.id, 'what', u.what, 'email', case when mail then u.email end, 'push', u.pp, 'name', u.display_name, 'locale', u.ui_locale,
      'timezone', u.tz, 'price', price, 'full', c.full_cents, 'months', mo, 'expires_at', fin, 'address', c.mailing_address));
    n := n + 1;
  end loop;
  return res;
end $$;

-- One teacher a day (Toronto's day), each live teacher once, in the order they went live.
create table if not exists public.teacher_news (
  instructor_id uuid primary key references public.instructors (id) on delete cascade,
  day date not null unique,
  created_at timestamptz not null default now()
);
alter table public.teacher_news enable row level security;
revoke all on public.teacher_news from anon, authenticated;

create or replace function public.teacher_news_claim(p_limit int default 40, p_mail boolean default true) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c private.loyalty_config; d date := (now() at time zone 'America/Toronto')::date; i public.instructors; u record; b text; ev bigint; mail boolean; ppl jsonb := '[]'::jsonb; n int := 0; f text; adv boolean; demo boolean;
begin
  select * into c from private.loyalty_config for update; -- one run at a time picks the day's teacher
  if not c.teachers_enabled or d < c.teachers_start then return null; end if;
  select x.* into i from public.teacher_news t join public.instructors x on x.id = t.instructor_id where t.day = d;
  if i.id is null then
    select x.* into i from public.instructors x where x.status = 'live' and x.photo_path is not null and not exists (select 1 from public.teacher_news t where t.instructor_id = x.id)
     order by x.published_at nulls last, x.id limit 1;
    if i.id is null then return null; end if;
    insert into public.teacher_news (instructor_id, day) values (i.id, d);
  end if;
  if i.status <> 'live' then return null; end if;
  b := 'teacher:' || i.id; f := split_part(btrim(i.name), ' ', 1);
  adv := coalesce(to_jsonb(i.formats) ? 'Exam advisor', false); demo := jsonb_array_length(coalesce(to_jsonb(i.hours), '[]'::jsonb)) > 0;
  for u in
    select * from (
      select p.id, p.display_name, p.ui_locale, p.timezone, au.email, coalesce(rp.push, true) pp, coalesce(rp.email, true) and au.email is not null pe,
        row_number() over (partition by coalesce(rp.email, true) and au.email is not null order by l.at desc nulls last, p.id) rk, l.at
        from public.profiles p join auth.users au on au.id = p.id left join public.reminder_prefs rp on rp.user_id = p.id
        left join lateral (select max(s.last_beat_at) as at from public.learning_sessions s where s.user_id = p.id) l on true
       where p.role::text = 'learner') q
     where not exists (select 1 from public.notifications m where m.user_id = q.id and m.bucket = b)
       and not exists (select 1 from public.instructor_threads t where t.learner_id = q.id and t.instructor_id = i.id)
       and (now() at time zone private.tz_of(q.id))::time between '10:00' and '19:59'
     order by q.at desc nulls last, q.id
  loop
    exit when n >= greatest(1, least(coalesce(p_limit, 40), 200));
    continue when private.account_blocked(u.id);
    insert into public.notifications (user_id, kind, bucket, title_en, title_fr, body_en, body_fr, href) values (u.id, 'reminder', b,
      case when adv then format('Meet %s, your exam advisor', f) else format('Meet %s, your French teacher', f) end,
      case when adv then format('Voici %s, pour vous conseiller sur l’examen', f) else format('Voici %s, pour vos cours de français', f) end,
      case when demo then format('Now on Parlé 7. See %s’s profile and book a free 15-minute demo.', f) else format('Now on Parlé 7. See %s’s profile and send a message.', f) end,
      case when demo then format('Maintenant sur Parlé 7. Voyez le profil de %s et réservez une démo gratuite de 15 minutes.', f) else format('Maintenant sur Parlé 7. Voyez le profil de %s et écrivez un message.', f) end,
      '/app/instructors/' || i.slug);
    mail := p_mail and u.pe and u.rk <= c.teachers_emails and c.mailing_address is not null;
    insert into public.engage_events (user_id, kind, data) values (u.id, 'msg_teacher', jsonb_build_object('teacher', i.id, 'email', mail, 'push', u.pp)) returning id into ev;
    ppl := ppl || jsonb_build_array(jsonb_build_object('event', ev, 'user_id', u.id, 'email', case when mail then u.email end, 'push', u.pp, 'name', u.display_name, 'locale', u.ui_locale));
    n := n + 1;
  end loop;
  return jsonb_build_object('address', c.mailing_address, 'people', ppl, 'teacher', private.teacher_card(i.id));
end $$;
-- What the e-mail may show about a teacher: never prices.
create or replace function private.teacher_card(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'headline', i.headline, 'bio', i.bio, 'photo_path', i.photo_path, 'years', i.years_teaching, 'taught', i.learners_taught,
    'qualifications', i.qualifications, 'results', i.results, 'highlights', i.highlights, 'languages', i.languages, 'exams', i.exams, 'levels', i.levels, 'formats', i.formats, 'demo', jsonb_array_length(coalesce(to_jsonb(i.hours), '[]'::jsonb)) > 0)
    from public.instructors i where i.id = p_id
$$;
revoke all on function private.teacher_card(uuid) from public, anon, authenticated;
revoke all on function public.offer_news_claim(int, boolean), public.teacher_news_claim(int, boolean) from public, anon, authenticated;
grant execute on function public.offer_news_claim(int, boolean), public.teacher_news_claim(int, boolean) to service_role;

-- The $11 card keeps counting $11 offers only.
create or replace view private.thanks_offers as select * from public.loyalty_offers where kind = 'thanks';
revoke all on private.thanks_offers from public, anon, authenticated;
do $do$
declare d text := pg_get_functiondef('public.admin_loyalty()'::regprocedure);
begin
  if d not like '%thanks_offers%' then execute replace(d, 'loyalty_offers', 'thanks_offers'); end if;
end $do$;

-- Staff: Admin → Growth → "New Year, reminders and teachers"
create or replace function public.admin_campaigns() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare c private.loyalty_config;
begin
  perform private.admin_require('users.view');
  select * into c from private.loyalty_config;
  return jsonb_build_object('address', c.mailing_address, 'full', c.full_cents,
    'new_year', jsonb_build_object('on', c.ny_enabled, 'price', c.ny_price_cents, 'months', c.ny_months, 'starts', c.ny_starts, 'ends', c.ny_ends,
      'waiting', (select count(*) from profiles p left join loyalty_offers o on o.user_id = p.id where p.role::text = 'learner' and (o.user_id is null or (o.kind = 'new_year' and o.told_at is null and o.paid_at is null)) and private.billing_tier(p.id) = 'free' and private.never_paid(p.id) and not private.account_blocked(p.id)),
      'told', (select count(*) from loyalty_offers where kind = 'new_year' and told_at is not null), 'seen', (select count(*) from loyalty_offers where kind = 'new_year' and seen_at is not null),
      'paid', (select count(*) from loyalty_offers where kind = 'new_year' and paid_at is not null)),
    'remind', jsonb_build_object('on', c.remind, 'price', c.price_cents, 'months', c.months,
      'waiting', (select count(*) from loyalty_offers where kind = 'thanks' and paid_at is null and reminded_at is null and expires_at > now()),
      'sent', (select count(*) from loyalty_offers where kind = 'thanks' and reminded_at is not null),
      'paid', (select count(*) from loyalty_offers where kind = 'thanks' and reminded_at is not null and paid_at > reminded_at)),
    'teachers', jsonb_build_object('on', c.teachers_enabled, 'starts', c.teachers_start, 'emails', c.teachers_emails,
      'learners', (select count(*) from profiles p where p.role::text = 'learner' and not private.account_blocked(p.id)),
      'list', coalesce((select jsonb_agg(private.teacher_card(i.id) || jsonb_build_object('day', t.day,
          'app', (select count(*) from notifications m where m.bucket = 'teacher:' || i.id), 'opened', (select count(*) from notifications m where m.bucket = 'teacher:' || i.id and m.opened_at is not null),
          'mailed', (select count(*) from engage_events e where e.kind = 'msg_teacher' and e.data->>'teacher' = i.id::text and e.data->'result'->>'email' = 'sent'))
          order by t.day nulls last, i.published_at nulls last, i.id) from instructors i left join teacher_news t on t.instructor_id = i.id where i.status = 'live' or t.day is not null), '[]'::jsonb)));
end $$;
create or replace function public.admin_campaigns_set(p_new_year boolean default null, p_remind boolean default null, p_teachers boolean default null, p_teacher_emails int default null) returns void
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare a private.loyalty_config; b private.loyalty_config;
begin
  perform private.admin_require('premium.grant');
  if p_teacher_emails is not null and p_teacher_emails not between 0 and 5000 then raise exception 'validation'; end if;
  select * into a from private.loyalty_config for update;
  update private.loyalty_config set ny_enabled = coalesce(p_new_year, ny_enabled), remind = coalesce(p_remind, remind), teachers_enabled = coalesce(p_teachers, teachers_enabled),
    teachers_emails = coalesce(p_teacher_emails, teachers_emails) where id returning * into b;
  perform private.audit('campaigns.set', null, jsonb_build_object('new_year', a.ny_enabled, 'remind', a.remind, 'teachers', a.teachers_enabled, 'teacher_emails', a.teachers_emails),
    jsonb_build_object('new_year', b.ny_enabled, 'remind', b.remind, 'teachers', b.teachers_enabled, 'teacher_emails', b.teachers_emails), null);
end $$;
revoke all on function public.admin_campaigns(), public.admin_campaigns_set(boolean, boolean, boolean, int) from public, anon;
grant execute on function public.admin_campaigns(), public.admin_campaigns_set(boolean, boolean, boolean, int) to authenticated;

-- Two free months after a 1 or 2 star rating: once per person, whatever they answer or rate afterwards.
create table if not exists public.sorry_gifts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rating int not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  how text check (how in ('payments', 'access')),
  free_until timestamptz,
  done_at timestamptz
);
alter table public.sorry_gifts enable row level security;
revoke all on public.sorry_gifts from anon, authenticated;

create or replace function public.admin_sorry_start(p_user uuid) returns jsonb
language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare v app_reviews; g sorry_gifts; s billing_subscriptions; p profiles;
begin
  perform private.admin_require('premium.grant');
  select * into v from app_reviews where user_id = p_user;
  if v.user_id is null or v.rating > 2 then raise exception 'not_low_rating'; end if;
  insert into sorry_gifts (user_id, rating, granted_by) values (p_user, v.rating, auth.uid()) on conflict do nothing;
  select * into g from sorry_gifts where user_id = p_user for update;
  if g.done_at is not null then raise exception 'already_given'; end if;
  select * into p from profiles where id = p_user;
  select * into s from billing_subscriptions x where x.user_id = p_user and x.livemode and x.status in ('active', 'trialing', 'past_due') order by x.current_period_end desc nulls last limit 1;
  return jsonb_build_object('subscription', s.stripe_subscription_id, 'plan', s.plan_id, 'ending', coalesce(s.cancel_at_period_end, false), 'period_end', s.current_period_end,
    'email', case when coalesce((select r.email from reminder_prefs r where r.user_id = p_user), true) then private.user_email(p_user) end, 'name', p.display_name, 'locale', p.ui_locale, 'timezone', private.tz_of(p_user), 'comment', v.comment);
end $$;
-- Service role, after Stripe agreed (payments), or instead of Stripe (access: free or already ending, 60 days after what they paid for).
create or replace function public.sorry_finish(p_user uuid, p_how text, p_until timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g public.sorry_gifts; st timestamptz; fin timestamptz := p_until; ev bigint;
begin
  select * into g from public.sorry_gifts where user_id = p_user for update;
  if g.user_id is null or g.done_at is not null then raise exception 'already_given'; end if;
  if p_how = 'access' then
    st := greatest(now(), coalesce((select max(e.expires_at) from public.billing_entitlements e where e.user_id = p_user and e.status = 'active' and e.revoked_at is null), now()));
    fin := st + interval '60 days';
    insert into public.billing_entitlements (user_id, product_id, entitlement_type, status, starts_at, expires_at, granted_by, grant_reason)
      values (p_user, 'premium_complimentary', 'manual', 'active', st, fin, g.granted_by, 'Two free months after a low rating');
    perform private.billing_refresh_summary(p_user);
  end if;
  update public.sorry_gifts set how = p_how, free_until = fin, done_at = now() where user_id = p_user;
  insert into public.notifications (user_id, kind, title_en, title_fr, body_en, body_fr, href) values (p_user, 'reminder', 'We’re sorry. Your next 2 months are free', 'Nous sommes désolés. Vos 2 prochains mois sont gratuits',
    'You gave Parlé 7 a low rating, and we want to fix it. Tell us what went wrong: we read every answer.', 'Vous avez mal noté Parlé 7, et nous voulons corriger cela. Dites-nous ce qui n’allait pas : nous lisons chaque réponse.', '/app?review=1');
  insert into public.engage_events (user_id, kind, data) values (p_user, 'msg_sorry', jsonb_build_object('how', p_how)) returning id into ev;
  return jsonb_build_object('event', ev, 'until', fin);
end $$;
create or replace function public.admin_sorry_list() returns jsonb
language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_object_agg(user_id, jsonb_build_object('at', done_at, 'how', how, 'until', free_until)) from sorry_gifts where done_at is not null), '{}'::jsonb);
end $$;
revoke all on function public.admin_sorry_start(uuid), public.admin_sorry_list(), public.sorry_finish(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_sorry_start(uuid), public.admin_sorry_list() to authenticated;
grant execute on function public.sorry_finish(uuid, text, timestamptz) to service_role;
