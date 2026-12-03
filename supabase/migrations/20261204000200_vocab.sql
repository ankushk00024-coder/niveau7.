-- Parlé 7 · Vocabulary: one spaced-repetition card per word the learner has met (FSRS state as JSON).
-- Learners write only through vocab_sync (their own rows, validated, at most 100 per call).

create table public.vocab_cards (
  user_id uuid not null references public.profiles(id) on delete cascade,
  word_id text not null check (word_id ~ '^[a-z]{2,20}\.[a-z0-9]{2,30}$'),
  card jsonb not null check (jsonb_typeof(card) = 'object' and pg_column_size(card) < 2000),
  due timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, word_id)
);
create index vocab_cards_due on public.vocab_cards (user_id, due);
alter table public.vocab_cards enable row level security;
create policy "vocab_cards: own or staff read" on public.vocab_cards for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
revoke insert, update, delete, truncate on public.vocab_cards from anon, authenticated;

/** Save cards after a session: [{ word_id, card, due }, …] (≤ 100). Older updates never overwrite newer ones. */
create or replace function public.vocab_sync(p jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 100 then raise exception 'validation' using errcode = '22023'; end if;
  insert into public.vocab_cards as v (user_id, word_id, card, due, updated_at)
  select uid, x->>'word_id', x->'card', (x->>'due')::timestamptz, now()
    from jsonb_array_elements(p) x
   where (x->>'word_id') ~ '^[a-z]{2,20}\.[a-z0-9]{2,30}$' and jsonb_typeof(x->'card') = 'object'
  on conflict (user_id, word_id) do update set card = excluded.card, due = excluded.due, updated_at = now()
   where coalesce((excluded.card->>'last_review')::timestamptz, now()) >= coalesce((v.card->>'last_review')::timestamptz, '-infinity');
  get diagnostics n = row_count;
  return n;
end $$;

/** All the learner's cards as { word_id: card }. */
create or replace function public.vocab_get() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(word_id, card), '{}'::jsonb) from public.vocab_cards where user_id = auth.uid()
$$;

revoke execute on function public.vocab_sync(jsonb), public.vocab_get() from public, anon;
grant execute on function public.vocab_sync(jsonb), public.vocab_get() to authenticated;
