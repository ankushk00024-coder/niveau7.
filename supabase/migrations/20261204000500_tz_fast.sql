-- QA BUG-01: private.tz_of() checked the zone against pg_timezone_names, a view that expands every zone on each call
-- (~300 ms in production). The streak trigger and the reminder claim call it per learner, so the 15-minute reminder job
-- grew linearly with users (1,000 learners ≈ 35 s on staging). Validate by trying the zone instead (microseconds).
create or replace function private.tz_valid(tz text)
returns boolean language plpgsql stable set search_path = '' as $$
begin
  if tz is null or tz = '' or length(tz) > 64 then return false; end if;
  perform now() at time zone tz;
  return true;
exception when others then
  return false;
end $$;

create or replace function private.tz_of(uid uuid)
returns text language sql stable set search_path = '' as $$
  select coalesce((select p.timezone from public.profiles p where p.id = uid and private.tz_valid(p.timezone)), 'America/Toronto')
$$;

revoke all on function private.tz_valid(text) from public, anon, authenticated;
