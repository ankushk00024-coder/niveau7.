-- Admin → Money: what comes in, what goes out, budgets. Income, creators' bonuses and card fees are worked out from the records we
-- already have; staff add everything else by hand, set a budget per sector and can correct any automatic line. Amounts in Canadian cents.
-- Months are Toronto months. Everything goes through the functions below (perm subs.finance) and every change is in the audit log.
create table if not exists public.money_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('in', 'out')),
  sector text not null check (length(sector) between 2 and 40),
  title text not null check (length(title) between 2 and 80),
  cents bigint not null check (cents between 1 and 100000000),
  currency text not null default 'CAD' check (currency in ('CAD', 'USD', 'INR', 'EUR', 'GBP')), -- what it was billed in; cents above is always CAD
  orig_cents bigint check (orig_cents between 1 and 10000000000),
  starts date not null, -- the day of a one-time line, or the first day of a repeating one
  repeats text not null default 'once' check (repeats in ('once', 'monthly', 'yearly')),
  ends date,
  note text check (length(note) <= 300),
  by_admin uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends is null or ends >= starts)
);
-- a budget counts from its month on, until a newer one for the same sector (0 = no budget any more)
create table if not exists public.money_budgets (
  sector text not null check (length(sector) between 2 and 40),
  month date not null check (extract(day from month) = 1),
  cents bigint not null check (cents between 0 and 100000000),
  primary key (sector, month)
);
-- a correction to an automatic line: added on top, so payments that arrive later still count
create table if not exists public.money_fixes (
  month date not null check (extract(day from month) = 1),
  key text not null,
  delta bigint not null,
  note text check (length(note) <= 300),
  primary key (month, key)
);
-- bonuses really paid to creators. Not a cost of its own: the bonus is counted when it is earned.
create table if not exists public.money_creator_payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.creators(id),
  cents bigint not null check (cents between 1 and 100000000),
  paid_on date not null,
  note text check (length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists money_creator_payouts_creator on public.money_creator_payouts (creator_id);
create index if not exists money_entries_by_admin on public.money_entries (by_admin);
alter table public.money_entries enable row level security;
alter table public.money_budgets enable row level security;
alter table public.money_fixes enable row level security;
alter table public.money_creator_payouts enable row level security;
revoke all on public.money_entries, public.money_budgets, public.money_fixes, public.money_creator_payouts from anon, authenticated; -- no policies: functions only

create or replace function private.money_today() returns date language sql stable set search_path to '' as $$ select (now() at time zone 'America/Toronto')::date $$;
create or replace function private.money_month(p timestamptz) returns date language sql stable set search_path to '' as $$ select date_trunc('month', p at time zone 'America/Toronto')::date $$;

/** Automatic lines, one per month and source. Live payments only. Creators' bonus = the rules of admin_net_revenue. */
create or replace function private.money_auto() returns table (m date, kind text, sector text, key text, title text, calc bigint)
language sql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
  with pay as (
    select id, user_id, created_at, coalesce(paid_at, created_at) as at, plan_id, amount, amount - coalesce(amount_refunded, 0) as net, status
      from billing_payments where livemode and status in ('succeeded', 'partially_refunded', 'refunded')),
  owed as (
    select money_month(p.at) as m, a.creator_id,
           case c.commission_type
             when 'percent' then p.net * coalesce(c.commission_percent, 0) / 100
             when 'flat' then case when row_number() over (partition by a.user_id order by p.at, p.id) = 1 then coalesce(c.commission_flat_cents, 0) else 0 end
             else 0 end::numeric as bonus
      from referral_attributions a join creators c on c.id = a.creator_id
      join pay p on p.user_id = a.user_id and p.status <> 'refunded' and p.created_at >= a.created_at - interval '1 hour'),
  lesson as (
    select s.released_at as at, s.price_cents - instr_share(s.price_cents, s.commission_pct) as fee
      from instructor_sessions s left join instructor_orders o on o.id = s.order_id
      join instructor_payments p on p.id = coalesce(s.payment_id, o.payment_id) and p.livemode
     where s.pay_status in ('released', 'paid_out') and s.released_at is not null
    union all
    select released_at, price_cents - instr_share(price_cents, commission_pct) from instructor_earned where pay_status in ('released', 'paid_out') and released_at is not null),
  charged as (
    select at, amount from pay
    union all select paid_at, amount_cents from instructor_payments where livemode and status = 'paid' and paid_at is not null)
  select * from (
    select money_month(at), 'in', 'Learners'' plans', case when plan_id like 'pro%' then 'plan:pro' else 'plan:premium' end, case when plan_id like 'pro%' then 'Pro plans' else 'Premium plans' end, sum(net)::bigint
      from pay group by 1, 4, 5
    union all select money_month(at), 'in', 'Teachers', 'teacher:commission', 'Our share of lessons', sum(fee)::bigint from lesson group by 1
    union all select money_month(paid_at), 'in', 'Teachers', 'teacher:hosting', 'Teachers'' monthly fee', sum(amount_cents)::bigint from instructor_payments where kind = 'hosting' and livemode and status = 'paid' and paid_at is not null group by 1
    union all select o.m, 'out', 'Creators', 'creator:' || c.id, c.name, round(sum(o.bonus))::bigint from owed o join creators c on c.id = o.creator_id group by o.m, c.id, c.name
    union all select money_month(at), 'out', 'Payment fees', 'fees', 'Stripe card fees', sum(round(amount * 0.036) + 30)::bigint from charged group by 1) x (m, kind, sector, key, title, calc)
$$;

/** Automatic lines with their corrections + every date of the lines added by hand, up to p_to. */
create or replace function private.money_lines(p_to date) returns table (m date, d date, kind text, sector text, key text, title text, calc bigint, cents bigint, entry uuid)
language sql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
  select a.m, null::date, a.kind, a.sector, a.key, a.title, a.calc, a.calc + coalesce(f.delta, 0), null::uuid
    from money_auto() a left join money_fixes f on f.month = a.m and f.key = a.key
   where a.m <= p_to and (a.calc <> 0 or f.key is not null)
  union all
  select date_trunc('month', x.d)::date, x.d, e.kind, e.sector, e.id::text, e.title, null, e.cents, e.id
    from money_entries e
    cross join lateral generate_series(0, case when e.repeats = 'once' then 0 else (extract(year from age(p_to, e.starts)) * 12 + extract(month from age(p_to, e.starts)))::int + 1 end, case e.repeats when 'yearly' then 12 else 1 end) n
    cross join lateral (select (e.starts + make_interval(months => n))::date as d) x
   where x.d <= p_to and (e.ends is null or x.d <= e.ends)
$$;

create or replace function private.money_budget(p_month date) returns table (sector text, cents bigint) language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select b.sector, b.cents from (select distinct on (sector) sector, cents from public.money_budgets where month <= p_month order by sector, month desc) b where b.cents > 0
$$;

create or replace function public.admin_money(p_month date) returns jsonb language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare today date := money_today(); now_m date := date_trunc('month', today)::date; mm date;
begin
  perform admin_require('subs.finance');
  mm := date_trunc('month', least(greatest(coalesce(p_month, now_m), date '2024-01-01'), now_m + interval '24 months'))::date;
  return (
    with l as materialized (select * from money_lines((greatest(mm + interval '4 months', now_m + interval '1 month') - interval '1 day')::date)),
    owed as (select c.id, c.name, coalesce((select sum(cents) from l where l.key = 'creator:' || c.id and l.m <= now_m), 0) as owed,
                    coalesce((select sum(p.cents) from money_creator_payouts p where p.creator_id = c.id), 0) as paid from creators c)
    select jsonb_build_object(
      'month', mm, 'today', today,
      'lines', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('key', l.key, 'kind', l.kind, 'sector', l.sector, 'title', l.title, 'cents', l.cents, 'calc', l.calc, 'day', l.d,
                  'fixed', case when f.key is not null then true end, 'note', coalesce(e.note, f.note),
                  'entry', case when e.id is not null then jsonb_build_object('id', e.id, 'starts', e.starts, 'repeats', e.repeats, 'ends', e.ends, 'currency', e.currency, 'orig_cents', e.orig_cents) end))
                  order by l.cents desc, l.title)
                from l left join money_entries e on e.id = l.entry left join money_fixes f on f.month = l.m and f.key = l.key and l.entry is null where l.m = mm), '[]'),
      'history', (select jsonb_agg(jsonb_build_object('month', g::date, 'in', coalesce((select sum(cents) from l where l.m = g::date and l.kind = 'in'), 0), 'out', coalesce((select sum(cents) from l where l.m = g::date and l.kind = 'out'), 0)) order by g)
                    from generate_series(mm - interval '5 months', mm, interval '1 month') g),
      'ahead', (select jsonb_agg(jsonb_build_object('month', g::date, 'planned', coalesce((select sum(cents) from l where l.m = g::date and l.kind = 'out' and l.entry is not null), 0),
                         'budget', coalesce((select sum(cents) from money_budget(g::date)), 0)) order by g)
                    from generate_series(mm + interval '1 month', mm + interval '3 months', interval '1 month') g),
      'budgets', coalesce((select jsonb_object_agg(b.sector, b.cents) from money_budget(mm) b), '{}'),
      'sectors', jsonb_build_object('out', coalesce((select jsonb_agg(distinct s) from (select sector s from money_entries where kind = 'out' union select sector from money_budget(mm)) x), '[]'),
                                    'in', coalesce((select jsonb_agg(distinct sector) from money_entries where kind = 'in'), '[]')),
      'total', (select jsonb_build_object('in', coalesce(sum(cents) filter (where kind = 'in'), 0), 'out', coalesce(sum(cents) filter (where kind = 'out'), 0), 'since', min(m)) from l where l.m <= now_m),
      'creators', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'owed', owed, 'paid', paid) order by owed - paid desc, name) from owed where owed <> 0 or paid <> 0), '[]'),
      'payouts', coalesce((select jsonb_agg(x order by x->>'on' desc) from (select jsonb_strip_nulls(jsonb_build_object('id', p.id, 'name', c.name, 'cents', p.cents, 'on', p.paid_on, 'note', p.note)) x
                             from money_creator_payouts p join creators c on c.id = p.creator_id order by p.paid_on desc, p.created_at desc limit 12) y), '[]'),
      -- creators who bring paying learners but have no bonus set: their share is missing
      'not_set', (select count(distinct c.id) from creators c join referral_attributions a on a.creator_id = c.id
                    join billing_payments p on p.user_id = a.user_id and p.livemode and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour' where c.commission_type is null),
      -- learners paid us, but it belongs to the teachers until it is sent to them
      'held', (select coalesce(sum(v), 0) from (
                 select instr_share(s.price_cents, s.commission_pct) v from instructor_sessions s left join instructor_orders o on o.id = s.order_id
                   join instructor_payments p on p.id = coalesce(s.payment_id, o.payment_id) and p.livemode where s.pay_status in ('held', 'disputed', 'released')
                 union all select instr_share(x.cents, o.commission_pct) from instructor_orders o join instructor_payments p on p.id = o.payment_id and p.livemode cross join lateral instr_left(o) x where x.cents > 0
                 union all select instr_share(price_cents, commission_pct) from instructor_earned where pay_status in ('held', 'disputed', 'released')) h)));
end $$;

/** Add a line (no id) or change one. p.from (a month) on a repeating line: the change counts from that month, earlier months keep the old line. */
create or replace function public.admin_money_save(p jsonb) returns uuid language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare e money_entries; n money_entries; first_d date; f date := date_trunc('month', (p->>'from')::date)::date; old jsonb;
begin
  perform admin_require('subs.finance');
  if p->>'id' is not null then
    select * into e from money_entries where id = (p->>'id')::uuid for update;
    if e.id is null then raise exception 'not_found'; end if;
    old := to_jsonb(e);
  end if;
  begin
    n.kind := coalesce(e.kind, p->>'kind'); n.sector := btrim(regexp_replace(p->>'sector', '\s+', ' ', 'g')); n.title := btrim(p->>'title'); n.cents := (p->>'cents')::bigint;
    n.currency := coalesce(p->>'currency', 'CAD'); n.orig_cents := case when n.currency <> 'CAD' then (p->>'orig_cents')::bigint end;
    n.starts := (p->>'starts')::date; n.repeats := coalesce(p->>'repeats', 'once'); n.ends := case when n.repeats <> 'once' then (p->>'ends')::date end; n.note := nullif(btrim(p->>'note'), '');
    -- one spelling per sector
    n.sector := coalesce((select x.sector from (select sector from money_entries union select sector from money_budgets) x where lower(x.sector) = lower(n.sector) and x.sector <> n.sector limit 1), n.sector);
    if n.starts not between date '2024-01-01' and money_today() + 1830 then raise exception 'validation'; end if;
    if f is not null and e.id is not null and e.repeats <> 'once' and e.starts < f then
      select min(x.d) into first_d from (select (e.starts + make_interval(months => g))::date d from generate_series(0, 1200, case e.repeats when 'yearly' then 12 else 1 end) g) x where x.d >= f;
      if e.ends is not null and first_d > e.ends then raise exception 'validation'; end if;
      update money_entries set ends = f - 1, updated_at = now() where id = e.id;
      e.id := null; n.starts := first_d;
    end if;
    if e.id is null then
      insert into money_entries (kind, sector, title, cents, currency, orig_cents, starts, repeats, ends, note, by_admin)
      values (n.kind, n.sector, n.title, n.cents, n.currency, n.orig_cents, n.starts, n.repeats, n.ends, n.note, auth.uid()) returning * into n;
    else
      update money_entries set sector = n.sector, title = n.title, cents = n.cents, currency = n.currency, orig_cents = n.orig_cents, starts = n.starts, repeats = n.repeats, ends = n.ends, note = n.note, updated_at = now()
       where id = e.id returning * into n;
    end if;
  exception when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then raise exception 'validation';
  end;
  perform audit('money.save', null, old, to_jsonb(n), n.title, n.id::text);
  return n.id;
end $$;

/** Remove a line. p_from on a repeating line: it stops from that month, earlier months stay. */
create or replace function public.admin_money_delete(p_id uuid, p_from date) returns void language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare e money_entries; f date := date_trunc('month', p_from)::date;
begin
  perform admin_require('subs.finance');
  select * into e from money_entries where id = p_id for update;
  if e.id is null then raise exception 'not_found'; end if;
  if f is not null and e.repeats <> 'once' and e.starts < f then update money_entries set ends = least(coalesce(ends, f - 1), f - 1), updated_at = now() where id = e.id;
  else delete from money_entries where id = e.id; end if;
  perform audit('money.delete', null, to_jsonb(e), jsonb_build_object('from', f), e.title, e.id::text);
end $$;

/** Correct an automatic line: p_cents = what it should be now (null = back to the automatic number). */
create or replace function public.admin_money_fix(p_month date, p_key text, p_cents bigint, p_note text) returns void language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare a record; mm date := date_trunc('month', p_month)::date;
begin
  perform admin_require('subs.finance');
  select * into a from money_auto() x where x.m = mm and x.key = p_key;
  if a.key is null then raise exception 'not_found'; end if;
  if p_cents is not null and (p_cents < 0 or p_cents > 100000000 or length(p_note) > 300) then raise exception 'validation'; end if;
  if p_cents is null or p_cents = a.calc then delete from money_fixes where month = mm and key = p_key;
  else insert into money_fixes values (mm, p_key, p_cents - a.calc, nullif(btrim(p_note), '')) on conflict (month, key) do update set delta = excluded.delta, note = excluded.note; end if;
  perform audit('money.fix', null, jsonb_build_object('month', mm, 'line', a.title, 'cents', a.calc), jsonb_build_object('cents', coalesce(p_cents, a.calc)), nullif(btrim(p_note), ''), left(p_key, 120));
end $$;

/** Monthly budgets from p_month on: {"Marketing": 50000, …}; 0 removes one. */
create or replace function public.admin_money_budget(p_month date, p_budgets jsonb) returns void language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare mm date := date_trunc('month', p_month)::date; old jsonb;
begin
  perform admin_require('subs.finance');
  if mm is null or jsonb_typeof(p_budgets) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_budgets)) > 60 then raise exception 'validation'; end if;
  select jsonb_object_agg(b.sector, b.cents) into old from money_budget(mm) b;
  begin
    insert into money_budgets select btrim(k.key), mm, k.value::bigint from jsonb_each_text(p_budgets) k on conflict (sector, month) do update set cents = excluded.cents;
  exception when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then raise exception 'validation';
  end;
  perform audit('money.budget', null, old, p_budgets, 'From ' || to_char(mm, 'FMMonth YYYY'));
end $$;

/** Write down (or take back) a bonus you paid to a creator. */
create or replace function public.admin_money_creator_paid(p_creator uuid, p_cents bigint, p_on date, p_note text) returns void language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare c creators; i uuid;
begin
  perform admin_require('subs.finance');
  select * into c from creators where id = p_creator;
  if c.id is null then raise exception 'not_found'; end if;
  if p_cents is null or p_cents not between 1 and 100000000 or p_on is null or p_on not between date '2024-01-01' and money_today() + 1 or length(p_note) > 300 then raise exception 'validation'; end if;
  insert into money_creator_payouts (creator_id, cents, paid_on, note) values (c.id, p_cents, p_on, nullif(btrim(p_note), '')) returning id into i;
  perform audit('money.creator_paid', null, null, jsonb_build_object('creator', c.name, 'cents', p_cents, 'on', p_on), nullif(btrim(p_note), ''), i::text);
end $$;
create or replace function public.admin_money_creator_unpaid(p_id uuid) returns void language plpgsql security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare p money_creator_payouts;
begin
  perform admin_require('subs.finance');
  delete from money_creator_payouts where id = p_id returning * into p;
  if p.id is null then raise exception 'not_found'; end if;
  perform audit('money.creator_unpaid', null, to_jsonb(p), null, null, p_id::text);
end $$;

revoke all on function private.money_today(), private.money_month(timestamptz), private.money_auto(), private.money_lines(date), private.money_budget(date) from public, anon, authenticated;
revoke all on function public.admin_money(date), public.admin_money_save(jsonb), public.admin_money_delete(uuid, date), public.admin_money_fix(date, text, bigint, text), public.admin_money_budget(date, jsonb),
  public.admin_money_creator_paid(uuid, bigint, date, text), public.admin_money_creator_unpaid(uuid) from public, anon;
grant execute on function public.admin_money(date), public.admin_money_save(jsonb), public.admin_money_delete(uuid, date), public.admin_money_fix(date, text, bigint, text), public.admin_money_budget(date, jsonb),
  public.admin_money_creator_paid(uuid, bigint, date, text), public.admin_money_creator_unpaid(uuid) to authenticated;
