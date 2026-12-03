-- Parlé 7 · Pro features: PDF question packs + AI full mock test quota.
-- Packs: metadata in public.pdf_packs, files in the private `pdf-packs` bucket. Staff (editors) upload and publish;
-- only Pro learners (or staff) can read a file — enforced by the storage policy, so a signed URL can't be made otherwise.

-- 1. AI quota: `mock` = generating the questions of a full mock test (Pro only)
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('writing','examiner','speaking','content','coach','pronunciation','translate','mock'));

create or replace function public.ai_quota_take(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); lim int; used int;
begin
  if uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if private.account_blocked(uid) then return false; end if;
  lim := case p_kind when 'writing' then 20 when 'speaking' then 20 when 'examiner' then 300 when 'coach' then 60 when 'pronunciation' then 15
                     when 'content' then case when public.is_editor() then 200 else 0 end
                     when 'mock' then case when private.billing_tier(uid) = 'pro' or public.is_editor() then 16 else 0 end
                     else 0 end;
  insert into public.ai_usage (user_id, day, kind, n) values (uid, current_date, p_kind, 1)
  on conflict (user_id, day, kind) do update set n = public.ai_usage.n + 1
  returning n into used;
  return used <= lim;
end $$;

-- 2. packs
create table public.pdf_packs (
  id uuid primary key default gen_random_uuid(),
  title_en text not null check (length(title_en) between 3 and 120),
  title_fr text not null check (length(title_fr) between 3 and 120),
  summary_en text not null default '' check (length(summary_en) <= 400),
  summary_fr text not null default '' check (length(summary_fr) <= 400),
  exam text not null default 'both' check (exam in ('TEF_CANADA','TCF_CANADA','both')),
  skill text not null default 'mixed' check (skill in ('listening','reading','writing','speaking','mixed')),
  level text not null default 'B1' check (level in ('A1','A2','B1','B2','C1')),
  pages int check (pages is null or pages between 1 and 500),
  questions int check (questions is null or questions between 0 and 2000),
  file_path text not null unique check (file_path ~ '^packs/[A-Za-z0-9._-]{1,120}\.pdf$'),
  size_bytes int check (size_bytes is null or size_bytes between 1 and 26214400),
  published boolean not null default false,
  sort int not null default 100,
  downloads int not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pdf_packs enable row level security;
create policy "pdf_packs: published or staff read" on public.pdf_packs for select to authenticated
  using (published or (select public.is_editor()));
revoke insert, update, delete, truncate on public.pdf_packs from anon, authenticated;
revoke all on public.pdf_packs from anon;

-- 3. who may download: Pro learners and staff
create or replace function public.pdf_access() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and not private.account_blocked((select auth.uid()))
     and (private.billing_tier((select auth.uid())) = 'pro' or public.is_editor())
$$;

-- 4. bucket (private, PDF only, 25 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pdf-packs', 'pdf-packs', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

create policy "pdf packs: pro or staff reads" on storage.objects for select to authenticated
  using (bucket_id = 'pdf-packs' and (select public.pdf_access()));
create policy "pdf packs: editors upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'pdf-packs' and (select public.is_editor()) and (storage.foldername(name))[1] = 'packs');
create policy "pdf packs: editors update" on storage.objects for update to authenticated
  using (bucket_id = 'pdf-packs' and (select public.is_editor()));
create policy "pdf packs: editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'pdf-packs' and (select public.is_editor()));

-- 5. learner: open a pack (checks access, counts the download, returns the file path to sign)
create or replace function public.pdf_pack_open(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare path text;
begin
  if (select auth.uid()) is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if not public.pdf_access() then raise exception 'pro_required' using errcode = '42501'; end if;
  update public.pdf_packs set downloads = downloads + 1 where id = p_id and (published or public.is_editor()) returning file_path into path;
  if path is null then raise exception 'not found' using errcode = 'P0002'; end if;
  return path;
end $$;

-- 6. staff: create / update / delete (audited)
create or replace function public.admin_pdf_pack_save(p jsonb) returns uuid
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare pid uuid := nullif(p->>'id', '')::uuid; before_ jsonb; after_ jsonb;
begin
  if auth.uid() is null or not public.is_editor() or private.account_blocked(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if pid is null then
    insert into public.pdf_packs (title_en, title_fr, summary_en, summary_fr, exam, skill, level, pages, questions, file_path, size_bytes, published, sort, created_by)
    values (trim(p->>'title_en'), trim(p->>'title_fr'), coalesce(trim(p->>'summary_en'), ''), coalesce(trim(p->>'summary_fr'), ''),
            coalesce(p->>'exam', 'both'), coalesce(p->>'skill', 'mixed'), coalesce(p->>'level', 'B1'),
            nullif(p->>'pages', '')::int, nullif(p->>'questions', '')::int, p->>'file_path', nullif(p->>'size_bytes', '')::int,
            coalesce((p->>'published')::boolean, false), coalesce(nullif(p->>'sort', '')::int, 100), auth.uid())
    returning id into pid;
    select to_jsonb(x) - 'downloads' into after_ from public.pdf_packs x where id = pid;
    perform private.audit('pdf_pack.create', null, null, after_, null, pid::text);
  else
    select to_jsonb(x) - 'downloads' into before_ from public.pdf_packs x where id = pid;
    if before_ is null then raise exception 'not found' using errcode = 'P0002'; end if;
    update public.pdf_packs set
      title_en = coalesce(trim(p->>'title_en'), title_en), title_fr = coalesce(trim(p->>'title_fr'), title_fr),
      summary_en = coalesce(trim(p->>'summary_en'), summary_en), summary_fr = coalesce(trim(p->>'summary_fr'), summary_fr),
      exam = coalesce(p->>'exam', exam), skill = coalesce(p->>'skill', skill), level = coalesce(p->>'level', level),
      pages = case when p ? 'pages' then nullif(p->>'pages', '')::int else pages end,
      questions = case when p ? 'questions' then nullif(p->>'questions', '')::int else questions end,
      file_path = coalesce(p->>'file_path', file_path), size_bytes = coalesce(nullif(p->>'size_bytes', '')::int, size_bytes),
      published = coalesce((p->>'published')::boolean, published), sort = coalesce(nullif(p->>'sort', '')::int, sort), updated_at = now()
    where id = pid;
    select to_jsonb(x) - 'downloads' into after_ from public.pdf_packs x where id = pid;
    perform private.audit('pdf_pack.update', null, before_, after_, null, pid::text);
  end if;
  return pid;
end $$;

create or replace function public.admin_pdf_pack_delete(p_id uuid) returns text
language plpgsql security definer set search_path = public, private, pg_temp as $$
declare before_ jsonb; path text;
begin
  if auth.uid() is null or not public.is_editor() or private.account_blocked(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  select to_jsonb(x), x.file_path into before_, path from public.pdf_packs x where id = p_id;
  if before_ is null then raise exception 'not found' using errcode = 'P0002'; end if;
  delete from public.pdf_packs where id = p_id;
  perform private.audit('pdf_pack.delete', null, before_, null, null, p_id::text);
  return path; -- the caller removes the file from storage
end $$;

revoke execute on function public.pdf_access(), public.pdf_pack_open(uuid), public.admin_pdf_pack_save(jsonb), public.admin_pdf_pack_delete(uuid) from public, anon;
grant execute on function public.pdf_access(), public.pdf_pack_open(uuid), public.admin_pdf_pack_save(jsonb), public.admin_pdf_pack_delete(uuid) to authenticated;
