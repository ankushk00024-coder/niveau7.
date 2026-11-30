-- Parlé 7 · translate-to-English on practice questions.
-- Free learners get 5 translations in total; Premium is unlimited (a daily safety cap of 500 protects the AI key).
-- The /api/ai/translate route checks translate_status() first, translates (shared cache first), then calls
-- translate_take() with the learner's own JWT, so a failed translation never spends one of the 5.

create table public.translation_uses (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  n int not null default 0 check (n >= 0),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now()
);
alter table public.translation_uses enable row level security;
create policy "translation_uses: read own or staff" on public.translation_uses for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
-- no write policies: only translate_take() writes

-- shared cache of reviewed-by-nobody machine translations, keyed by sha256 of the French text; server (secret key) only
create table public.translation_cache (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  en jsonb not null check (jsonb_typeof(en) = 'array'),
  model text,
  created_at timestamptz not null default now()
);
alter table public.translation_cache enable row level security;
revoke all on public.translation_cache from anon, authenticated;

alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('writing','examiner','speaking','content','coach','pronunciation','translate'));

create or replace function public.translate_status() returns jsonb
language plpgsql stable security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select n into used from public.translation_uses where user_id = uid;
  return jsonb_build_object('premium', private.billing_has_access(uid), 'used', coalesce(used, 0), 'limit', 5);
end $$;

create or replace function public.translate_take() returns jsonb
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare uid uuid := auth.uid(); prem boolean; used int; today int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  prem := private.billing_has_access(uid);
  if prem then
    insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, 'translate', 1)
    on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
    returning n into today;
    select n into used from public.translation_uses where user_id = uid;
    return jsonb_build_object('allowed', today <= 500, 'premium', true, 'used', coalesce(used, 0), 'limit', 5);
  end if;
  insert into public.translation_uses as t (user_id, n) values (uid, 1)
  on conflict (user_id) do update set n = t.n + 1, last_at = now() where t.n < 5
  returning n into used;
  if used is null then
    return jsonb_build_object('allowed', false, 'premium', false, 'used', 5, 'limit', 5);
  end if;
  return jsonb_build_object('allowed', true, 'premium', false, 'used', used, 'limit', 5);
end $$;

revoke execute on function public.translate_status(), public.translate_take() from public, anon;
grant execute on function public.translate_status(), public.translate_take() to authenticated;
