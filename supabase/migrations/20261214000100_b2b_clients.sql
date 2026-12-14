-- B2B clients (Admin → Clients). Each client runs its own platform with its own admin panel; here we keep the link to that
-- panel and a short summary of their numbers (users, paying, active, progress) with history for the graph.
-- Numbers arrive two ways: automatically from the client platform's stats link (server fetch with a secret key, kept in
-- private.b2b_client_keys and never sent to a browser), or typed by staff. Every change is audited.

create table if not exists public.b2b_clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  website text check (website is null or website ~ '^https://'),
  admin_url text not null check (admin_url ~ '^https://'),
  stats_url text check (stats_url is null or stats_url ~ '^https://'),
  contact_name text,
  contact_email text,
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  last_checked_at timestamptz,
  last_error text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.b2b_client_keys (
  client_id uuid primary key references public.b2b_clients (id) on delete cascade,
  stats_key text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.b2b_client_snapshots (
  id bigint generated always as identity primary key,
  client_id uuid not null references public.b2b_clients (id) on delete cascade,
  taken_at timestamptz not null default now(),
  source text not null check (source in ('auto', 'manual')),
  users integer check (users >= 0),
  paying integer check (paying >= 0),
  active_7d integer check (active_7d >= 0),
  new_30d integer check (new_30d >= 0),
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null
);
create index if not exists b2b_client_snapshots_client on public.b2b_client_snapshots (client_id, taken_at desc);

alter table public.b2b_clients enable row level security;
alter table public.b2b_client_snapshots enable row level security;
alter table private.b2b_client_keys enable row level security;
revoke all on public.b2b_clients, public.b2b_client_snapshots from anon, authenticated;
revoke all on private.b2b_client_keys from public, anon, authenticated;

/** A client as staff see it: never the stats key, only whether one is saved. */
create or replace function private.b2b_client_row(c public.b2b_clients) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select to_jsonb(c) - 'created_by' || jsonb_build_object(
    'has_key', exists (select 1 from private.b2b_client_keys k where k.client_id = c.id),
    'latest', (select to_jsonb(s) - 'created_by' - 'client_id' from public.b2b_client_snapshots s where s.client_id = c.id order by s.taken_at desc, s.id desc limit 1))
$$;
revoke execute on function private.b2b_client_row(public.b2b_clients) from public, anon, authenticated;

create or replace function public.admin_clients_list() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('analytics.view');
  return coalesce((select jsonb_agg(private.b2b_client_row(c) order by (c.status = 'archived'), c.created_at) from public.b2b_clients c), '[]'::jsonb);
end $$;

/** One client + its history: the last snapshot of each day for the past 180 days (for the graph). */
create or replace function public.admin_client_detail(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare c public.b2b_clients;
begin
  perform private.admin_require('analytics.view');
  select * into c from public.b2b_clients where id = p_id;
  if c.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'client', private.b2b_client_row(c),
    'history', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'users', users, 'paying', paying, 'active_7d', active_7d) order by d)
                  from (select distinct on (taken_at::date) taken_at::date d, users, paying, active_7d
                          from public.b2b_client_snapshots where client_id = p_id and taken_at > now() - interval '180 days'
                         order by taken_at::date, taken_at desc, id desc) h), '[]'::jsonb),
    'month_ago', (select jsonb_build_object('users', users, 'paying', paying, 'active_7d', active_7d, 'taken_at', taken_at)
                    from public.b2b_client_snapshots where client_id = p_id and taken_at <= now() - interval '28 days' order by taken_at desc limit 1));
end $$;

create or replace function public.admin_client_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare cid uuid := nullif(p->>'id', '')::uuid; before jsonb; em text := nullif(lower(btrim(p->>'contact_email')), '');
  web text := nullif(btrim(p->>'website'), ''); adm text := nullif(btrim(p->>'admin_url'), ''); st text := nullif(btrim(p->>'stats_url'), '');
  k text := nullif(btrim(p->>'stats_key'), '');
begin
  perform private.admin_require('users.manage');
  perform private.admin_rate('clients.save', 60);
  if char_length(btrim(coalesce(p->>'name', ''))) < 2 then raise exception 'name_required' using errcode = '22023'; end if;
  if adm is null or adm !~ '^https://[^\s/]+' then raise exception 'bad_admin_url' using errcode = '22023'; end if;
  if web is not null and web !~ '^https://[^\s/]+' then raise exception 'bad_website' using errcode = '22023'; end if;
  if st is not null and st !~ '^https://[^\s/]+' then raise exception 'bad_stats_url' using errcode = '22023'; end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_email' using errcode = '22023'; end if;
  if k is not null and char_length(k) not between 16 and 200 then raise exception 'bad_key' using errcode = '22023'; end if;
  if cid is null then
    insert into public.b2b_clients (name, website, admin_url, stats_url, contact_name, contact_email, notes, created_by)
    values (btrim(p->>'name'), web, adm, st, nullif(btrim(p->>'contact_name'), ''), em, nullif(btrim(p->>'notes'), ''), auth.uid())
    returning id into cid;
    perform private.audit('client.create', null, null, jsonb_build_object('client', cid, 'name', p->>'name'), 'New B2B client', cid::text);
  else
    select private.b2b_client_row(c) - 'latest' into before from public.b2b_clients c where id = cid;
    if before is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    update public.b2b_clients set name = btrim(p->>'name'), website = web, admin_url = adm, stats_url = st,
      contact_name = nullif(btrim(p->>'contact_name'), ''), contact_email = em, notes = nullif(btrim(p->>'notes'), ''),
      status = case when p->>'status' in ('active', 'paused', 'archived') then p->>'status' else status end,
      last_error = case when st is distinct from stats_url then null else last_error end, updated_at = now()
     where id = cid;
  end if;
  if k is not null then
    insert into private.b2b_client_keys (client_id, stats_key) values (cid, k)
    on conflict (client_id) do update set stats_key = excluded.stats_key, updated_at = now();
  elsif coalesce((p->>'clear_key')::boolean, false) or st is null then
    delete from private.b2b_client_keys where client_id = cid;
  end if;
  if before is not null then
    perform private.audit('client.update', null, before, (select private.b2b_client_row(c) - 'latest' from public.b2b_clients c where id = cid), 'B2B client edited', cid::text);
  end if;
  return cid;
end $$;

/** Numbers typed by staff (for a client whose platform has no stats link yet). */
create or replace function public.admin_client_manual_snapshot(p_id uuid, p_users integer, p_paying integer, p_active_7d integer, p_note text default null)
returns void language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('users.manage');
  perform private.admin_rate('clients.numbers', 60);
  if not exists (select 1 from public.b2b_clients where id = p_id) then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_users is null or p_users < 0 or coalesce(p_paying, 0) < 0 or coalesce(p_active_7d, 0) < 0 or coalesce(p_paying, 0) > p_users or coalesce(p_active_7d, 0) > p_users
    then raise exception 'bad_numbers' using errcode = '22023'; end if;
  insert into public.b2b_client_snapshots (client_id, source, users, paying, active_7d, data, created_by)
  values (p_id, 'manual', p_users, p_paying, p_active_7d, jsonb_build_object('note', nullif(left(btrim(coalesce(p_note, '')), 300), '')), auth.uid());
  perform private.audit('client.numbers', null, null, jsonb_build_object('client', p_id, 'users', p_users, 'paying', p_paying, 'active_7d', p_active_7d), 'Client numbers entered', p_id::text);
end $$;

/** Staff may ask the server to fetch a client's live numbers now (the server route checks this first). */
create or replace function public.admin_client_can_refresh(p_id uuid) returns boolean
language plpgsql security definer set search_path = public, private, pg_temp as $$
begin
  perform private.admin_require('analytics.view');
  perform private.admin_rate('clients.refresh', 30);
  return exists (select 1 from public.b2b_clients c join private.b2b_client_keys k on k.client_id = c.id where c.id = p_id and c.stats_url is not null);
end $$;

-- ── server side (service role) ──────────────────────────────────────────────────────────────────

/** Where and how to fetch live numbers: one client, or every active client with a stats link (daily job). */
create or replace function public.b2b_client_targets(p_id uuid default null) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'stats_url', c.stats_url, 'stats_key', k.stats_key)), '[]'::jsonb)
    from public.b2b_clients c join private.b2b_client_keys k on k.client_id = c.id
   where c.stats_url is not null and (case when p_id is null then c.status = 'active' else c.id = p_id end)
$$;

/** Store a fetched result (numbers) or the reason it failed. */
create or replace function public.b2b_client_record(p_id uuid, p_data jsonb, p_error text default null) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare n_users int; n_paying int; n_active int; n_new int;
begin
  if p_error is not null or p_data is null then
    update public.b2b_clients set last_checked_at = now(), last_error = left(coalesce(p_error, 'no data'), 300) where id = p_id;
    return;
  end if;
  n_users := greatest((p_data #>> '{users,total}')::numeric, 0)::int;
  n_paying := greatest(coalesce((p_data #>> '{paying,subscribers}')::numeric, 0), 0)::int;
  n_active := greatest(coalesce((p_data #>> '{users,active_7d}')::numeric, 0), 0)::int;
  n_new := greatest(coalesce((p_data #>> '{users,new_30d}')::numeric, 0), 0)::int;
  insert into public.b2b_client_snapshots (client_id, source, users, paying, active_7d, new_30d, data)
  values (p_id, 'auto', n_users, n_paying, n_active, n_new, p_data);
  update public.b2b_clients set last_checked_at = now(), last_error = null where id = p_id;
  -- keep at most one automatic snapshot per hour per client
  delete from public.b2b_client_snapshots s where s.client_id = p_id and s.source = 'auto' and s.taken_at > now() - interval '1 hour'
     and s.id <> (select max(id) from public.b2b_client_snapshots where client_id = p_id and source = 'auto');
end $$;

/**
 * This platform's own summary (format "parle7-stats/1"), served to the main Parlé 7 admin by /api/platform/stats when the
 * deployment has PLATFORM_STATS_KEY. Counts only — never names, e-mails or ids. Money in minor units.
 */
create or replace function public.platform_stats() returns jsonb
language sql stable security definer set search_path = public, private, auth, pg_temp as $$
  with t as (select (now() at time zone 'America/Toronto')::date today),
  lvl as (select user_id, avg(nclc_mean) m from public.level_estimates group by user_id)
  select jsonb_build_object(
    'format', 'parle7-stats/1',
    'generated_at', now(),
    'users', jsonb_build_object(
      'total', (select count(*) from public.profiles),
      'new_7d', (select count(*) from auth.users u join public.profiles p on p.id = u.id where u.created_at > now() - interval '7 days'),
      'new_30d', (select count(*) from auth.users u join public.profiles p on p.id = u.id where u.created_at > now() - interval '30 days'),
      'active_today', (select count(distinct user_id) from public.learning_sessions, t where day = t.today),
      'active_7d', (select count(distinct user_id) from public.learning_sessions, t where day > t.today - 7),
      'active_30d', (select count(distinct user_id) from public.learning_sessions, t where day > t.today - 30)),
    'paying', jsonb_build_object(
      'subscribers', (select count(distinct user_id) from public.billing_subscriptions where status in ('active', 'trialing', 'past_due') and livemode),
      'complimentary', (select count(distinct user_id) from public.billing_entitlements where entitlement_type = 'manual' and status = 'active' and revoked_at is null
                          and starts_at <= now() and (expires_at is null or expires_at > now()))),
    'revenue', jsonb_build_object(
      'currency', coalesce((select currency from public.billing_payments where status = 'succeeded' and livemode order by created_at desc limit 1), 'cad'),
      'last_30d', (select coalesce(sum(amount - coalesce(amount_refunded, 0)), 0) from public.billing_payments
                    where status in ('succeeded', 'partially_refunded') and livemode and coalesce(paid_at, created_at) > now() - interval '30 days')),
    'learning', jsonb_build_object(
      'minutes_7d', (select round(coalesce(sum(active_seconds), 0) / 60.0) from public.learning_sessions, t where day > t.today - 7),
      'practice_7d', (select count(*) from public.practice_results where created_at > now() - interval '7 days'),
      'avg_nclc', (select round(avg(m)::numeric, 1) from lvl),
      'at_nclc7', (select count(*) from lvl where m >= 7)),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d,
                 'new', (select count(*) from auth.users u join public.profiles p on p.id = u.id where (u.created_at at time zone 'America/Toronto')::date = d),
                 'active', (select count(distinct user_id) from public.learning_sessions where day = d)) order by d), '[]'::jsonb)
                from t, generate_series(t.today - 29, t.today, interval '1 day') g(dd), lateral (select dd::date d) x))
$$;

revoke execute on function public.b2b_client_targets(uuid), public.b2b_client_record(uuid, jsonb, text), public.platform_stats() from public, anon, authenticated;
grant execute on function public.b2b_client_targets(uuid), public.b2b_client_record(uuid, jsonb, text), public.platform_stats() to service_role;
revoke execute on function public.admin_clients_list(), public.admin_client_detail(uuid), public.admin_client_save(jsonb),
  public.admin_client_manual_snapshot(uuid, integer, integer, integer, text), public.admin_client_can_refresh(uuid) from public, anon;
grant execute on function public.admin_clients_list(), public.admin_client_detail(uuid), public.admin_client_save(jsonb),
  public.admin_client_manual_snapshot(uuid, integer, integer, integer, text), public.admin_client_can_refresh(uuid) to authenticated;

-- refresh every client with a stats link every 6 hours (the admin page also has "Refresh now")
select cron.schedule('b2b-clients-sync', '17 */6 * * *', $job$
  select net.http_post(
    url := 'https://www.parle7.com/api/clients/sync',
    headers := jsonb_build_object('content-type', 'application/json', 'x-p7-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'p7_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000)
$job$);
