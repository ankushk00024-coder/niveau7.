-- A teacher's weekly hours are read in instructors.timezone, so it must be a real zone. "India" (typed by staff) was read as Toronto
-- time and a demo was booked at 10 pm in India for a teacher who is free 6:30 am to 12:30 pm.

/** The real zone behind what was typed, or null when it isn't certain (same idea as lib/instructors/zones.ts). */
create or replace function private.instr_zone(tz text) returns text language sql stable set search_path = '' as $$
  select case
    when lower(btrim(tz)) in ('india', 'inde', 'asia/calcutta') then 'Asia/Kolkata'
    when btrim(tz) = 'UTC' or (btrim(tz) like '%/%' and private.tz_valid(btrim(tz))) then btrim(tz) end $$;

create or replace function private.instr_zone_check() returns trigger language plpgsql set search_path = '' as $$
begin
  if nullif(btrim(new.timezone), '') is null then new.timezone := null; return new; end if;
  if private.instr_zone(new.timezone) is null then raise exception 'bad_timezone' using errcode = '22023'; end if;
  new.timezone := private.instr_zone(new.timezone);
  return new;
end $$;
revoke all on function private.instr_zone(text), private.instr_zone_check() from public, anon, authenticated;

update public.instructors set timezone = private.instr_zone(timezone) where timezone is not null and timezone is distinct from private.instr_zone(timezone);

drop trigger if exists instructors_zone on public.instructors;
create trigger instructors_zone before insert or update of timezone on public.instructors for each row execute function private.instr_zone_check();

-- Learners can see what the teacher's clock says at the session's time.
create or replace function private.instr_public(i public.instructors) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'slug', i.slug, 'name', i.name, 'headline', i.headline, 'photo_path', i.photo_path,
    'years_teaching', i.years_teaching, 'learners_taught', i.learners_taught, 'languages', to_jsonb(i.languages), 'specialties', to_jsonb(i.specialties),
    'levels', to_jsonb(i.levels), 'exams', to_jsonb(i.exams), 'formats', to_jsonb(i.formats), 'country', i.country, 'city', i.city, 'timezone', i.timezone,
    'featured', i.featured, 'highlights', to_jsonb(i.highlights),
    'from_cents', (select min((s->>'price_cents')::int) from jsonb_array_elements(i.services) s where s->>'kind' is distinct from 'recorded' and s->'hidden' is distinct from 'true' and (s->>'price_cents')::int > 0),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'reviews', (select count(*) from public.instructor_reviews r where r.instructor_id = i.id and not r.hidden),
    'learners', (select count(*) from public.instructor_threads t where t.instructor_id = i.id)) $$;
