-- A creator sees what they have earned with us in total (Jatin, 27 Dec): the commission staff already see on the creator's page.
-- Still never revenue, sales, plans or amounts paid. No commission set = no earnings shown.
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
    'stats', jsonb_build_object('clicks', st->'clicks', 'visitors', st->'visitors', 'signups', st->'signups', 'joined', st->'joined',
                                'paid', st->'paid', 'code_uses', st->'code_uses', 'updated_at', now()),
    -- their own money only; the percentage is never sent next to it (the two together would give Parlé 7's revenue)
    'earnings', case when cr.commission_type is not null then jsonb_build_object('total_cents', private.creator_commission(cr, st),
                  'each_cents', case when cr.commission_type = 'flat' then cr.commission_flat_cents end) end,
    'codes', coalesce((select jsonb_agg(jsonb_build_object('code', x.j->'code', 'state', x.j->'state', 'uses', x.j->'uses',
          'discount_type', x.j->'discount_type', 'percent_off', x.j->'percent_off', 'amount_off_cents', x.j->'amount_off_cents', 'currency', x.j->'currency',
          'duration', x.j->'duration', 'duration_months', x.j->'duration_months', 'applies_to', x.j->'applies_to', 'first_time_only', x.j->'first_time_only',
          'max_redemptions', x.j->'max_redemptions', 'starts_at', x.j->'starts_at', 'expires_at', x.j->'expires_at', 'created_at', x.j->'created_at')
        order by (x.j->>'state' = 'active') desc, x.j->>'created_at' desc)
      from (select private.code_row(c) j from referral_codes c where c.creator_id = cr.id and c.status not in ('error', 'pending')) x), '[]'::jsonb),
    'daily', (select jsonb_agg(jsonb_build_object('day', d::date,
        'clicks', (select count(*) from referral_clicks k where k.creator_id = cr.id and k.day = d::date),
        'signups', (select count(*) from referral_attributions a where a.creator_id = cr.id and a.new_account and a.created_at::date = d::date),
        'paid', (select count(*) from referral_redemptions r where r.creator_id = cr.id and r.created_at::date = d::date)) order by d)
      from generate_series(current_date - 29, current_date, interval '1 day') d),
    'sources', coalesce((select jsonb_agg(jsonb_build_object('source', s, 'clicks', n) order by n desc)
      from (select coalesce(source, 'direct') s, count(*) n from referral_clicks where creator_id = cr.id group by 1) x), '[]'::jsonb),
    -- people who joined: day, how, and whether they pay — no plan, no amount, nothing identifying
    'joins', coalesce((select jsonb_agg(j order by j->>'day' desc) from (
        select jsonb_build_object(
          'day', a.created_at::date, 'via', a.via, 'source', a.source, 'new_account', a.new_account,
          'paying', exists (select 1 from billing_payments p where p.user_id = a.user_id and p.status in ('succeeded', 'partially_refunded')
                            and p.amount > p.amount_refunded and p.created_at >= a.created_at - interval '1 hour')) j
        from referral_attributions a where a.creator_id = cr.id order by a.created_at desc limit 200) y), '[]'::jsonb));
end $$;

revoke execute on function public.creator_portal(text) from public, anon, authenticated;
grant execute on function public.creator_portal(text) to service_role;
