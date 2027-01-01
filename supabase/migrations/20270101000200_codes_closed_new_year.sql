-- While the New Year price is on, creators' codes are closed: no creator offer is shown or applied. They reopen by themselves when the week ends (or staff switch it off).
-- Creators' links keep counting, so people who join through them still belong to the creator.
create or replace function private.referral_live_code(p_creator uuid) returns public.referral_codes language sql stable security definer set search_path to 'public', 'pg_temp' as $$
  select c.* from public.referral_codes c
   where c.creator_id = p_creator and c.status = 'active' and c.starts_at <= now() and (c.expires_at is null or c.expires_at > now())
     and (c.max_redemptions is null or (select count(*) from public.referral_redemptions r where r.code_id = c.id) < c.max_redemptions)
     and public.new_year_public() is null
   order by c.created_at desc limit 1
$$;
