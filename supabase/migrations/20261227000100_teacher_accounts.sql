-- 2026-12-27 Teachers' own accounts, the signed agreement, services paid through Parlé 7, and payouts made by hand.
--
-- Money: learners pay into Parlé 7's own Stripe account (one-time Checkout). Nothing is sent to teachers automatically: the team
-- pays them on the 1st and 15th and records it here (instructor_payouts). Every amount is whole cents, CAD.
--   session.pay_status: awaiting → held → released → paid_out, or refunded / disputed. NULL = not a paid session (demo calls, and
--   sessions made while payments are off).
--
-- Who decides what: words (contact details, missing parts, what changed) are judged by our server with the shared TypeScript rules;
-- ownership, states, prices and amounts are enforced here. Teacher and payment functions run for the service role only; staff
-- functions check the caller's permission. Payments start OFF (instructor_settings.payments_on_at is null): until a super admin
-- turns them on nothing can be bought, no fee runs and the site behaves as before.

-- 1. tables ──────────────────────────────────────────────────────────────────────────────────────────
alter table public.instructors
  add column if not exists gallery jsonb not null default '[]' check (jsonb_typeof(gallery) = 'array'),
  add column if not exists sections jsonb not null default '[]' check (jsonb_typeof(sections) = 'array'),
  add column if not exists shared_reviews jsonb not null default '[]' check (jsonb_typeof(shared_reviews) = 'array'),
  add column if not exists students_agreed boolean not null default false,
  add column if not exists services jsonb not null default '[]' check (jsonb_typeof(services) = 'array'),
  add column if not exists hours jsonb not null default '[]' check (jsonb_typeof(hours) = 'array'),
  add column if not exists commission_pct int check (commission_pct between 0 and 60),
  add column if not exists locale text not null default 'en' check (locale in ('en', 'fr')),
  add column if not exists held boolean not null default false,          -- paused by the team: only the team brings it back
  add column if not exists founder boolean not null default false,       -- one of the first five to publish: never pays the monthly fee
  add column if not exists hosting_paid_until timestamptz;

create table public.instructor_settings (
  id boolean primary key default true check (id),
  commission_pct int not null default 10 check (commission_pct between 0 and 60),
  payments_on_at timestamptz
);
insert into public.instructor_settings default values;

-- private to the account: never part of a profile, never in the audit log
create table public.instructor_accounts (
  instructor_id uuid primary key references public.instructors(id) on delete cascade,
  password_hash text,
  invite_hash text unique check (invite_hash ~ '^[0-9a-f]{64}$'),
  invite_until timestamptz,
  invited_at timestamptz,
  reset_hash text unique check (reset_hash ~ '^[0-9a-f]{64}$'),
  reset_until timestamptz,
  last_sign_in timestamptz,
  finish_reminded boolean not null default false,
  hosting_reminded timestamptz,
  payout_method text check (payout_method in ('interac', 'bank', 'other')),
  payout_details text check (length(payout_details) between 5 and 400)
);
create table public.instructor_keys ( -- signed-in devices
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  created_at timestamptz not null default now(),
  until timestamptz not null default now() + interval '60 days'
);
create index instructor_keys_instructor on public.instructor_keys (instructor_id);
create table public.instructor_attempts ( -- sign-in, password and upload limits (hashes only)
  id bigint generated always as identity primary key, what text not null, who text not null, at timestamptz not null default now()
);
create index instructor_attempts_who on public.instructor_attempts (what, who, at);
create table public.instructor_signatures (
  id bigint generated always as identity primary key,
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  name text not null check (length(name) between 3 and 120), version text not null, at timestamptz not null default now()
);
create index instructor_signatures_instructor on public.instructor_signatures (instructor_id, id desc);
create table public.instructor_requests (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  body text not null check (length(body) between 5 and 2000), answer text check (length(answer) <= 2000),
  done boolean not null default false, created_at timestamptz not null default now()
);
create index instructor_requests_instructor on public.instructor_requests (instructor_id, created_at desc);
create table public.instructor_events ( -- the team's Updates list; one row = one e-mail to the team
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  kind text not null check (kind in ('account', 'signed', 'published', 'changed', 'hidden', 'shown', 'request', 'sale', 'hosting', 'money')),
  changes jsonb not null default '[]', note text, request_id uuid references public.instructor_requests(id) on delete set null,
  read boolean not null default false, mailed_at timestamptz, at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index instructor_events_recent on public.instructor_events (updated_at desc);
create index instructor_events_instructor on public.instructor_events (instructor_id, at desc);
create index instructor_events_request on public.instructor_events (request_id);
create index instructor_events_mail on public.instructor_events (updated_at) where mailed_at is null;
create table public.instructor_mail ( -- e-mails to teachers waiting to go out
  id bigint generated always as identity primary key,
  instructor_id uuid not null references public.instructors(id) on delete cascade,
  kind text not null, data jsonb not null default '{}', created_at timestamptz not null default now(), claimed_at timestamptz, sent_at timestamptz, tries int not null default 0
);
create index instructor_mail_waiting on public.instructor_mail (id) where sent_at is null;
create index instructor_mail_instructor on public.instructor_mail (instructor_id);

create table public.instructor_payments ( -- one row per Stripe Checkout; the price and commission are fixed when it is opened
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('order', 'session', 'hosting')),
  instructor_id uuid not null references public.instructors(id) on delete restrict,
  learner_id uuid references public.profiles(id) on delete set null,
  session_id uuid, -- no foreign key: the payment is kept when the session is gone
  amount_cents int not null check (amount_cents between 1 and 300000),
  data jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  stripe_checkout_id text unique, stripe_payment_intent text unique, livemode boolean,
  created_at timestamptz not null default now(), paid_at timestamptz
);
create index instructor_payments_instructor on public.instructor_payments (instructor_id);
create index instructor_payments_learner on public.instructor_payments (learner_id);
create table public.instructor_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.instructor_payments(id) on delete restrict,
  amount_cents int not null check (amount_cents > 0), why text not null,
  status text not null default 'waiting' check (status in ('waiting', 'sent', 'failed')),
  stripe_refund_id text unique, error text, tries int not null default 0, claimed_at timestamptz, created_at timestamptz not null default now()
);
create index instructor_refunds_payment on public.instructor_refunds (payment_id);
create index instructor_refunds_waiting on public.instructor_refunds (created_at) where status = 'waiting';
create table public.instructor_orders (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.instructor_threads(id) on delete cascade,
  payment_id uuid not null unique references public.instructor_payments(id) on delete restrict,
  title text not null, price_cents int not null check (price_cents > 0), commission_pct int not null check (commission_pct between 0 and 60),
  minutes int not null, sessions int not null check (sessions between 1 and 100),
  status text not null default 'active' check (status in ('active', 'refunded')), refund_cents int not null default 0, paid_at timestamptz not null default now()
);
create index instructor_orders_thread on public.instructor_orders (thread_id);
create table public.instructor_payouts (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors(id) on delete restrict,
  amount_cents int not null check (amount_cents > 0), sessions int not null, reference text check (length(reference) <= 120), by_admin uuid, at timestamptz not null default now()
);
create index instructor_payouts_instructor on public.instructor_payouts (instructor_id, at desc);

alter table public.instructor_sessions
  add column if not exists demo boolean not null default false,
  add column if not exists order_id uuid references public.instructor_orders(id) on delete cascade,
  add column if not exists payment_id uuid references public.instructor_payments(id) on delete set null,
  add column if not exists price_cents int check (price_cents > 0),
  add column if not exists commission_pct int check (commission_pct between 0 and 60),
  add column if not exists pay_status text check (pay_status in ('awaiting', 'held', 'released', 'paid_out', 'refunded', 'disputed')),
  add column if not exists paid_at timestamptz, add column if not exists released_at timestamptz,
  add column if not exists refund_cents int, add column if not exists problem text check (length(problem) <= 1000),
  add column if not exists payout_id uuid references public.instructor_payouts(id) on delete set null,
  alter column meet_url drop not null;
alter table public.instructor_sessions add constraint instructor_sessions_paid check (pay_status is null or (price_cents is not null and commission_pct is not null)),
  add constraint instructor_sessions_link check (meet_url is not null or demo);
create index instructor_sessions_order on public.instructor_sessions (order_id);
create index instructor_sessions_payment on public.instructor_sessions (payment_id);
create index instructor_sessions_payout on public.instructor_sessions (payout_id);
create index instructor_sessions_held on public.instructor_sessions (starts_at) where pay_status = 'held';
-- what a teacher earned stays theirs when the learner deletes their account (no name, no learner id)
create table public.instructor_earned (
  id uuid primary key, instructor_id uuid not null references public.instructors(id) on delete restrict, title text not null, starts_at timestamptz not null, minutes int not null,
  price_cents int not null, commission_pct int not null, pay_status text not null, paid_at timestamptz, released_at timestamptz, payout_id uuid references public.instructor_payouts(id) on delete set null
);
create index instructor_earned_instructor on public.instructor_earned (instructor_id);
create index instructor_earned_payout on public.instructor_earned (payout_id);

alter table public.instructor_messages drop constraint instructor_messages_kind_check;
alter table public.instructor_messages add constraint instructor_messages_kind_check check (kind in ('text', 'session', 'note', 'system', 'order'));

do $$ declare t text; begin
  foreach t in array array['settings', 'accounts', 'keys', 'attempts', 'signatures', 'requests', 'events', 'mail', 'payments', 'refunds', 'orders', 'payouts', 'earned'] loop
    execute format('alter table public.instructor_%s enable row level security', t); -- no policies: only the functions below
    execute format('revoke all on public.instructor_%s from anon, authenticated', t);
  end loop;
end $$;

alter table public.admin_notifications drop constraint if exists admin_notifications_kind_check;
alter table public.admin_notifications add constraint admin_notifications_kind_check
  check (kind in ('registration', 'purchase', 'cancellation', 'payment_failed', 'suspension', 'premium_grant', 'unusual_activity', 'review', 'instructor'));
alter table public.admin_notification_prefs alter column kinds set default
  array['registration', 'purchase', 'cancellation', 'payment_failed', 'suspension', 'premium_grant', 'unusual_activity', 'review', 'instructor'];
update public.admin_notification_prefs set kinds = kinds || array['instructor'] where not ('instructor' = any (kinds));
-- the list for staff who never saved a choice, and the saving itself, name the kinds too
do $$
declare f regprocedure; d text;
begin
  foreach f in array array['public.admin_notifications_list(int)', 'public.admin_notification_prefs_set(text[])']::regprocedure[] loop
    d := pg_get_functiondef(f);
    if d !~ '''review''' then raise exception 'unexpected definition of %', f; end if;
    if d !~ '''instructor''' then execute replace(d, '''review''', '''review'',''instructor'''); end if;
  end loop;
end $$;

-- 2. small helpers ───────────────────────────────────────────────────────────────────────────────────
create or replace function private.instr_payments_on() returns boolean language sql stable security definer set search_path = '' as $$
  select payments_on_at is not null from public.instructor_settings $$;
/** The day the free month started: published, or payments switched on, whichever came later. Null = no fee runs. */
create or replace function private.instr_fee_from(i public.instructors) returns timestamptz language sql stable security definer set search_path = '' as $$
  select case when i.published_at is null or s.payments_on_at is null then null else greatest(i.published_at, s.payments_on_at) end from public.instructor_settings s $$;
create or replace function private.instr_fee_until(i public.instructors) returns timestamptz language sql stable security definer set search_path = '' as $$
  select greatest(((private.instr_fee_from(i) at time zone 'UTC') + interval '1 month') at time zone 'UTC', i.hosting_paid_until) where private.instr_fee_from(i) is not null $$;
/** The status learners get: a live profile whose monthly fee is more than a week late is hidden. */
create or replace function private.instr_shown(i public.instructors) returns text language sql stable security definer set search_path = '' as $$
  select case when i.status = 'live' and not i.founder and coalesce(now() >= private.instr_fee_until(i) + interval '7 days', false) then 'paused' else i.status end $$;
create or replace function private.instr_share(p_price int, p_pct int) returns int language sql immutable set search_path = '' as $$
  select p_price - round(p_price::numeric * p_pct / 100)::int $$;
create or replace function private.instr_over(p_starts timestamptz, p_minutes int) returns boolean language sql stable set search_path = '' as $$
  select p_starts + make_interval(mins => p_minutes) < now() $$;
create or replace function private.instr_signed(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.instructor_signatures g where g.instructor_id = p_id) $$;
create or replace function private.instr_has_account(p_id uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.instructor_accounts a where a.instructor_id = p_id and a.password_hash is not null) $$;

/** Tells the team: a line in Updates (e-mailed by the server) and the admin bell. Profile changes within 30 minutes are one line. */
create or replace function private.instr_tell(p_instructor uuid, p_kind text, p_note text default null, p_changes jsonb default '[]', p_request uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.instructor_events; merged jsonb; who text;
begin
  if p_kind = 'changed' and p_note is null then
    if jsonb_array_length(p_changes) = 0 then return; end if;
    select * into e from public.instructor_events x where x.instructor_id = p_instructor and x.kind = 'changed' and x.note is null and x.mailed_at is null
       and x.updated_at > now() - interval '30 minutes' order by x.updated_at desc limit 1 for update;
    if e.id is not null then -- first "before", last "after"; a field put back as it was disappears
      select coalesce(jsonb_agg(y.c order by y.n), '[]') into merged from (
        select jsonb_build_object('field', coalesce(n.c->>'field', o.c->>'field'), 'from', coalesce(o.c->'from', n.c->'from'), 'to', coalesce(n.c->'to', o.c->'to')) c, coalesce(o.i, 1000 + n.i) n
          from jsonb_array_elements(e.changes) with ordinality o(c, i) full join jsonb_array_elements(p_changes) with ordinality n(c, i) on n.c->>'field' = o.c->>'field') y
       where y.c->>'from' is distinct from y.c->>'to';
      if jsonb_array_length(merged) = 0 then delete from public.instructor_events where id = e.id;
      else update public.instructor_events set changes = merged, updated_at = now(), read = false where id = e.id; end if;
      return;
    end if;
  end if;
  insert into public.instructor_events (instructor_id, kind, note, changes, request_id) values (p_instructor, p_kind, left(p_note, 2000), p_changes, p_request) returning * into e;
  select name into who from public.instructors where id = p_instructor;
  perform private.admin_notify('instructor', null, 'Instructor: ' || who,
    case p_kind when 'account' then 'Created their account' when 'signed' then 'Signed the agreement' when 'published' then 'Published their profile' when 'changed' then 'Changed their profile'
      when 'hidden' then 'Hid their profile' when 'shown' then 'Showed their profile again' when 'request' then 'Asked for something' when 'sale' then 'Sold a service'
      when 'hosting' then 'Paid the monthly fee' else 'A payment needs a look' end, jsonb_build_object('instructor', p_instructor), 'instr:' || e.id);
end $$;
create or replace function private.instr_mail(p_instructor uuid, p_kind text, p_data jsonb default '{}') returns void language sql security definer set search_path = '' as $$
  insert into public.instructor_mail (instructor_id, kind, data) values (p_instructor, p_kind, p_data) $$;

/** What is left of a paid service: sessions not planned yet and their money. A session cancelled in time gives its part back (pay_status null). */
create or replace function private.instr_left(o public.instructor_orders, out sessions int, out cents int) language sql stable security definer set search_path = '' as $$
  select case when o.status = 'active' then (o.sessions - count(s.id))::int else 0 end, case when o.status = 'active' then (o.price_cents - coalesce(sum(s.price_cents), 0))::int else 0 end
    from public.instructor_sessions s where s.order_id = o.id and s.pay_status is not null $$;
create or replace function private.instr_order(o public.instructor_orders) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'title', o.title, 'price_cents', o.price_cents, 'commission_pct', o.commission_pct, 'minutes', o.minutes, 'sessions', o.sessions, 'left', l.sessions,
    'status', o.status, 'refund_cents', o.refund_cents, 'refundable_cents', l.cents, 'paid_at', o.paid_at) from private.instr_left(o) l $$;
/** A session as one side sees it; learners get the Meet link only once it is paid. */
create or replace function private.instr_session(s public.instructor_sessions, p_side text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', s.id, 'title', s.title, 'starts_at', s.starts_at, 'minutes', s.minutes, 'status', s.status, 'demo', case when s.demo then true end, 'order_id', s.order_id,
    'meet_url', case when p_side = 'learner' and s.pay_status in ('awaiting', 'refunded') then '' else coalesce(s.meet_url, '') end,
    'pay', case when s.pay_status is not null then jsonb_build_object('price_cents', s.price_cents, 'commission_pct', s.commission_pct, 'status', s.pay_status, 'paid_at', s.paid_at,
      'released_at', s.released_at, 'refund_cents', s.refund_cents, 'problem', s.problem) end)) $$;

drop function private.instr_messages(uuid, bigint);
create function private.instr_messages(p_thread uuid, p_after bigint, p_side text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'sender', m.sender, 'kind', m.kind, 'body', m.body, 'flagged', m.flagged, 'created_at', m.created_at,
           'data', case m.kind
             when 'session' then m.data || coalesce((select private.instr_session(s, p_side) - 'id' from public.instructor_sessions s where s.id = (m.data->>'session_id')::uuid), '{}')
             when 'order' then m.data || coalesce((select jsonb_build_object('title', o.title, 'order', private.instr_order(o)) from public.instructor_orders o where o.id = (m.data->>'order_id')::uuid), '{}')
             when 'note' then m.data || coalesce((select jsonb_build_object('title', n.title, 'body', n.body) from public.instructor_notes n where n.id = (m.data->>'note_id')::uuid), '{}')
             else m.data end) order by m.id), '[]'::jsonb)
    from (select * from public.instructor_messages m where m.thread_id = p_thread and m.id > coalesce(p_after, 0) order by m.id desc limit 200) m $$;
create or replace function private.instr_thread_more(p_thread uuid, p_side text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'sessions', coalesce((select jsonb_agg(private.instr_session(s, p_side) order by s.starts_at) from public.instructor_sessions s where s.thread_id = p_thread), '[]'),
    'orders', coalesce((select jsonb_agg(private.instr_order(o) order by o.paid_at) from public.instructor_orders o where o.thread_id = p_thread), '[]')) $$;
/** Adds a card (session, order) to a conversation. */
create or replace function private.instr_card(p_thread uuid, p_sender text, p_kind text, p_body text, p_data jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare mid bigint;
begin
  insert into public.instructor_messages (thread_id, sender, kind, body, data) values (p_thread, p_sender, p_kind, p_body, p_data) returning id into mid;
  update public.instructor_threads set last_message_at = now(), learner_unread = learner_unread + (p_sender = 'instructor')::int, instructor_unread = instructor_unread + (p_sender = 'learner')::int where id = p_thread;
  return mid;
end $$;

create or replace function private.instr_by_hash(p_hash text) returns public.instructors language plpgsql stable security definer set search_path = '' as $$
declare i public.instructors;
begin
  if p_hash !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into i from public.instructors x where x.status <> 'archived'
     and (x.portal_token_hash = p_hash or x.id = (select k.instructor_id from public.instructor_keys k where k.hash = p_hash and k.until > now()));
  return i;
end $$;

create or replace function private.instr_public(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'headline', i.headline, 'photo_path', i.photo_path,
    'years_teaching', i.years_teaching, 'learners_taught', i.learners_taught, 'languages', to_jsonb(i.languages), 'specialties', to_jsonb(i.specialties),
    'levels', to_jsonb(i.levels), 'exams', to_jsonb(i.exams), 'formats', to_jsonb(i.formats), 'country', i.country, 'city', i.city,
    'featured', i.featured, 'highlights', to_jsonb(i.highlights),
    'from_cents', (select min((s->>'price_cents')::int) from jsonb_array_elements(i.services) s where s->>'kind' is distinct from 'recorded' and s->'hidden' is distinct from 'true' and (s->>'price_cents')::int > 0),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'reviews', (select count(*) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id)) $$;

create or replace function private.instr_reviews(p_id uuid, p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'), 'rating', r.rating, 'body', r.body, 'created_at', r.created_at, 'me', r.learner_id is not distinct from p_me) order by r.created_at desc), '[]')
    from (select * from public.instructor_reviews r where r.instructor_id = p_id and not r.hidden order by r.created_at desc limit 20) r join public.profiles p on p.id = r.learner_id $$;
/** Everything on the profile page except what depends on who is looking. */
create or replace function private.instr_full(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.instr_public(i) || jsonb_build_object('bio', i.bio, 'teaching_style', i.teaching_style, 'availability', i.availability, 'intro_video_url', i.intro_video_url,
    'qualifications', i.qualifications, 'results', i.results, 'timezone', i.timezone, 'gallery', i.gallery, 'sections', i.sections, 'shared_reviews', i.shared_reviews, 'hours', i.hours,
    'services', coalesce((select jsonb_agg(s order by n) from jsonb_array_elements(i.services) with ordinality x(s, n) where s->'hidden' is distinct from 'true'), '[]')) $$;
create or replace function private.instr_busy(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('starts_at', s.starts_at, 'minutes', s.minutes)), '[]') from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id
   where t.instructor_id = p_id and s.status = 'scheduled' and s.starts_at > now() - interval '1 day' and s.starts_at < now() + interval '20 days' $$;
/** A session that took place and wasn't refunded or reported: what a review needs. */
create or replace function private.instr_met(p_instructor uuid, p_learner uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.instructor_threads t join public.instructor_sessions s on s.thread_id = t.id where t.instructor_id = p_instructor and t.learner_id = p_learner
    and s.status <> 'cancelled' and not s.demo and private.instr_over(s.starts_at, s.minutes) and (s.pay_status is null or s.pay_status in ('released', 'paid_out'))) $$;

-- 3. learners ────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.instructors_list() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'live', coalesce((select jsonb_agg(private.instr_public(i) || jsonb_build_object('preview', i.status = 'draft') order by i.featured desc, i.published_at nulls last, i.name)
                        from public.instructors i where private.instr_shown(i) = 'live' or (i.status = 'draft' and private.instr_staff())), '[]'::jsonb),
    'interested', exists (select 1 from public.instructor_interest x where x.user_id = auth.uid()),
    'unread', coalesce((select sum(t.learner_unread) from public.instructor_threads t where t.learner_id = auth.uid()), 0)) $$;

create or replace function public.instructor_get(p_slug text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid(); i public.instructors; tid uuid; shown text; d public.instructor_sessions; pay boolean := private.instr_payments_on();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into i from public.instructors where slug = lower(p_slug) and status <> 'archived';
  if i.id is null then return null; end if;
  shown := private.instr_shown(i);
  select t.id into tid from public.instructor_threads t where t.instructor_id = i.id and t.learner_id = uid;
  -- a hidden profile stays readable only for a learner who already knows this teacher
  if not (shown = 'live' or (shown = 'paused' and tid is not null) or (shown = 'draft' and private.instr_staff())) then return null; end if;
  select * into d from public.instructor_sessions s where s.thread_id = tid and s.demo and s.status <> 'cancelled' limit 1;
  return private.instr_full(i) || jsonb_build_object('status', shown, 'preview', i.status = 'draft', 'my_thread', tid, 'can_review', private.instr_met(i.id, uid),
    'review_list', private.instr_reviews(i.id, uid), 'can_buy', pay and shown = 'live' and private.instr_signed(i.id),
    'my_demo', case when d.id is not null then jsonb_build_object('starts_at', d.starts_at, 'confirmed', d.meet_url is not null, 'over', private.instr_over(d.starts_at, d.minutes)) end)
    || case when pay and shown = 'live' and d.id is null then jsonb_build_object('busy', private.instr_busy(i.id)) else '{}' end;
end $$;

/** The learner's conversation with an instructor, opened if needed. */
create or replace function private.instr_reach(p_instructor uuid, p_user uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.instructors; tid uuid;
begin
  if p_user is null or private.account_blocked(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('instr_reach:' || p_instructor || p_user, 0));
  select id into tid from public.instructor_threads where instructor_id = p_instructor and learner_id = p_user;
  if tid is not null then return tid; end if;
  select * into i from public.instructors where id = p_instructor;
  if i.id is null or not (private.instr_shown(i) = 'live' or (i.status = 'draft' and private.instr_staff())) then raise exception 'not_available' using errcode = '22023'; end if;
  if (select count(*) from public.instructor_threads where learner_id = p_user and created_at > now() - interval '1 day') >= 5 then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.instructor_threads (instructor_id, learner_id) values (i.id, p_user) returning id into tid;
  insert into public.instructor_messages (thread_id, sender, kind, body) values (tid, 'system', 'system', 'connected');
  return tid;
end $$;
create or replace function public.instructor_connect(p_instructor uuid, p_body text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tid uuid;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  tid := private.instr_reach(p_instructor, uid);
  return jsonb_build_object('thread', tid, 'message', private.instr_post(tid, 'learner', p_body));
end $$;

create or replace function public.learner_threads() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'status', t.status, 'unread', t.learner_unread, 'last_message_at', t.last_message_at,
           'instructor', jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'photo_path', i.photo_path, 'headline', i.headline, 'status', i.status),
           'last', (select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 140)) from public.instructor_messages m where m.thread_id = t.id and m.kind <> 'system' order by m.id desc limit 1),
           'next_session', (select private.instr_session(s, 'learner') from public.instructor_sessions s where s.thread_id = t.id and s.status = 'scheduled' and not private.instr_over(s.starts_at, s.minutes)
                     order by s.starts_at limit 1)) order by t.last_message_at desc), '[]'::jsonb)
    from public.instructor_threads t join public.instructors i on i.id = t.instructor_id where t.learner_id = auth.uid() $$;
create or replace function public.learner_thread(p_thread uuid, p_after bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); t public.instructor_threads; i public.instructors;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into t from public.instructor_threads where id = p_thread and learner_id = uid;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into i from public.instructors where id = t.instructor_id;
  if t.learner_unread > 0 then update public.instructor_threads set learner_unread = 0 where id = t.id; end if;
  return jsonb_build_object('id', t.id, 'status', t.status,
    'instructor', jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'photo_path', i.photo_path, 'headline', i.headline, 'status', i.status),
    'messages', private.instr_messages(t.id, p_after, 'learner'),
    'notes', case when coalesce(p_after, 0) = 0 then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'created_at', n.created_at)
                        order by n.created_at desc) from public.instructor_notes n where n.thread_id = t.id), '[]'::jsonb) end) || private.instr_thread_more(t.id, 'learner');
end $$;
create or replace function public.instructor_review_save(p_instructor uuid, p_rating integer, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'validation' using errcode = '22023'; end if;
  if not private.instr_met(p_instructor, uid) then raise exception 'no_session' using errcode = '22023'; end if;
  insert into public.instructor_reviews (instructor_id, learner_id, rating, body)
  values (p_instructor, uid, p_rating, nullif(private.contact_scan(left(btrim(coalesce(p_body, '')), 1000))->>'text', ''))
  on conflict (instructor_id, learner_id) do update set rating = excluded.rating, body = excluded.body, updated_at = now();
end $$;

-- 4. sessions: the one place a session changes state (who, when, and where the money goes) ───────────
create or replace function private.instr_refund(p_payment uuid, p_cents int, p_why text) returns void language plpgsql security definer set search_path = '' as $$
declare p public.instructor_payments;
begin
  if p_cents <= 0 then return; end if;
  select * into p from public.instructor_payments where id = p_payment for update;
  if p.id is null or p.status <> 'paid' then raise exception 'bad_state' using errcode = '22023'; end if;
  -- whatever goes wrong elsewhere, a payment never gives back more than was paid
  if p_cents + coalesce((select sum(r.amount_cents) from public.instructor_refunds r where r.payment_id = p.id and r.status <> 'failed'), 0) > p.amount_cents then
    raise exception 'bad_state' using errcode = '22023', detail = 'more than was paid';
  end if;
  insert into public.instructor_refunds (payment_id, amount_cents, why) values (p.id, p_cents, p_why);
end $$;

create or replace function private.instr_act(p_session uuid, p_action text, p_by text, p_detail text) returns void language plpgsql security definer set search_path = '' as $$
declare s public.instructor_sessions; o public.instructor_orders; past boolean; meet text;
begin
  select * into s from public.instructor_sessions where id = p_session for update;
  if s.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  past := private.instr_over(s.starts_at, s.minutes);
  if p_action in ('cancel', 'accept', 'report') then -- the other side sees that something changed (undone with the rest if the step is refused)
    update public.instructor_threads set last_message_at = now(), learner_unread = learner_unread + (p_by = 'instructor')::int, instructor_unread = instructor_unread + (p_by = 'learner')::int where id = s.thread_id;
  end if;
  if s.pay_status is null then -- a free demo call, or a session made while payments were off
    if s.status = 'scheduled' and p_action = 'accept' and p_by = 'instructor' and s.demo and not past then
      meet := private.instr_meet(p_detail);
      update public.instructor_sessions set meet_url = meet where id = s.id;
    elsif s.status = 'scheduled' and p_action = 'cancel' and not past then update public.instructor_sessions set status = 'cancelled' where id = s.id;
    elsif s.status = 'scheduled' and p_action = 'done' and p_by = 'instructor' and past then update public.instructor_sessions set status = 'done' where id = s.id;
    else raise exception 'bad_state' using errcode = '22023'; end if;
    return;
  end if;
  if p_action = 'cancel' and s.status = 'scheduled' and not past and s.pay_status = 'awaiting' then
    update public.instructor_sessions set status = 'cancelled' where id = s.id;
  elsif p_action = 'cancel' and s.status = 'scheduled' and not past and s.pay_status = 'held' then
    if p_by = 'instructor' or s.starts_at - now() >= interval '24 hours' then
      select * into o from public.instructor_orders where id = s.order_id and status = 'active' for update;
      if o.id is not null then -- back to the service: planned again, or refunded when the learner stops it
        update public.instructor_sessions set status = 'cancelled', pay_status = null where id = s.id;
      else
        perform private.instr_refund(coalesce(s.payment_id, (select payment_id from public.instructor_orders where id = s.order_id)), s.price_cents, 'cancelled by the ' || p_by);
        update public.instructor_sessions set status = 'cancelled', pay_status = 'refunded', refund_cents = price_cents where id = s.id;
      end if;
    else -- less than 24 hours before: the teacher kept the time free and is paid
      update public.instructor_sessions set status = 'cancelled', pay_status = 'released', released_at = now() where id = s.id;
    end if;
  elsif p_action = 'done' and p_by = 'instructor' and s.pay_status = 'held' and past then
    update public.instructor_sessions set status = 'done' where id = s.id; -- the money still waits for the learner, or 48 hours
  elsif p_action = 'confirm' and p_by = 'learner' and s.pay_status = 'held' and past then
    update public.instructor_sessions set status = 'done', pay_status = 'released', released_at = now() where id = s.id;
  elsif p_action = 'report' and p_by = 'learner' and s.pay_status = 'held' and past then
    update public.instructor_sessions set pay_status = 'disputed', problem = nullif(left(btrim(coalesce(p_detail, '')), 1000), '') where id = s.id;
    perform private.instr_tell((select instructor_id from public.instructor_threads where id = s.thread_id), 'money', 'A learner reported a problem with “' || s.title || '”. The money is on hold: open Payments to settle it.');
  else raise exception 'bad_state' using errcode = '22023'; end if;
end $$;
create or replace function private.instr_meet(p text) returns text language plpgsql immutable set search_path = '' as $$
declare m text := regexp_replace(regexp_replace(lower(btrim(coalesce(p, ''))), '\?.*$', ''), '^(https?://)?(meet\.google\.com/)?', 'https://meet.google.com/');
begin
  m := regexp_replace(m, '/$', '');
  if m !~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$' then raise exception 'bad_meet' using errcode = '22023'; end if;
  return m;
end $$;

/** Learner: cancel | confirm | report a session. */
create or replace function public.learner_session_act(p_session uuid, p_action text, p_detail text) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_action not in ('cancel', 'confirm', 'report') then raise exception 'validation' using errcode = '22023'; end if;
  if not exists (select 1 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where s.id = p_session and t.learner_id = uid) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  perform private.instr_act(p_session, p_action, 'learner', p_detail);
end $$;
/** Learner: stop a service; everything not planned yet goes back to their card. */
create or replace function public.learner_order_stop(p_order uuid) returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); o public.instructor_orders; l record;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select x.* into o from public.instructor_orders x join public.instructor_threads t on t.id = x.thread_id where x.id = p_order and t.learner_id = uid for update of x;
  if o.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into l from private.instr_left(o);
  if l.cents <= 0 then raise exception 'bad_state' using errcode = '22023'; end if;
  perform private.instr_refund(o.payment_id, l.cents, 'service stopped by the learner');
  update public.instructor_orders set status = 'refunded', refund_cents = l.cents where id = o.id;
end $$;

-- 5. demo calls and paying (service role: the server checked the open times, and talks to Stripe) ─────
create or replace function public.instructor_open_times(p_instructor uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('hours', i.hours, 'timezone', i.timezone, 'busy', private.instr_busy(i.id)) from public.instructors i where i.id = p_instructor $$;
create or replace function public.instructor_demo_book(p_user uuid, p_instructor uuid, p_starts timestamptz) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors; tid uuid; sid uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('instr_time:' || p_instructor, 0));
  select * into i from public.instructors where id = p_instructor;
  if i.id is null or private.instr_shown(i) <> 'live' or not private.instr_payments_on() then raise exception 'not_available' using errcode = '22023'; end if;
  if exists (select 1 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and t.learner_id = p_user and s.demo and s.status <> 'cancelled') then
    raise exception 'demo_used' using errcode = '22023';
  end if;
  if p_starts < now() + interval '11 hours' or exists (select 1 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.status = 'scheduled'
      and s.starts_at < p_starts + interval '15 minutes' and s.starts_at + make_interval(mins => s.minutes) > p_starts) then
    raise exception 'slot_taken' using errcode = '22023';
  end if;
  tid := private.instr_reach(i.id, p_user);
  if (select status from public.instructor_threads where id = tid) <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
  insert into public.instructor_sessions (thread_id, title, starts_at, minutes, demo) values (tid, 'Demo', p_starts, 15, true) returning id into sid;
  perform private.instr_card(tid, 'learner', 'session', 'Demo', jsonb_build_object('session_id', sid));
  return jsonb_build_object('thread', tid);
end $$;

/** Opens a payment: the price comes from the profile or the session, never from the browser; the commission is fixed here. */
create or replace function public.instructor_pay_start(p_kind text, p_user uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors; v jsonb; s public.instructor_sessions; t public.instructor_threads; pay public.instructor_payments; pct int;
begin
  if not private.instr_payments_on() then raise exception 'not_available' using errcode = '22023'; end if;
  select commission_pct into pct from public.instructor_settings;
  if p_kind <> 'hosting' then
    if p_user is null or private.account_blocked(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
    if (select count(*) from public.instructor_payments where learner_id = p_user and created_at > now() - interval '1 hour') >= 20 then raise exception 'rate_limited' using errcode = '54000'; end if;
  end if;
  if p_kind = 'order' then
    select * into i from public.instructors where id = (p->>'instructor')::uuid;
    if i.id is null or private.instr_shown(i) <> 'live' or not private.instr_signed(i.id) then raise exception 'not_available' using errcode = '22023'; end if;
    if exists (select 1 from public.instructor_threads where instructor_id = i.id and learner_id = p_user and status <> 'open') then raise exception 'closed' using errcode = '22023'; end if;
    select x into v from jsonb_array_elements(i.services) x where x->>'title' = p->>'title' and x->>'kind' is distinct from 'recorded' and x->'hidden' is distinct from 'true'
     order by x->>'price_cents' = p->>'price_cents' desc limit 1;
    if v is null then raise exception 'not_available' using errcode = '22023'; end if;
    if (v->>'price_cents')::int is distinct from (p->>'price_cents')::int then raise exception 'price_changed' using errcode = '22023'; end if;
    insert into public.instructor_payments (kind, instructor_id, learner_id, amount_cents, data) values ('order', i.id, p_user, (v->>'price_cents')::int,
      jsonb_build_object('title', v->>'title', 'minutes', (v->>'minutes')::int, 'sessions', greatest(1, coalesce((v->>'sessions')::int, 1)), 'commission_pct', coalesce(i.commission_pct, pct))) returning * into pay;
  elsif p_kind = 'session' then
    select x.* into s from public.instructor_sessions x join public.instructor_threads y on y.id = x.thread_id where x.id = (p->>'session')::uuid and y.learner_id = p_user;
    if s.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    if s.pay_status is distinct from 'awaiting' or s.status <> 'scheduled' then raise exception 'bad_state' using errcode = '22023'; end if;
    if private.instr_over(s.starts_at, s.minutes) then raise exception 'bad_time' using errcode = '22023'; end if;
    select * into t from public.instructor_threads where id = s.thread_id;
    if t.status <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
    select * into i from public.instructors where id = t.instructor_id;
    insert into public.instructor_payments (kind, instructor_id, learner_id, session_id, amount_cents, data) values ('session', i.id, p_user, s.id, s.price_cents, jsonb_build_object('title', s.title)) returning * into pay;
  elsif p_kind = 'hosting' then
    i := private.instr_by_hash(p->>'hash');
    if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    if i.founder or private.instr_fee_from(i) is null then raise exception 'bad_state' using errcode = '22023'; end if;
    insert into public.instructor_payments (kind, instructor_id, amount_cents, data) values ('hosting', i.id, 1900, '{}') returning * into pay;
  else raise exception 'validation' using errcode = '22023'; end if;
  return jsonb_build_object('id', pay.id, 'amount', pay.amount_cents, 'title', pay.data->>'title', 'instructor', i.name, 'slug', i.slug, 'email', i.email, 'thread', s.thread_id);
end $$;
create or replace function public.instructor_pay_opened(p_id uuid, p_checkout text, p_livemode boolean) returns void language sql security definer set search_path = '' as $$
  update public.instructor_payments set stripe_checkout_id = p_checkout, livemode = p_livemode where id = p_id and stripe_checkout_id is null $$;

/** Stripe says it is paid (webhook or the return page, any number of times). Applies it once; what can't be applied is refunded. */
create or replace function public.instructor_pay_done(p_id uuid, p_checkout text, p_intent text, p_amount int, p_currency text, p_livemode boolean) returns jsonb language plpgsql security definer set search_path = '' as $$
declare pay public.instructor_payments; i public.instructors; t public.instructor_threads; s public.instructor_sessions; o public.instructor_orders; who text; fresh boolean := false; due timestamptz; price text;
begin
  select * into pay from public.instructor_payments where id = p_id for update;
  if pay.id is null then raise exception 'instructor_payment_not_found'; end if;
  if pay.stripe_checkout_id is distinct from p_checkout then
    if pay.stripe_checkout_id is not null then raise exception 'instructor_payment_mismatch'; end if; -- the webhook can win the race with instructor_pay_opened
  end if;
  if p_amount <> pay.amount_cents or lower(p_currency) <> 'cad' or p_intent is null then raise exception 'instructor_payment_mismatch'; end if;
  select * into i from public.instructors where id = pay.instructor_id for update;
  if pay.status <> 'paid' then
    fresh := true;
    update public.instructor_payments set status = 'paid', paid_at = now(), stripe_checkout_id = p_checkout, stripe_payment_intent = p_intent, livemode = p_livemode where id = pay.id returning * into pay;
    price := '$' || trim(to_char(pay.amount_cents / 100.0, 'FM999990.00'));
    if pay.kind = 'hosting' then
      due := private.instr_fee_until(i);
      due := ((greatest(due, now()) at time zone 'UTC') + interval '1 month') at time zone 'UTC';
      update public.instructors set hosting_paid_until = due where id = i.id;
      perform private.instr_tell(i.id, 'hosting', 'Paid until ' || to_char(due, 'FMDD Month YYYY') || '.');
    elsif pay.learner_id is null then perform private.instr_refund(pay.id, pay.amount_cents, 'account deleted');
    else
      select private.lb_name(display_name) into who from public.profiles where id = pay.learner_id;
      who := coalesce(who, 'A learner');
      if pay.kind = 'order' then
        select * into t from public.instructor_threads where instructor_id = i.id and learner_id = pay.learner_id;
        if t.id is null then
          insert into public.instructor_threads (instructor_id, learner_id) values (i.id, pay.learner_id) returning * into t;
          insert into public.instructor_messages (thread_id, sender, kind, body) values (t.id, 'system', 'system', 'connected');
        end if;
        if t.status <> 'open' or i.status = 'archived' then perform private.instr_refund(pay.id, pay.amount_cents, 'the instructor left');
        else
          insert into public.instructor_orders (thread_id, payment_id, title, price_cents, commission_pct, minutes, sessions)
          values (t.id, pay.id, pay.data->>'title', pay.amount_cents, (pay.data->>'commission_pct')::int, (pay.data->>'minutes')::int, (pay.data->>'sessions')::int) returning * into o;
          perform private.instr_card(t.id, 'learner', 'order', o.title, jsonb_build_object('order_id', o.id));
          perform private.instr_tell(i.id, 'sale', who || ' paid ' || price || ' for “' || o.title || '”.');
          perform private.instr_mail(i.id, 'sold', jsonb_build_object('service', o.title, 'learner', who, 'price', o.price_cents, 'share', private.instr_share(o.price_cents, o.commission_pct)));
        end if;
      else
        select * into s from public.instructor_sessions where id = pay.session_id for update;
        if s.id is null or s.pay_status is distinct from 'awaiting' or s.status <> 'scheduled' then -- cancelled meanwhile, or paid twice in two windows
          perform private.instr_refund(pay.id, pay.amount_cents, 'the session was no longer open');
        else
          update public.instructor_sessions set pay_status = 'held', paid_at = now(), payment_id = pay.id where id = s.id;
          update public.instructor_threads set last_message_at = now(), instructor_unread = instructor_unread + 1 where id = s.thread_id;
          perform private.instr_tell(i.id, 'sale', who || ' paid ' || price || ' for “' || s.title || '”.');
        end if;
      end if;
    end if;
  elsif pay.stripe_payment_intent is distinct from p_intent then raise exception 'instructor_payment_mismatch'; end if;
  return jsonb_build_object('fresh', fresh, 'kind', pay.kind, 'learner', pay.learner_id, 'thread',
    (select x.id from public.instructor_threads x where x.instructor_id = pay.instructor_id and x.learner_id = pay.learner_id));
end $$;

create or replace function public.instructor_refunds_claim(p_limit int default 20) returns jsonb language sql security definer set search_path = '' as $$
  with c as (select r.id from public.instructor_refunds r where r.status = 'waiting' and (r.claimed_at is null or r.claimed_at < now() - interval '2 minutes') order by r.created_at limit p_limit for update skip locked),
  u as (update public.instructor_refunds r set claimed_at = now(), tries = tries + 1 from c where r.id = c.id returning r.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'amount', u.amount_cents, 'intent', p.stripe_payment_intent, 'livemode', p.livemode)), '[]') from u join public.instructor_payments p on p.id = u.payment_id $$;
/** What Stripe said about a refund. Unknown refunds (made in Stripe's own dashboard) are kept and the team is told. False = not one of ours. */
create or replace function public.instructor_refund_seen(p_intent text, p_refund text, p_amount int, p_status text, p_ours uuid, p_error text default null) returns boolean language plpgsql security definer set search_path = '' as $$
declare pay public.instructor_payments; r public.instructor_refunds; bad boolean := p_status in ('failed', 'canceled');
begin
  select * into pay from public.instructor_payments where stripe_payment_intent = p_intent;
  if pay.id is null then return false; end if;
  select * into r from public.instructor_refunds where (stripe_refund_id = p_refund or id = p_ours) and payment_id = pay.id for update;
  if r.id is null then
    if bad or p_refund is null then return true; end if;
    insert into public.instructor_refunds (payment_id, amount_cents, why, status, stripe_refund_id) values (pay.id, p_amount, 'made in Stripe', 'sent', p_refund) on conflict (stripe_refund_id) do nothing;
    if found then perform private.instr_tell(pay.instructor_id, 'money', 'Someone refunded $' || to_char(p_amount / 100.0, 'FM999990.00') || ' directly in Stripe. The sessions here were not changed: check them in Payments.'); end if;
    return true;
  end if;
  if r.status = 'failed' and not bad and r.stripe_refund_id is not null then return true; end if; -- a late "pending" never hides a failure
  update public.instructor_refunds set stripe_refund_id = coalesce(p_refund, stripe_refund_id), status = case when bad then 'failed' else 'sent' end, error = left(p_error, 300) where id = r.id;
  if bad and r.status <> 'failed' then
    perform private.instr_tell(pay.instructor_id, 'money', 'A refund of $' || to_char(r.amount_cents / 100.0, 'FM999990.00') || ' did not reach the learner' || coalesce(' (' || left(p_error, 200) || ')', '') || '. Refund it by hand in Stripe.');
  end if;
  return true;
end $$;
/** A bank dispute on one of these payments: money not yet paid to the teacher goes on hold. */
create or replace function public.instructor_dispute_seen(p_intent text, p_status text, p_new boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare pay public.instructor_payments;
begin
  select * into pay from public.instructor_payments where stripe_payment_intent = p_intent;
  if pay.id is null then return false; end if;
  if p_status not in ('won', 'warning_closed') then
    update public.instructor_sessions s set pay_status = 'disputed', problem = 'The learner’s bank is disputing this payment.'
     where s.pay_status in ('held', 'released') and (s.payment_id = pay.id or s.order_id in (select id from public.instructor_orders where payment_id = pay.id));
  end if;
  if p_new or p_status in ('won', 'lost') then
    perform private.instr_tell(pay.instructor_id, 'money', 'Bank dispute on a $' || to_char(pay.amount_cents / 100.0, 'FM999990.00') || ' payment (' || p_status || '). Answer it in Stripe, then settle the sessions in Payments.');
  end if;
  return true;
end $$;
create or replace function public.instructor_pay_expired(p_checkout text) returns void language sql security definer set search_path = '' as $$
  update public.instructor_payments set status = 'expired' where stripe_checkout_id = p_checkout and status = 'pending' $$;

/** A learner's account is being deleted: sessions still to come are refunded, what the teacher earned is kept without the learner. */
create or replace function private.instr_thread_gone() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.instructor_orders; s public.instructor_sessions; l record;
begin
  for o in select * from public.instructor_orders where thread_id = old.id and status = 'active' loop
    select * into l from private.instr_left(o);
    perform private.instr_refund(o.payment_id, l.cents, 'account deleted');
  end loop;
  for s in select * from public.instructor_sessions where thread_id = old.id and pay_status in ('held', 'released', 'paid_out', 'disputed') loop
    if s.pay_status = 'held' and not private.instr_over(s.starts_at, s.minutes) then
      perform private.instr_refund(coalesce(s.payment_id, (select payment_id from public.instructor_orders where id = s.order_id)), s.price_cents, 'account deleted');
    else
      insert into public.instructor_earned (id, instructor_id, title, starts_at, minutes, price_cents, commission_pct, pay_status, paid_at, released_at, payout_id)
      values (s.id, old.instructor_id, s.title, s.starts_at, s.minutes, s.price_cents, s.commission_pct, case s.pay_status when 'held' then 'released' else s.pay_status end, s.paid_at, coalesce(s.released_at, now()), s.payout_id);
    end if;
  end loop;
  return old;
end $$;
create trigger instructor_thread_gone before delete on public.instructor_threads for each row execute function private.instr_thread_gone();

-- 6. the teacher's account (service role; passwords are hashed by the server, tokens and keys arrive as sha256) ───
/** True = go ahead. Counts tries per e-mail / account and per network. */
create or replace function public.teacher_try(p_what text, p_who text, p_max int, p_minutes int) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('teacher_try:' || p_what || p_who, 0));
  if (select count(*) from public.instructor_attempts where what = p_what and who = p_who and at > now() - make_interval(mins => p_minutes)) >= p_max then return false; end if;
  insert into public.instructor_attempts (what, who) values (p_what, p_who);
  return true;
end $$;
create or replace function private.teacher_link(p_kind text, p_token text) returns public.instructors language sql stable security definer set search_path = '' as $$
  select i.* from public.instructors i join public.instructor_accounts a on a.instructor_id = i.id where i.status <> 'archived'
     and ((p_kind = 'i' and a.invite_hash = p_token and a.invite_until > now()) or (p_kind = 'r' and a.reset_hash = p_token and a.reset_until > now())) $$;
create or replace function public.teacher_peek(p_kind text, p_token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare i public.instructors;
begin
  select * into i from private.teacher_link(p_kind, p_token);
  if i.id is null then raise exception 'link_expired' using errcode = '22023'; end if;
  return jsonb_build_object('name', i.name, 'email', coalesce(i.email, ''));
end $$;
/** Opens the account or sets a new password, and signs in. The link works once; every other device is signed out. */
create or replace function public.teacher_password(p_kind text, p_token text, p_password text, p_key text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors; a public.instructor_accounts;
begin
  select * into i from private.teacher_link(p_kind, p_token);
  if i.id is null then raise exception 'link_expired' using errcode = '22023'; end if;
  select * into a from public.instructor_accounts where instructor_id = i.id for update;
  if (p_kind = 'i' and a.invite_hash is distinct from p_token) or (p_kind <> 'i' and a.reset_hash is distinct from p_token) then raise exception 'link_expired' using errcode = '22023'; end if; -- used in another window a moment ago
  if length(coalesce(p_password, '')) < 40 then raise exception 'validation' using errcode = '22023'; end if;
  update public.instructor_accounts set password_hash = p_password, invite_hash = null, invite_until = null, reset_hash = null, reset_until = null, last_sign_in = now() where instructor_id = i.id;
  delete from public.instructor_keys where instructor_id = i.id;
  update public.instructors set portal_token_hash = null where id = i.id; -- the old private link stops working once there is a password
  insert into public.instructor_keys (hash, instructor_id) values (p_key, i.id);
  if a.password_hash is null then perform private.instr_tell(i.id, 'account'); end if;
end $$;
create or replace function public.teacher_credentials(p_email text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'name', i.name, 'email', i.email, 'locale', i.locale, 'password', a.password_hash) from public.instructors i join public.instructor_accounts a on a.instructor_id = i.id
   where lower(i.email) = lower(btrim(p_email)) and i.status <> 'archived' and a.password_hash is not null order by i.created_at limit 1 $$;
create or replace function public.teacher_signed_in(p_id uuid, p_key text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.instructor_keys (hash, instructor_id) values (p_key, p_id);
  update public.instructor_accounts set last_sign_in = now() where instructor_id = p_id;
  delete from public.instructor_keys k where k.instructor_id = p_id and (k.until < now() or k.hash not in (select hash from public.instructor_keys where instructor_id = p_id order by created_at desc limit 8));
end $$;
create or replace function public.teacher_sign_out(p_hash text) returns void language sql security definer set search_path = '' as $$ delete from public.instructor_keys where hash = p_hash $$;
create or replace function public.teacher_reset(p_id uuid, p_token text) returns void language sql security definer set search_path = '' as $$
  update public.instructor_accounts set reset_hash = p_token, reset_until = now() + interval '1 hour' where instructor_id = p_id and password_hash is not null $$;

/** Everything the teacher edits, as stored. */
create or replace function private.teacher_profile(i public.instructors) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('name', i.name, 'headline', i.headline, 'photo_path', i.photo_path, 'bio', i.bio, 'teaching_style', i.teaching_style, 'years_teaching', i.years_teaching, 'learners_taught', i.learners_taught,
    'country', i.country, 'city', i.city, 'timezone', i.timezone, 'intro_video_url', i.intro_video_url, 'languages', to_jsonb(i.languages), 'specialties', to_jsonb(i.specialties), 'levels', to_jsonb(i.levels),
    'exams', to_jsonb(i.exams), 'formats', to_jsonb(i.formats), 'highlights', to_jsonb(i.highlights), 'qualifications', i.qualifications, 'results', i.results, 'gallery', i.gallery, 'sections', i.sections,
    'shared_reviews', i.shared_reviews, 'students_agreed', i.students_agreed, 'services', i.services, 'hours', i.hours, 'availability', i.availability) $$;
/** What both the teacher's dashboard and the team's page need to know about the account. */
create or replace function private.teacher_state(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('invited_at', a.invited_at, 'has_account', a.password_hash is not null, 'last_sign_in', a.last_sign_in, 'held', i.held, 'founder', i.founder,
    'published_at', i.published_at, 'fee_from', private.instr_fee_from(i), 'hosting_paid_until', i.hosting_paid_until,
    'signature', (select jsonb_build_object('name', g.name, 'version', g.version, 'at', g.at) from public.instructor_signatures g where g.instructor_id = i.id order by g.id desc limit 1),
    'payout', case when a.payout_details is not null then jsonb_build_object('method', a.payout_method, 'details', a.payout_details) end,
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'instructor_id', p.instructor_id, 'amount_cents', p.amount_cents, 'at', p.at, 'reference', p.reference, 'sessions', p.sessions) order by p.at desc)
       from public.instructor_payouts p where p.instructor_id = i.id), '[]'))
    from (select 1) one left join public.instructor_accounts a on a.instructor_id = i.id $$;
create or replace function public.teacher_load(p_hash text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare i public.instructors := private.instr_by_hash(p_hash);
begin
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return private.teacher_state(i) || jsonb_build_object('id', i.id, 'slug', i.slug, 'email', i.email, 'status', i.status, 'seen', i.updated_at, 'locale', i.locale, 'profile', private.teacher_profile(i),
    'base', private.instr_public(i), 'review_list', private.instr_reviews(i.id, null), 'founders', (select count(*) from public.instructors where founder),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'created_at', r.created_at, 'done', r.done, 'answer', r.answer) order by r.created_at desc) from public.instructor_requests r where r.instructor_id = i.id), '[]'));
end $$;
/** The teacher's row, locked; "conflict" when it changed since the server read and judged it. */
create or replace function private.teacher_lock(p_hash text, p_seen timestamptz) returns public.instructors language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.instr_by_hash(p_hash);
begin
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into i from public.instructors where id = i.id for update;
  if p_seen is not null and i.updated_at is distinct from p_seen then raise exception 'conflict' using errcode = '40001'; end if;
  return i;
end $$;
create or replace function public.teacher_save(p_hash text, p_seen timestamptz, p jsonb, p_changes jsonb, p_locale text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, p_seen); path text;
begin
  -- pictures: only their own uploads, or what is already on the profile
  for path in select p->>'photo_path' union all select g->>'path' from jsonb_array_elements(p->'gallery') g loop
    if path is not null and path !~ ('^photos/t/' || i.id || '/[A-Za-z0-9-]{8,60}\.(jpg|png|webp)$') and path is distinct from i.photo_path
       and not exists (select 1 from jsonb_array_elements(i.gallery) g where g->>'path' = path) then raise exception 'profile_problem' using errcode = '22023'; end if;
  end loop;
  update public.instructors set name = p->>'name', headline = p->>'headline', photo_path = p->>'photo_path', bio = p->>'bio', teaching_style = p->>'teaching_style', years_teaching = (p->>'years_teaching')::int,
    learners_taught = (p->>'learners_taught')::int, country = p->>'country', city = p->>'city', timezone = p->>'timezone', intro_video_url = p->>'intro_video_url', languages = private.text_arr(p->'languages', 14, 60),
    specialties = private.text_arr(p->'specialties', 14, 60), levels = private.text_arr(p->'levels', 14, 60), exams = private.text_arr(p->'exams', 14, 60), formats = private.text_arr(p->'formats', 14, 60),
    highlights = private.text_arr(p->'highlights', 6, 60), qualifications = p->'qualifications', results = p->'results', gallery = p->'gallery', sections = p->'sections', shared_reviews = p->'shared_reviews',
    students_agreed = (p->>'students_agreed')::boolean, services = p->'services', hours = p->'hours', availability = p->>'availability', locale = coalesce(p_locale, locale), updated_at = clock_timestamp() where id = i.id;
  if i.published_at is not null then perform private.instr_tell(i.id, 'changed', null, p_changes); end if;
end $$;
create or replace function public.teacher_sign(p_hash text, p_name text, p_version text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, null); g public.instructor_signatures;
begin
  insert into public.instructor_signatures (instructor_id, name, version) values (i.id, p_name, p_version) returning * into g;
  perform private.instr_mail(i.id, 'signed', jsonb_build_object('signed', g.name, 'version', g.version, 'at', g.at));
  perform private.instr_tell(i.id, 'signed', 'Signed as “' || g.name || '”, version ' || g.version || '.');
end $$;
/** The only way onto the learners' list. The first five to publish are founders. Returns true the first time. */
create or replace function private.instr_go_live(p_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare i public.instructors;
begin
  perform pg_advisory_xact_lock(hashtextextended('instr_go_live', 0)); -- two teachers can't both be the fifth
  select * into i from public.instructors where id = p_id for update;
  if i.photo_path is null or i.headline is null or i.bio is null or i.years_teaching is null then raise exception 'incomplete' using errcode = '22023'; end if;
  update public.instructors set status = 'live', updated_at = clock_timestamp(), published_at = coalesce(published_at, now()),
    founder = case when i.published_at is null then (select count(*) from public.instructors where founder) < 5 else founder end where id = p_id;
  if i.published_at is null and private.instr_has_account(p_id) then perform private.instr_mail(p_id, 'published'); end if;
  return i.published_at is null;
end $$;
create or replace function public.teacher_publish(p_hash text, p_seen timestamptz, p_version text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, p_seen); first boolean;
begin
  if i.held then raise exception 'held' using errcode = '22023'; end if;
  if i.status = 'live' then return; end if;
  if (select g.version from public.instructor_signatures g where g.instructor_id = i.id order by g.id desc limit 1) is distinct from p_version then raise exception 'unsigned' using errcode = '22023'; end if;
  first := private.instr_go_live(i.id);
  perform private.instr_tell(i.id, case when first then 'published' else 'shown' end);
end $$;
create or replace function public.teacher_hide(p_hash text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, null);
begin
  if i.status <> 'live' then raise exception 'bad_state' using errcode = '22023'; end if;
  update public.instructors set status = 'paused', updated_at = clock_timestamp() where id = i.id;
  perform private.instr_tell(i.id, 'hidden');
end $$;
create or replace function public.teacher_request(p_hash text, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, null); rid uuid;
begin
  if length(btrim(coalesce(p_body, ''))) < 5 then raise exception 'empty' using errcode = '22023'; end if;
  if (select count(*) from public.instructor_requests where instructor_id = i.id and created_at > now() - interval '1 day') >= 20 then raise exception 'rate_limited' using errcode = '54000'; end if;
  insert into public.instructor_requests (instructor_id, body) values (i.id, left(btrim(p_body), 2000)) returning id into rid;
  perform private.instr_tell(i.id, 'request', left(btrim(p_body), 2000), '[]', rid);
end $$;
create or replace function public.teacher_payout(p_hash text, p_method text, p_details text) returns void language plpgsql security definer set search_path = '' as $$
declare i public.instructors := private.teacher_lock(p_hash, null); a public.instructor_accounts; d text := left(btrim(coalesce(p_details, '')), 400);
begin
  if length(d) < 5 then raise exception 'empty' using errcode = '22023'; end if;
  if p_method not in ('interac', 'bank', 'other') then raise exception 'validation' using errcode = '22023'; end if;
  insert into public.instructor_accounts (instructor_id) values (i.id) on conflict do nothing;
  select * into a from public.instructor_accounts where instructor_id = i.id for update;
  update public.instructor_accounts set payout_method = p_method, payout_details = d where instructor_id = i.id;
  if a.payout_details is not null and (a.payout_details, a.payout_method) is distinct from (d, p_method) then
    perform private.instr_tell(i.id, 'changed', 'Changed how they are paid. Check with them before the next payout.');
  end if;
end $$;

-- 7. the teacher's dashboard ─────────────────────────────────────────────────────────────────────────
/** One line per paid session, per service with sessions still to plan ("left:"), per stopped service ("back:"). */
create or replace function private.instr_rows(p_instructor uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with t as (select t.id, t.instructor_id, i.name as instructor, coalesce(private.lb_name(p.display_name), 'Learner') as learner
               from public.instructor_threads t join public.instructors i on i.id = t.instructor_id join public.profiles p on p.id = t.learner_id where p_instructor is null or t.instructor_id = p_instructor),
  r as (
    select s.id::text id, t.instructor_id, t.instructor, t.learner, s.title, s.starts_at, s.minutes, null::int unscheduled, private.instr_session(s, 'instructor')->'pay' pay from t join public.instructor_sessions s on s.thread_id = t.id where s.pay_status is not null
    union all select 'left:' || o.id, t.instructor_id, t.instructor, t.learner, o.title, o.paid_at, 0, l.sessions, jsonb_build_object('price_cents', l.cents, 'commission_pct', o.commission_pct, 'status', 'held', 'paid_at', o.paid_at)
      from t join public.instructor_orders o on o.thread_id = t.id cross join lateral private.instr_left(o) l where l.cents > 0
    union all select 'back:' || o.id, t.instructor_id, t.instructor, t.learner, o.title, o.paid_at, 0, null, jsonb_build_object('price_cents', o.refund_cents, 'commission_pct', o.commission_pct, 'status', 'refunded', 'refund_cents', o.refund_cents)
      from t join public.instructor_orders o on o.thread_id = t.id where o.refund_cents > 0
    union all select e.id::text, e.instructor_id, i.name, 'Deleted account', e.title, e.starts_at, e.minutes, null, jsonb_build_object('price_cents', e.price_cents, 'commission_pct', e.commission_pct, 'status', e.pay_status, 'paid_at', e.paid_at, 'released_at', e.released_at)
      from public.instructor_earned e join public.instructors i on i.id = e.instructor_id where p_instructor is null or e.instructor_id = p_instructor)
  select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(r)) order by r.starts_at desc), '[]') from r $$;

create or replace function public.instructor_portal(p_hash text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors; rows_ jsonb;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then return null; end if;
  update public.instructors set portal_opens = portal_opens + 1, portal_opened_at = now() where id = i.id and (portal_opened_at is null or portal_opened_at < now() - interval '10 minutes');
  rows_ := private.instr_rows(i.id);
  return jsonb_build_object(
    'profile', private.instr_public(i) || jsonb_build_object('status', i.status, 'bio', i.bio, 'availability', i.availability, 'timezone', i.timezone),
    'stats', jsonb_build_object(
      'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id),
      'new_7d', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.created_at > now() - interval '7 days'),
      'unread', (select coalesce(sum(t.instructor_unread), 0) from public.instructor_threads t where t.instructor_id = i.id),
      'sessions_upcoming', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.status = 'scheduled' and not private.instr_over(s.starts_at, s.minutes)),
      'sessions_done', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and (s.status = 'done' or (s.status = 'scheduled' and private.instr_over(s.starts_at, s.minutes)
                         and s.pay_status is distinct from 'awaiting' and s.meet_url is not null))),
      'notes', (select count(*) from public.instructor_notes n join public.instructor_threads t on t.id = n.thread_id where t.instructor_id = i.id),
      'flags', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id and f.sender = 'instructor')),
    'threads', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'status', t.status, 'unread', t.instructor_unread, 'last_message_at', t.last_message_at,
                 'created_at', t.created_at, 'learner', private.instr_learner(t.learner_id),
                 'last', (select jsonb_build_object('sender', m.sender, 'kind', m.kind, 'body', left(m.body, 140)) from public.instructor_messages m where m.thread_id = t.id and m.kind <> 'system' order by m.id desc limit 1)) order by t.last_message_at desc)
                 from public.instructor_threads t where t.instructor_id = i.id), '[]'::jsonb),
    'upcoming', coalesce((select jsonb_agg(private.instr_session(s, 'instructor') || jsonb_build_object('thread_id', s.thread_id, 'learner', private.instr_learner(t.learner_id)) order by s.starts_at)
                 from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.status = 'scheduled' and not private.instr_over(s.starts_at, s.minutes)), '[]'::jsonb),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('name', coalesce(private.lb_name(p.display_name), 'Learner'), 'rating', r.rating, 'body', r.body, 'created_at', r.created_at) order by r.created_at desc)
                 from public.instructor_reviews r join public.profiles p on p.id = r.learner_id where r.instructor_id = i.id and not r.hidden), '[]'::jsonb))
    -- money shows once payments are on, and stays for whoever has some
    || case when private.instr_payments_on() or rows_ <> '[]' then jsonb_build_object('money', jsonb_build_object('commission_pct', coalesce(i.commission_pct, (select commission_pct from public.instructor_settings)), 'rows', rows_)) else '{}' end;
end $$;
create or replace function public.instructor_portal_thread(p_hash text, p_thread uuid, p_after bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors; t public.instructor_threads;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then return null; end if;
  select * into t from public.instructor_threads where id = p_thread and instructor_id = i.id;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if t.instructor_unread > 0 then update public.instructor_threads set instructor_unread = 0 where id = t.id; end if;
  return jsonb_build_object('id', t.id, 'status', t.status, 'learner', private.instr_learner(t.learner_id), 'messages', private.instr_messages(t.id, p_after, 'instructor'),
    'notes', case when coalesce(p_after, 0) = 0 then coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'title', n.title, 'body', n.body, 'created_at', n.created_at)
                        order by n.created_at desc) from public.instructor_notes n where n.thread_id = t.id), '[]'::jsonb) end) || private.instr_thread_more(t.id, 'instructor');
end $$;

create or replace function public.instructor_portal_act(p_hash text, p_thread uuid, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare i public.instructors; t public.instructor_threads; act text := p->>'action'; sid uuid; nid uuid; msg jsonb; mid bigint; o public.instructor_orders; l record;
        meet text; starts timestamptz; mins int; title text; scan jsonb; reasons text[]; notify boolean := false; price int; pct int;
begin
  i := private.instr_by_hash(p_hash);
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into t from public.instructor_threads where id = p_thread and instructor_id = i.id;
  if t.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if act in ('session', 'note') and t.status <> 'open' then raise exception 'closed' using errcode = '22023'; end if;
  if act = 'send' then
    msg := private.instr_post(t.id, 'instructor', p->>'body');
  elsif act = 'session' then
    meet := private.instr_meet(p->>'meet_url');
    begin starts := (p->>'starts_at')::timestamptz; exception when others then raise exception 'bad_time' using errcode = '22023'; end;
    if starts is null or starts < now() - interval '15 minutes' or starts > now() + interval '120 days' then raise exception 'bad_time' using errcode = '22023'; end if;
    mins := coalesce((p->>'minutes')::int, 60);
    if mins not between 15 and 240 then raise exception 'bad_minutes' using errcode = '22023'; end if;
    title := coalesce(nullif(btrim(private.contact_scan(left(btrim(coalesce(p->>'title', '')), 120))->>'text'), ''), 'Live session');
    if length(title) < 2 then title := 'Live session'; end if;
    if (select count(*) from public.instructor_sessions s where s.thread_id = t.id and s.created_at > now() - interval '1 hour') >= 10 then raise exception 'rate_limited' using errcode = '54000'; end if;
    if p->>'order_id' is not null then -- a session of a service that is already paid
      select * into o from public.instructor_orders x where x.id = (p->>'order_id')::uuid and x.thread_id = t.id for update;
      if o.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
      select * into l from private.instr_left(o);
      if l.sessions <= 0 then raise exception 'bad_state' using errcode = '22023'; end if;
      price := case when l.sessions = 1 then l.cents else round(l.cents::numeric / l.sessions)::int end;
      insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url, order_id, price_cents, commission_pct, pay_status, paid_at)
      values (t.id, title, starts, mins, meet, o.id, price, o.commission_pct, 'held', o.paid_at) returning id into sid;
    elsif private.instr_payments_on() and not private.instr_signed(i.id) then raise exception 'unsigned' using errcode = '22023'; -- nobody sells before signing the agreement
    elsif private.instr_payments_on() then -- a session with its own price; the commission is fixed the day it is offered
      price := (p->>'price_cents')::int;
      if price is null or price not between 500 and 300000 then raise exception 'bad_price' using errcode = '22023'; end if;
      select coalesce(i.commission_pct, commission_pct) into pct from public.instructor_settings;
      insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url, price_cents, commission_pct, pay_status) values (t.id, title, starts, mins, meet, price, pct, 'awaiting') returning id into sid;
    else insert into public.instructor_sessions (thread_id, title, starts_at, minutes, meet_url) values (t.id, title, starts, mins, meet) returning id into sid; end if;
    mid := private.instr_card(t.id, 'instructor', 'session', title, jsonb_build_object('session_id', sid));
    msg := jsonb_build_object('id', mid, 'kind', 'session', 'session_id', sid);
  elsif act = 'note' then
    if length(btrim(coalesce(p->>'title', ''))) < 2 or length(btrim(coalesce(p->>'body', ''))) < 1 then raise exception 'validation' using errcode = '22023'; end if;
    scan := private.contact_scan(left(p->>'body', 20000));
    title := left(btrim(private.contact_scan(left(btrim(p->>'title'), 120))->>'text'), 120);
    select coalesce(array_agg(distinct x), '{}') into reasons from (select jsonb_array_elements_text(scan->'reasons') x union select jsonb_array_elements_text(private.contact_scan(p->>'title')->'reasons')) y;
    insert into public.instructor_notes (thread_id, title, body) values (t.id, title, scan->>'text') returning id into nid;
    mid := private.instr_card(t.id, 'instructor', 'note', title, jsonb_build_object('note_id', nid));
    if cardinality(reasons) > 0 then
      update public.instructor_messages set flagged = true where id = mid;
      insert into public.instructor_message_flags (message_id, thread_id, instructor_id, sender, reasons, excerpt) values (mid, t.id, i.id, 'instructor', reasons, left((p->>'title') || E'\n' || (p->>'body'), 600));
    end if;
    msg := jsonb_build_object('id', mid, 'kind', 'note', 'note_id', nid, 'reasons', to_jsonb(reasons));
  elsif act in ('session_status', 'demo_accept') then
    if act = 'session_status' and (p->>'status') not in ('done', 'cancelled') then raise exception 'validation' using errcode = '22023'; end if;
    if not exists (select 1 from public.instructor_sessions s where s.id = (p->>'session_id')::uuid and s.thread_id = t.id) then raise exception 'not_found' using errcode = 'P0002'; end if;
    perform private.instr_act((p->>'session_id')::uuid, case when act = 'demo_accept' then 'accept' when p->>'status' = 'done' then 'done' else 'cancel' end, 'instructor', p->>'meet_url');
    msg := jsonb_build_object('ok', true);
  else raise exception 'validation' using errcode = '22023'; end if;
  -- push the learner at most once every 3 minutes per conversation; a cancelled or confirmed session always tells them
  if act in ('send', 'session', 'note') then
    update public.instructor_threads set learner_notified_at = now() where id = t.id and (learner_notified_at is null or learner_notified_at < now() - interval '3 minutes');
    notify := found;
  elsif act = 'demo_accept' or p->>'status' = 'cancelled' then notify := true; end if;
  return jsonb_build_object('message', msg, 'learner_id', t.learner_id, 'instructor_name', i.name, 'notify', notify, 'kind', act);
end $$;

create or replace function public.instructor_digest_claim() returns jsonb language plpgsql security definer set search_path = '' as $$
declare res jsonb;
begin
  with due as (
    select i.id, i.name, i.email, i.locale, private.instr_has_account(i.id) as has_account, (select sum(t.instructor_unread) from public.instructor_threads t where t.instructor_id = i.id)::int as unread,
           (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.created_at > coalesce(i.notified_at, '-infinity'))::int as new_learners
      from public.instructors i
     where i.status in ('live', 'paused') and i.email is not null and (i.portal_token_hash is not null or private.instr_has_account(i.id))
       and (i.notified_at is null or i.notified_at < now() - interval '2 hours')
       and exists (select 1 from public.instructor_threads t where t.instructor_id = i.id and t.instructor_unread > 0 and t.last_message_at > coalesce(i.portal_opened_at, '-infinity'))
  ), upd as (update public.instructors i set notified_at = now() from due where i.id = due.id returning due.*)
  select coalesce(jsonb_agg(to_jsonb(upd)), '[]'::jsonb) into res from upd;
  return res;
end $$;

-- 8. every 15 minutes: hand over money, reminders, and the e-mails that are waiting ──────────────────
create or replace function public.teacher_sweep() returns jsonb language plpgsql security definer set search_path = '' as $$
declare released int; reminded int := 0; i public.instructors; until timestamptz;
begin
  -- 48 hours after the end with no problem reported, the session counts as done
  update public.instructor_sessions set status = 'done', pay_status = 'released', released_at = now() where pay_status = 'held' and starts_at + make_interval(mins => minutes) < now() - interval '48 hours';
  get diagnostics released = row_count;
  for i in select x.* from public.instructors x join public.instructor_accounts a on a.instructor_id = x.id where x.status = 'draft' and x.published_at is null and x.email is not null
             and not a.finish_reminded and a.invited_at < now() - interval '2 days' loop
    update public.instructor_accounts set finish_reminded = true where instructor_id = i.id;
    perform private.instr_mail(i.id, 'finish');
    reminded := reminded + 1;
  end loop;
  for i in select x.* from public.instructors x where x.status = 'live' and not x.founder and private.instr_fee_until(x) between now() and now() + interval '8 days' loop
    until := private.instr_fee_until(i);
    insert into public.instructor_accounts (instructor_id) values (i.id) on conflict do nothing;
    update public.instructor_accounts set hosting_reminded = until where instructor_id = i.id and hosting_reminded is distinct from until;
    if found then perform private.instr_mail(i.id, 'hosting', jsonb_build_object('until', until)); reminded := reminded + 1; end if;
  end loop;
  delete from public.instructor_attempts where at < now() - interval '2 days';
  delete from public.instructor_keys k where k.until < now();
  return jsonb_build_object('released', released, 'reminded', reminded);
end $$;
create or replace function public.teacher_mail_claim(p_limit int default 20) returns jsonb language sql security definer set search_path = '' as $$
  with c as (select m.id from public.instructor_mail m where m.sent_at is null and m.tries < 5 and (m.claimed_at is null or m.claimed_at < now() - interval '10 minutes') order by m.id limit p_limit for update skip locked),
  u as (update public.instructor_mail m set claimed_at = now(), tries = tries + 1 from c where m.id = c.id returning m.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'kind', u.kind, 'data', u.data, 'instructor_id', i.id, 'name', i.name, 'email', i.email, 'locale', i.locale, 'has_account', private.instr_has_account(i.id)) order by u.id), '[]')
    from u join public.instructors i on i.id = u.instructor_id where i.email is not null $$;
create or replace function public.teacher_mail_sent(p_id bigint) returns void language sql security definer set search_path = '' as $$ update public.instructor_mail set sent_at = now() where id = p_id $$;
/** Updates to e-mail to the team. Profile changes wait until 30 minutes have passed without another one. */
create or replace function public.teacher_events_claim() returns jsonb language sql security definer set search_path = '' as $$
  with c as (select e.id from public.instructor_events e where e.mailed_at is null and (e.kind <> 'changed' or e.note is not null or e.updated_at < now() - interval '30 minutes') order by e.at limit 20 for update skip locked),
  u as (update public.instructor_events e set mailed_at = now() from c where e.id = c.id returning e.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'kind', u.kind, 'note', u.note, 'changes', u.changes, 'instructor_id', i.id, 'name', i.name) order by u.at), '[]') from u join public.instructors i on i.id = u.instructor_id $$;
create or replace function public.teacher_event_unsent(p_id uuid) returns void language sql security definer set search_path = '' as $$ update public.instructor_events set mailed_at = null where id = p_id $$;
/** A fresh "create your account" link for the reminder (only its fingerprint is stored, so the first one can't be sent again). */
create or replace function public.teacher_invite_renew(p_id uuid, p_token text) returns void language sql security definer set search_path = '' as $$
  update public.instructor_accounts set invite_hash = p_token, invite_until = now() + interval '14 days' where instructor_id = p_id and password_hash is null $$;

-- 9. staff ───────────────────────────────────────────────────────────────────────────────────────────
create or replace function private.instr_admin_row(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(i) - 'portal_token_hash' || jsonb_build_object('has_portal', i.portal_token_hash is not null or private.instr_has_account(i.id)) || jsonb_build_object(
    'stats', jsonb_build_object(
      'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id),
      'active_7d', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.last_message_at > now() - interval '7 days'),
      'messages', (select count(*) from public.instructor_messages m join public.instructor_threads t on t.id = m.thread_id where t.instructor_id = i.id and m.kind <> 'system'),
      'sessions', (select count(*) from public.instructor_sessions s join public.instructor_threads t on t.id = s.thread_id where t.instructor_id = i.id and s.status <> 'cancelled'),
      'notes', (select count(*) from public.instructor_notes n join public.instructor_threads t on t.id = n.thread_id where t.instructor_id = i.id),
      'flags', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id),
      'flags_open', (select count(*) from public.instructor_message_flags f where f.instructor_id = i.id and not f.reviewed),
      'unanswered', (select count(*) from public.instructor_threads t where t.instructor_id = i.id and t.instructor_unread > 0),
      'rating', (select round(avg(r.rating)::numeric, 1) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
      'reviews', (select count(*) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden))) $$;
create or replace function public.admin_instructors() returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return jsonb_build_object(
    'instructors', coalesce((select jsonb_agg(private.instr_admin_row(i) order by (i.status = 'archived'), i.status <> 'live', i.created_at desc) from instructors i), '[]'::jsonb),
    'applications', jsonb_build_object('open', (select count(*) from instructor_applications where status in ('submitted', 'in_review', 'needs_info')), 'new', (select count(*) from instructor_applications where status = 'submitted')),
    'updates', (select count(*) from instructor_events where not read), 'interest', (select count(*) from instructor_interest), 'flags_open', (select count(*) from instructor_message_flags where not reviewed),
    'threads', (select count(*) from instructor_threads),
    'sessions_week', (select count(*) from instructor_sessions where status <> 'cancelled' and starts_at between now() - interval '7 days' and now() + interval '7 days'));
end $$;

create or replace function public.admin_instructor_save(p jsonb) returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; v_id uuid := nullif(p->>'id', '')::uuid; old instructors; row_ instructors; v_slug text;
begin
  r := private.admin_require('users.manage');
  perform private.admin_rate('instructor.save', 30);
  if length(btrim(coalesce(p->>'name', ''))) < 2 then raise exception 'name_required' using errcode = '22023'; end if;
  if v_id is not null then
    select * into old from instructors where id = v_id for update;
    if old.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  end if;
  v_slug := nullif(lower(btrim(coalesce(p->>'slug', ''))), '');
  if v_slug is not null and v_slug !~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$' then raise exception 'bad_slug' using errcode = '22023'; end if;
  if v_slug is not null and exists (select 1 from instructors where slug = v_slug and id is distinct from v_id) then raise exception 'slug_taken' using errcode = '23505'; end if;
  v_slug := coalesce(v_slug, old.slug, private.instr_slug(p->>'name', v_id));
  if v_id is null then insert into instructors (slug, name, created_by) values (v_slug, btrim(p->>'name'), auth.uid()) returning id into v_id; end if;
  update instructors set
    slug = v_slug, name = left(btrim(p->>'name'), 80),
    headline = nullif(left(btrim(coalesce(p->>'headline', '')), 140), ''), photo_path = nullif(p->>'photo_path', ''), bio = nullif(left(btrim(coalesce(p->>'bio', '')), 4000), ''),
    years_teaching = nullif(p->>'years_teaching', '')::int, learners_taught = nullif(p->>'learners_taught', '')::int,
    languages = private.text_arr(p->'languages', 14, 60), specialties = private.text_arr(p->'specialties', 14, 60), levels = private.text_arr(p->'levels', 14, 60), exams = private.text_arr(p->'exams', 14, 60),
    formats = private.text_arr(p->'formats', 14, 60), highlights = private.text_arr(p->'highlights', 6, 120),
    country = nullif(left(btrim(coalesce(p->>'country', '')), 60), ''), city = nullif(left(btrim(coalesce(p->>'city', '')), 60), ''), timezone = nullif(left(btrim(coalesce(p->>'timezone', '')), 60), ''),
    teaching_style = nullif(left(btrim(coalesce(p->>'teaching_style', '')), 2000), ''), availability = nullif(left(btrim(coalesce(p->>'availability', '')), 600), ''),
    intro_video_url = nullif(btrim(coalesce(p->>'intro_video_url', '')), ''),
    qualifications = coalesce((select jsonb_agg(jsonb_build_object('title', left(btrim(q->>'title'), 200), 'issuer', left(btrim(coalesce(q->>'issuer', '')), 120), 'year', nullif(left(btrim(coalesce(q->>'year', '')), 12), '')))
                       from jsonb_array_elements(case when jsonb_typeof(p->'qualifications') = 'array' then p->'qualifications' else '[]' end) q where length(btrim(coalesce(q->>'title', ''))) > 1), '[]'),
    results = coalesce((select jsonb_agg(jsonb_build_object('label', left(btrim(x->>'label'), 120), 'detail', left(btrim(coalesce(x->>'detail', '')), 300)))
                       from jsonb_array_elements(case when jsonb_typeof(p->'results') = 'array' then p->'results' else '[]' end) x where length(btrim(coalesce(x->>'label', ''))) > 1), '[]'),
    email = nullif(lower(btrim(coalesce(p->>'email', ''))), ''), phone = nullif(left(btrim(coalesce(p->>'phone', '')), 40), ''), resume_path = nullif(p->>'resume_path', ''),
    internal_notes = nullif(left(btrim(coalesce(p->>'internal_notes', '')), 4000), ''), featured = coalesce((p->>'featured')::boolean, false), application_id = coalesce(nullif(p->>'application_id', '')::uuid, application_id),
    -- only when the form sends them (an older admin page doesn't know these)
    gallery = case when p ? 'gallery' then p->'gallery' else gallery end, sections = case when p ? 'sections' then p->'sections' else sections end,
    shared_reviews = case when p ? 'shared_reviews' then p->'shared_reviews' else shared_reviews end, students_agreed = case when p ? 'students_agreed' then coalesce((p->>'students_agreed')::boolean, false) else students_agreed end,
    services = case when p ? 'services' then coalesce(nullif(p->'services', 'null'), '[]') else services end, hours = case when p ? 'hours' then coalesce(nullif(p->'hours', 'null'), '[]') else hours end,
    commission_pct = case when p ? 'commission_pct' then nullif(p->>'commission_pct', '')::int else commission_pct end, locale = case when p->>'locale' in ('en', 'fr') then p->>'locale' else locale end,
    updated_at = clock_timestamp()
   where id = v_id returning * into row_;
  if old.email is distinct from row_.email and private.instr_has_account(v_id) then -- their sign-in address changed: sign out every device
    delete from instructor_keys where instructor_id = v_id;
  end if;
  perform private.audit(case when old.id is null then 'instructor.create' else 'instructor.update' end, null,
    case when old.id is null then null else to_jsonb(old) - 'portal_token_hash' end, to_jsonb(row_) - 'portal_token_hash', 'Instructor profile', v_id::text);
  return jsonb_build_object('id', v_id, 'slug', row_.slug);
end $$;

create or replace function public.admin_instructor_status(p_id uuid, p_status text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.manage');
  if p_status not in ('draft', 'live', 'paused', 'archived') then raise exception 'validation' using errcode = '22023'; end if;
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'live' then
    -- whoever was invited to an account signs the agreement before learners can see them
    if exists (select 1 from instructor_accounts a where a.instructor_id = p_id and a.invited_at is not null) and not exists (select 1 from instructor_signatures g where g.instructor_id = p_id) then
      raise exception 'unsigned' using errcode = '22023';
    end if;
    perform private.instr_go_live(p_id);
    update instructors set held = false where id = p_id;
  else
    update instructors set status = p_status, updated_at = clock_timestamp(), held = p_status = 'paused' or (p_status <> 'draft' and held),
      portal_token_hash = case when p_status = 'archived' then null else portal_token_hash end where id = p_id;
  end if;
  if p_status = 'archived' then
    update instructor_threads set status = 'closed' where instructor_id = p_id;
    delete from instructor_keys where instructor_id = p_id;
  end if;
  perform private.audit('instructor.status', null, jsonb_build_object('status', i.status), jsonb_build_object('status', p_status), 'Instructor status', p_id::text);
end $$;
create or replace function public.admin_instructor_portal_revoke(p_id uuid) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructors set portal_token_hash = null, updated_at = clock_timestamp() where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  delete from instructor_keys where instructor_id = p_id;
  perform private.audit('instructor.portal_revoke', null, null, jsonb_build_object('instructor', p_id), 'Instructor dashboard switched off', p_id::text);
end $$;
create or replace function public.admin_instructor_from_application(p_id uuid) returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare a instructor_applications; res jsonb;
begin
  perform private.admin_require('users.manage');
  select * into a from instructor_applications where id = p_id for update;
  if a.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if a.instructor_id is not null then return jsonb_build_object('id', a.instructor_id); end if;
  res := public.admin_instructor_save(jsonb_build_object('name', a.name, 'email', a.email, 'country', a.country, 'headline', left(a.offer_title, 140),
    'bio', a.experience, 'teaching_style', left(a.offer_description, 2000), 'internal_notes', 'From application: ' || a.qualifications || E'\n' || array_to_string(a.evidence_links, E'\n'),
    'formats', jsonb_build_array(case a.offer_type when 'course' then 'Course' when 'one_on_one' then 'One-on-one' else coalesce(a.offer_other, 'Other') end),
    'qualifications', jsonb_build_array(jsonb_build_object('title', left(a.qualifications, 200))), 'locale', a.locale, 'application_id', a.id));
  update instructor_applications set instructor_id = (res->>'id')::uuid where id = p_id;
  return res;
end $$;

create or replace function public.admin_teacher_info(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare i instructors; x jsonb;
begin
  perform private.admin_require('users.view');
  select * into i from instructors where id = p_id;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  x := private.teacher_state(i);
  -- how a teacher is paid (bank details) only for staff who pay them
  if not public.admin_can('users.manage') and x->'payout' <> 'null' then x := jsonb_set(x, '{payout,details}', '"Only admins see this"'); end if;
  return x;
end $$;
create or replace function public.admin_teacher_invite(p_id uuid, p_token text) returns jsonb language plpgsql security definer set search_path = public, private, pg_temp as $$
declare i instructors;
begin
  perform private.admin_require('users.manage');
  perform private.admin_rate('instructor.invite', 20);
  if p_token !~ '^[0-9a-f]{64}$' then raise exception 'validation' using errcode = '22023'; end if;
  select * into i from instructors where id = p_id for update;
  if i.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if i.status = 'archived' or private.instr_has_account(p_id) then raise exception 'locked' using errcode = '22023'; end if;
  if i.email is null then raise exception 'no_email' using errcode = '22023'; end if;
  if exists (select 1 from instructors x where x.id <> i.id and lower(x.email) = lower(i.email) and x.status <> 'archived') then raise exception 'email_taken' using errcode = '22023'; end if;
  insert into instructor_accounts (instructor_id, invite_hash, invite_until, invited_at) values (p_id, p_token, now() + interval '14 days', now())
  on conflict (instructor_id) do update set invite_hash = excluded.invite_hash, invite_until = excluded.invite_until, invited_at = excluded.invited_at;
  perform private.audit('instructor.invite', null, null, jsonb_build_object('instructor', p_id), 'Teacher account e-mail', p_id::text);
  return jsonb_build_object('name', i.name, 'email', i.email, 'locale', i.locale);
end $$;
create or replace function public.admin_teacher_founder(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  update instructors set founder = p_on, updated_at = clock_timestamp() where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.audit('instructor.founder', null, null, jsonb_build_object('instructor', p_id, 'founder', p_on), 'Monthly fee', p_id::text);
end $$;
create or replace function public.admin_teacher_events() returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'instructor_id', i.id, 'instructor', i.name, 'photo_path', i.photo_path, 'kind', e.kind, 'at', e.at, 'updated_at', e.updated_at, 'read', e.read, 'changes', e.changes,
      'note', e.note) || case when q.id is not null then jsonb_build_object('request', jsonb_build_object('id', q.id, 'body', q.body, 'created_at', q.created_at, 'done', q.done, 'answer', q.answer)) else '{}' end order by e.updated_at desc)
    from (select * from instructor_events order by updated_at desc limit 100) e join instructors i on i.id = e.instructor_id left join instructor_requests q on q.id = e.request_id), '[]');
end $$;
create or replace function public.admin_teacher_read(p_ids uuid[]) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.view');
  update instructor_events set read = true where id = any (p_ids) and not read;
end $$;
create or replace function public.admin_teacher_answer(p_request uuid, p_text text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare q instructor_requests;
begin
  perform private.admin_require('users.manage');
  if length(btrim(coalesce(p_text, ''))) < 2 then raise exception 'reason_required' using errcode = '22023'; end if;
  update instructor_requests set done = true, answer = left(btrim(p_text), 2000) where id = p_request returning * into q;
  if q.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.instr_mail(q.instructor_id, 'answer', jsonb_build_object('question', q.body, 'answer', q.answer));
  perform private.audit('instructor.answer', null, null, jsonb_build_object('instructor', q.instructor_id, 'request', q.id), 'Answered a request', q.instructor_id::text);
end $$;

create or replace function public.admin_instructor_money() returns jsonb language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('subs.finance');
  return jsonb_build_object('commission_pct', (select commission_pct from instructor_settings), 'payments_on_at', (select payments_on_at from instructor_settings), 'rows', private.instr_rows(null),
    'instructors', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'photo_path', i.photo_path, 'commission_pct', i.commission_pct,
        'payout', case when a.payout_details is not null then jsonb_build_object('method', a.payout_method, 'details', a.payout_details) end) order by i.name)
        from instructors i left join instructor_accounts a on a.instructor_id = i.id), '[]'),
    'payouts', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'instructor_id', p.instructor_id, 'instructor', i.name, 'amount_cents', p.amount_cents, 'at', p.at, 'reference', p.reference, 'sessions', p.sessions) order by p.at desc)
        from instructor_payouts p join instructors i on i.id = p.instructor_id), '[]'),
    'refunds_waiting', (select count(*) from instructor_refunds where status = 'waiting'), 'refunds_failed', (select count(*) from instructor_refunds where status = 'failed'));
end $$;
create or replace function public.admin_instructor_commission(p_pct int) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare was int;
begin
  perform private.admin_require('subs.finance');
  perform private.admin_require('users.manage');
  if p_pct is null or p_pct not between 0 and 60 then raise exception 'validation' using errcode = '22023'; end if;
  select commission_pct into was from instructor_settings for update;
  update instructor_settings set commission_pct = p_pct where id;
  perform private.audit('instructor.commission', null, jsonb_build_object('pct', was), jsonb_build_object('pct', p_pct), 'Commission');
end $$;
/** Turns buying on or off for learners (super admins). Turning it on starts the free month of everyone already published. */
create or replace function public.admin_instructor_payments(p_on boolean) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('settings.manage');
  update instructor_settings set payments_on_at = case when p_on then coalesce(payments_on_at, now()) end where id;
  perform private.audit('instructor.payments', null, null, jsonb_build_object('on', p_on), 'Instructor payments switched ' || case when p_on then 'on' else 'off' end);
end $$;
/** A reported problem: the learner gets everything back, or the teacher is paid. */
create or replace function public.admin_instructor_settle(p_session uuid, p_how text) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare s instructor_sessions;
begin
  perform private.admin_require('subs.finance');
  perform private.admin_require('users.manage');
  select * into s from instructor_sessions where id = p_session for update;
  if s.id is null then
    update instructor_earned set pay_status = 'released' where id = p_session and pay_status = 'disputed' and p_how = 'release'; -- the learner's account is gone
    if not found then raise exception 'bad_state' using errcode = '22023'; end if;
  elsif s.pay_status is distinct from 'disputed' then raise exception 'bad_state' using errcode = '22023';
  elsif p_how = 'release' then update instructor_sessions set status = 'done', pay_status = 'released', released_at = now() where id = s.id;
  elsif p_how = 'refund' then
    perform private.instr_refund(coalesce(s.payment_id, (select payment_id from instructor_orders where id = s.order_id)), s.price_cents, 'problem settled by the team');
    update instructor_sessions set status = 'cancelled', pay_status = 'refunded', refund_cents = price_cents where id = s.id;
  else raise exception 'validation' using errcode = '22023'; end if;
  perform private.audit('instructor.settle', null, jsonb_build_object('status', 'disputed'), jsonb_build_object('session', p_session, 'how', p_how, 'cents', s.price_cents), 'Reported problem settled');
end $$;
/** The team sent the money itself: everything due is marked as paid. p_amount is what the person saw on screen and sent. */
create or replace function public.admin_instructor_payout(p_id uuid, p_reference text, p_amount int) returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
declare n int; total int; pid uuid; due uuid[]; gone uuid[]; ref text := nullif(left(btrim(coalesce(p_reference, '')), 120), '');
begin
  perform private.admin_require('subs.finance');
  perform private.admin_require('users.manage');
  perform 1 from instructors where id = p_id for update; -- two people can't pay the same sessions
  if not exists (select 1 from instructor_accounts where instructor_id = p_id and payout_details is not null) then raise exception 'no_payout_details' using errcode = '22023'; end if;
  select array_agg(s.id) into due from (select s.id from instructor_sessions s join instructor_threads t on t.id = s.thread_id where t.instructor_id = p_id and s.pay_status = 'released'
     and s.starts_at + make_interval(mins => s.minutes) <= now() - interval '7 days' for update of s) s;
  select array_agg(e.id) into gone from instructor_earned e where e.instructor_id = p_id and e.pay_status = 'released' and e.starts_at + make_interval(mins => e.minutes) <= now() - interval '7 days';
  select count(*), coalesce(sum(private.instr_share(x.price_cents, x.commission_pct)), 0) into n, total
    from (select price_cents, commission_pct from instructor_sessions where id = any (due) union all select price_cents, commission_pct from instructor_earned where id = any (gone)) x;
  if n = 0 or total <= 0 then raise exception 'bad_state' using errcode = '22023'; end if;
  if p_amount is distinct from total then raise exception 'amount_changed' using errcode = '22023'; end if;
  insert into instructor_payouts (instructor_id, amount_cents, sessions, reference, by_admin) values (p_id, total, n, ref, auth.uid()) returning id into pid;
  update instructor_sessions set pay_status = 'paid_out', payout_id = pid where id = any (due);
  update instructor_earned set pay_status = 'paid_out', payout_id = pid where id = any (gone);
  perform private.instr_mail(p_id, 'paid', jsonb_build_object('amount', total, 'sessions', n, 'reference', ref));
  perform private.audit('instructor.payout', null, null, jsonb_build_object('instructor', p_id, 'cents', total, 'sessions', n, 'reference', ref), 'Paid by hand', pid::text);
end $$;

-- 10. who may call what ──────────────────────────────────────────────────────────────────────────────
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where (n.nspname = 'private' and (p.proname like 'instr\_%' or p.proname like 'teacher\_%'))
               or (n.nspname = 'public' and (p.proname like 'instructor%' or p.proname like 'teacher\_%' or p.proname like 'learner\_thread%' or p.proname in ('learner_session_act', 'learner_order_stop')
                   or p.proname like 'admin\_instructor%' or p.proname like 'admin\_teacher%')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' then
      if f.proname like 'admin\_%' or f.proname like 'learner\_%' or f.proname in ('instructors_list', 'instructor_get', 'instructor_connect', 'instructor_review_save', 'instructor_interest_add') then
        execute format('grant execute on function %s to authenticated', f.sig);
      else execute format('grant execute on function %s to service_role', f.sig); end if;
    end if;
  end loop;
end $$;
