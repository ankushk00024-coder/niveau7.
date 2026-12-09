-- Creator dashboard (9 Dec 2026): a creator gets a private link (sent by staff on request, never automatically) that opens a
-- read-only page with ONLY their own numbers: link, codes, clicks, sign-ups, payers, sales and their commission.
-- No learner names or e-mails ever reach the creator (privacy policy). The link carries a random 32-byte key; only its sha256 is
-- stored. Sending a new link replaces the old one; staff can switch access off. Commission: % of what their learners paid
-- (after refunds) or a fixed amount per paying learner, set by staff per creator.

alter table public.creators
  add column if not exists commission_type text check (commission_type in ('percent', 'flat')),
  add column if not exists commission_percent numeric(5, 2) check (commission_percent is null or (commission_percent >= 0 and commission_percent <= 100)),
  add column if not exists commission_flat_cents integer check (commission_flat_cents is null or (commission_flat_cents >= 0 and commission_flat_cents <= 100000)),
  add column if not exists portal_token_hash text unique check (portal_token_hash is null or portal_token_hash ~ '^[0-9a-f]{64}$'),
  add column if not exists portal_sent_at timestamptz,
  add column if not exists portal_sent_to text,
  add column if not exists portal_seen_at timestamptz,
  add column if not exists portal_views integer not null default 0;

/** Commission earned so far, in cents (null when none is set). */
create or replace function private.creator_commission(cr public.creators, stats jsonb) returns bigint
language sql stable security definer set search_path = public, pg_temp as $$
  select case cr.commission_type
    when 'percent' then round(coalesce((stats->>'revenue')::numeric, 0) * coalesce(cr.commission_percent, 0) / 100)::bigint
    when 'flat' then (coalesce((stats->>'paid')::bigint, 0) * coalesce(cr.commission_flat_cents, 0))::bigint
    else null end
$$;
revoke execute on function private.creator_commission(public.creators, jsonb) from public, anon, authenticated;

/** What staff see about a creator (never the dashboard key). */
create or replace function private.creator_public_row(cr public.creators) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select to_jsonb(cr) - 'portal_token_hash' || jsonb_build_object('portal_active', cr.portal_token_hash is not null)
$$;
revoke execute on function private.creator_public_row(public.creators) from public, anon, authenticated;

-- ── staff ───────────────────────────────────────────────────────────────────────────────────────

create or replace function public.admin_creator_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; cid uuid := nullif(p->>'id', '')::uuid; before jsonb; s text := lower(btrim(coalesce(p->>'slug', '')));
  ctype text := nullif(p->>'commission_type', ''); cpct numeric := nullif(p->>'commission_percent', '')::numeric;
  cflat integer := nullif(p->>'commission_flat_cents', '')::integer; em text := nullif(lower(btrim(p->>'email')), '');
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('creators.save', 60);
  if char_length(btrim(coalesce(p->>'name', ''))) < 2 then raise exception 'name_required' using errcode = '22023'; end if;
  if em is not null and em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad_email' using errcode = '22023'; end if;
  if ctype is not null and ctype not in ('percent', 'flat') then raise exception 'bad_commission' using errcode = '22023'; end if;
  if ctype = 'percent' and (cpct is null or cpct < 0 or cpct > 100) then raise exception 'bad_commission' using errcode = '22023'; end if;
  if ctype = 'flat' and (cflat is null or cflat < 0 or cflat > 100000) then raise exception 'bad_commission' using errcode = '22023'; end if;
  if cid is null then
    if s !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' then raise exception 'bad_slug' using errcode = '22023'; end if;
    if exists (select 1 from creators where slug = s) then raise exception 'slug_taken' using errcode = '23505'; end if;
    insert into creators (name, slug, bio, handle, email, notes, commission_type, commission_percent, commission_flat_cents, created_by)
    values (btrim(p->>'name'), s, nullif(btrim(p->>'bio'), ''), nullif(btrim(p->>'handle'), ''), em, nullif(btrim(p->>'notes'), ''),
      ctype, case when ctype = 'percent' then cpct end, case when ctype = 'flat' then cflat end, auth.uid())
    returning id into cid;
    perform private.audit('creator.create', null, null, jsonb_build_object('creator', cid, 'name', p->>'name', 'slug', s), 'New creator', cid::text);
  else
    select private.creator_public_row(c) into before from creators c where id = cid;
    if before is null then raise exception 'not_found' using errcode = 'P0002'; end if;
    update creators set name = btrim(p->>'name'), bio = nullif(btrim(p->>'bio'), ''), handle = nullif(btrim(p->>'handle'), ''),
      email = em, notes = nullif(btrim(p->>'notes'), ''),
      commission_type = ctype, commission_percent = case when ctype = 'percent' then cpct end, commission_flat_cents = case when ctype = 'flat' then cflat end,
      status = case when p->>'status' in ('active', 'paused', 'archived') then p->>'status' else status end, updated_at = now()
     where id = cid;
    -- archiving a creator also closes their dashboard
    update creators set portal_token_hash = null where id = cid and status = 'archived';
    perform private.audit('creator.update', null, before, (select private.creator_public_row(c) from creators c where id = cid), 'Creator edited', cid::text);
  end if;
  return cid;
end $$;

create or replace function public.admin_creator_detail(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare cr public.creators; st jsonb;
begin
  perform private.admin_require('analytics.view');
  select * into cr from creators where id = p_id;
  if cr.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  st := private.creator_stats(cr.id);
  return jsonb_build_object(
    'creator', private.creator_public_row(cr),
    'stats', st,
    'commission', private.creator_commission(cr, st),
    'codes', coalesce((select jsonb_agg(private.code_row(c) order by c.created_at desc) from referral_codes c where c.creator_id = cr.id), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'clicks', (select count(*) from referral_clicks k where k.creator_id = cr.id and k.day = d::date),
        'signups', (select count(*) from referral_attributions a where a.creator_id = cr.id and a.new_account and a.created_at::date = d::date),
        'paid', (select count(*) from referral_redemptions r where r.creator_id = cr.id and r.created_at::date = d::date)) order by d)
      from generate_series(current_date - 29, current_date, interval '1 day') d),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s, 'clicks', n) order by n desc)
      from (select coalesce(source, 'direct') s, count(*) n from referral_clicks where creator_id = cr.id group by 1) x), '[]'::jsonb),
    'learners', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'name', pr.display_name, 'email', private.user_email(a.user_id), 'joined_at', a.created_at,
        'account_created', u.created_at, 'via', a.via, 'source', a.source, 'new_account', a.new_account,
        'code', (select code from referral_codes where id = a.code_id),
        'plan_status', private.plan_status(a.user_id),
        'plan_id', (select s.plan_id from billing_subscriptions s where s.user_id = a.user_id order by s.created_at desc limit 1),
        'subscription_status', (select s.status from billing_subscriptions s where s.user_id = a.user_id order by s.created_at desc limit 1),
        'paid_total', coalesce((select sum(p.amount - p.amount_refunded) from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'), 0),
        'discount', coalesce((select sum(r.amount_discount) from referral_redemptions r where r.user_id = a.user_id and r.creator_id = cr.id), 0),
        'first_paid_at', (select min(p.created_at) from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'))
        order by a.created_at desc)
      from referral_attributions a left join profiles pr on pr.id = a.user_id left join auth.users u on u.id = a.user_id
      where a.creator_id = cr.id), '[]'::jsonb));
end $$;

/**
 * Staff create a new dashboard key for a creator (the server made the key and passes only its hash). The previous link stops
 * working. p_sent_to = the address the server is about to e-mail, or null when staff only copy the link.
 */
create or replace function public.admin_creator_portal_issue(p_id uuid, p_hash text, p_sent_to text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text; cr public.creators;
begin
  r := private.admin_require('premium.grant');
  perform private.admin_rate('creators.portal', 20);
  if p_hash !~ '^[0-9a-f]{64}$' then raise exception 'validation' using errcode = '22023'; end if;
  select * into cr from creators where id = p_id for update;
  if cr.id is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if cr.status = 'archived' then raise exception 'locked' using errcode = '22023'; end if;
  if p_sent_to is not null and (cr.email is null or lower(p_sent_to) <> cr.email) then raise exception 'no_email' using errcode = '22023'; end if;
  update creators set portal_token_hash = p_hash, portal_sent_at = case when p_sent_to is not null then now() else portal_sent_at end,
    portal_sent_to = coalesce(p_sent_to, portal_sent_to), updated_at = now() where id = p_id;
  perform private.audit(case when p_sent_to is null then 'creator.portal_link' else 'creator.portal_sent' end, null, null,
    jsonb_build_object('creator', p_id, 'sent_to', p_sent_to), 'Creator dashboard link', p_id::text);
  return jsonb_build_object('name', cr.name, 'email', cr.email);
end $$;

create or replace function public.admin_creator_portal_revoke(p_id uuid) returns void
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare r text;
begin
  r := private.admin_require('premium.grant');
  update creators set portal_token_hash = null, updated_at = now() where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform private.audit('creator.portal_revoke', null, null, jsonb_build_object('creator', p_id), 'Creator dashboard switched off', p_id::text);
end $$;

-- ── the creator's own dashboard (server route only, by key hash) ──────────────────────────────────

create or replace function public.creator_portal(p_hash text) returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare cr public.creators; st jsonb;
begin
  if p_hash !~ '^[0-9a-f]{64}$' then return null; end if;
  select * into cr from creators where portal_token_hash = p_hash and status <> 'archived';
  if cr.id is null then return null; end if;
  update creators set portal_seen_at = now(), portal_views = portal_views + 1 where id = cr.id;
  st := private.creator_stats(cr.id);
  return jsonb_build_object(
    'creator', jsonb_build_object('name', cr.name, 'handle', cr.handle, 'slug', cr.slug, 'status', cr.status, 'since', cr.created_at),
    'commission', jsonb_build_object('type', cr.commission_type, 'percent', cr.commission_percent, 'flat_cents', cr.commission_flat_cents,
      'earned', private.creator_commission(cr, st)),
    'stats', st - 'last_activity' || jsonb_build_object('updated_at', now()),
    'codes', coalesce((select jsonb_agg(x.j - 'id' - 'creator_id' - 'stripe_promotion_code_id' - 'stripe_active' - 'livemode' - 'last_error' - 'created_by' - 'updated_at' - 'status'
        order by (x.j->>'state' = 'active') desc, x.j->>'created_at' desc)
      from (select private.code_row(c) j from referral_codes c where c.creator_id = cr.id and c.status not in ('error', 'pending')) x), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'clicks', (select count(*) from referral_clicks k where k.creator_id = cr.id and k.day = d::date),
        'signups', (select count(*) from referral_attributions a where a.creator_id = cr.id and a.new_account and a.created_at::date = d::date),
        'paid', (select count(*) from referral_redemptions r where r.creator_id = cr.id and r.created_at::date = d::date)) order by d)
      from generate_series(current_date - 29, current_date, interval '1 day') d),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s, 'clicks', n) order by n desc)
      from (select coalesce(source, 'direct') s, count(*) n from referral_clicks where creator_id = cr.id group by 1) x), '[]'::jsonb),
    -- people who joined, without anything that identifies them
    'joins', coalesce((select jsonb_agg(j order by j->>'day' desc) from (
        select jsonb_build_object(
          'day', a.created_at::date, 'via', a.via, 'source', a.source, 'new_account', a.new_account,
          'plan_id', (select s.plan_id from billing_subscriptions s where s.user_id = a.user_id order by s.created_at desc limit 1),
          'paid_total', coalesce((select sum(p.amount - p.amount_refunded) from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded') and p.created_at >= a.created_at - interval '1 hour'), 0)) j
        from referral_attributions a where a.creator_id = cr.id order by a.created_at desc limit 200) y), '[]'::jsonb));
end $$;

revoke execute on function public.creator_portal(text) from public, anon, authenticated;
grant execute on function public.creator_portal(text) to service_role;
revoke execute on function public.admin_creator_portal_issue(uuid, text, text), public.admin_creator_portal_revoke(uuid) from public, anon;
grant execute on function public.admin_creator_portal_issue(uuid, text, text), public.admin_creator_portal_revoke(uuid) to authenticated;
