-- Actual revenue: what learners paid (after refunds) minus the referral bonus promised to creators.
-- Same rules as private.creator_commission: a percentage of every payment, or a fixed amount once per paying learner. Live payments only.
-- A fixed bonus is counted on the day of the learner's first payment. All bonuses promised so far count, paid out or not.
create or replace function public.admin_net_revenue(p_from date, p_to date, p_tz text)
returns jsonb language plpgsql stable security definer set search_path to 'public', 'private', 'pg_temp' as $$
declare tz text := coalesce(nullif(p_tz, ''), 'America/Toronto'); today date; f date; t date;
begin
  perform private.admin_require('analytics.view');
  begin today := (now() at time zone tz)::date; exception when others then tz := 'America/Toronto'; today := (now() at time zone tz)::date; end;
  t := least(coalesce(p_to, today), today); f := greatest(coalesce(p_from, t - 29), t - 400);
  return (
    with pay as (
      select id, user_id, created_at, (coalesce(paid_at, created_at) at time zone tz)::date as d, coalesce(paid_at, created_at) as at, amount - coalesce(amount_refunded, 0) as net
        from billing_payments where livemode and status in ('succeeded', 'partially_refunded')),
    owed as (
      select p.d, a.creator_id, p.user_id, p.net,
             case c.commission_type
               when 'percent' then p.net * coalesce(c.commission_percent, 0) / 100
               when 'flat' then case when row_number() over (partition by a.user_id order by p.at, p.id) = 1 then coalesce(c.commission_flat_cents, 0) else 0 end
               else 0 end::numeric as bonus
        from referral_attributions a join creators c on c.id = a.creator_id
        join pay p on p.user_id = a.user_id and p.created_at >= a.created_at - interval '1 hour'),
    days as (
      select g::date as d, coalesce((select sum(net) from pay where pay.d = g::date), 0) as rev, coalesce((select sum(bonus) from owed where owed.d = g::date), 0) as bonus
        from generate_series(f, t, interval '1 day') g),
    per as (
      select c.id, c.commission_type, coalesce(sum(o.net), 0) as rev, round(coalesce(sum(o.bonus), 0)) as bonus, count(distinct o.user_id) as payers
        from creators c left join owed o on o.creator_id = c.id group by c.id)
    select jsonb_build_object(
      'range', (select jsonb_build_object('revenue', sum(rev), 'bonus', round(sum(bonus)), 'net', sum(rev) - round(sum(bonus))) from days),
      'all_time', (select jsonb_build_object('revenue', r, 'bonus', b, 'net', r - b)
                     from (select coalesce((select sum(net) from pay), 0) r, coalesce((select sum(bonus) from per), 0) b) x),
      'series', (select jsonb_agg(jsonb_build_object('day', d, 'net', rev - round(bonus)) order by d) from days),
      'creators', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'bonus', bonus, 'net', rev - bonus)) from per), '[]'::jsonb),
      -- creators who already bring in money but have no bonus set: their share is missing above
      'not_set', (select count(*) from per where commission_type is null and payers > 0)));
end $$;
revoke all on function public.admin_net_revenue(date, date, text) from public, anon;
grant execute on function public.admin_net_revenue(date, date, text) to authenticated;
