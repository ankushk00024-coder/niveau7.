-- A learner who pays one of our own low prices ($11 thank-you, New Year) belongs to no creator: no commission, not in their counts.
-- Every creator number comes from referral_attributions, so the row is taken out (and kept in the log) the moment the offer is paid.
alter table public.referral_attribution_changes add column if not exists was jsonb;
alter table public.referral_attribution_changes drop constraint if exists referral_attribution_changes_via_check;
alter table public.referral_attribution_changes add constraint referral_attribution_changes_via_check check (via in ('link', 'code', 'offer'));

create or replace function private.offer_paid_no_creator() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  with gone as (delete from public.referral_attributions a where a.user_id = new.user_id returning a.*)
  insert into public.referral_attribution_changes (user_id, from_creator, to_creator, via, was) select g.user_id, g.creator_id, null, 'offer', to_jsonb(g) from gone g;
  return null;
end $$;
revoke all on function private.offer_paid_no_creator() from public, anon, authenticated;
drop trigger if exists offer_paid_no_creator on public.loyalty_offers;
create trigger offer_paid_no_creator after insert or update of paid_at on public.loyalty_offers for each row when (new.paid_at is not null) execute function private.offer_paid_no_creator();

/** A link opened or a code typed later doesn't bring them back. */
create or replace function private.offer_buyer_stays_out() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from public.loyalty_offers o where o.user_id = new.user_id and o.paid_at is not null) then return null; end if;
  return new;
end $$;
revoke all on function private.offer_buyer_stays_out() from public, anon, authenticated;
drop trigger if exists offer_buyer_stays_out on public.referral_attributions;
create trigger offer_buyer_stays_out before insert on public.referral_attributions for each row execute function private.offer_buyer_stays_out();

-- those who already paid such a price
with gone as (delete from public.referral_attributions a using public.loyalty_offers o where o.user_id = a.user_id and o.paid_at is not null returning a.*)
insert into public.referral_attribution_changes (user_id, from_creator, to_creator, via, was) select g.user_id, g.creator_id, null, 'offer', to_jsonb(g) from gone g;
