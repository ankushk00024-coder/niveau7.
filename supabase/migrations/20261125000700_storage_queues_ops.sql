-- Niveau 7 · 0007 · storage buckets + policies, job queues, cron, defaults, backend status report (PRD §7.10–7.11)

-- ── storage buckets (all private except org logos) ─────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('audio', 'audio', false, 20971520, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','audio/x-m4a']),
  ('certificates', 'certificates', false, 10485760, array['application/pdf','image/jpeg','image/png','image/heic','image/webp']),
  ('content-audio', 'content-audio', false, 20971520, array['audio/mpeg','audio/mp4','audio/webm','audio/ogg','audio/wav']),
  ('exports', 'exports', false, 52428800, array['image/png','video/mp4','application/zip']),
  ('org-logos', 'org-logos', true, 307200, array['image/png','image/jpeg','image/svg+xml','image/webp'])
on conflict (id) do nothing;

-- path convention: {userId}/... — the first folder must be the caller's id
create policy "audio: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "audio: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "audio: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "certificates: owner or staff reads" on storage.objects for select to authenticated
  using (bucket_id = 'certificates' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_staff())));
create policy "certificates: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'certificates' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "content audio: signed-in read" on storage.objects for select to authenticated using (bucket_id = 'content-audio');
create policy "content audio: editors write" on storage.objects for insert to authenticated
  with check (bucket_id = 'content-audio' and (select public.is_editor()));
create policy "content audio: editors update" on storage.objects for update to authenticated
  using (bucket_id = 'content-audio' and (select public.is_editor()));
create policy "content audio: editors delete" on storage.objects for delete to authenticated
  using (bucket_id = 'content-audio' and (select public.is_editor()));

create policy "exports: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'exports' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "org logos: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-logos' and (select public.owns_org(((storage.foldername(name))[1])::uuid)));
create policy "org logos: owner replaces" on storage.objects for update to authenticated
  using (bucket_id = 'org-logos' and (select public.owns_org(((storage.foldername(name))[1])::uuid)));
create policy "org logos: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'org-logos' and (select public.owns_org(((storage.foldername(name))[1])::uuid)));

-- ── job queues (pgmq) + dead-letter queues ─────────────────────────────────────
do $$
declare q text;
begin
  if exists (select 1 from pg_available_extensions where name = 'pgmq') then
    create extension if not exists pgmq;
    foreach q in array array['score_writing','score_speaking','plan_refresh','content_generate','notify','calibrate','media'] loop
      if not exists (select 1 from pgmq.list_queues() l where l.queue_name = q) then perform pgmq.create(q); end if;
      if not exists (select 1 from pgmq.list_queues() l where l.queue_name = q || '_dlq') then perform pgmq.create(q || '_dlq'); end if;
    end loop;
  else
    raise notice 'pgmq not available — queues skipped';
  end if;
end $$;

-- ── nightly hard delete of accounts that asked to be deleted ───────────────────
create or replace function public.purge_deleted_accounts() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with done as (
    delete from auth.users u using public.deletion_requests d
    where u.id = d.user_id and d.completed_at is null and d.requested_at < now() - interval '1 day'
    returning u.id
  )
  update public.deletion_requests r set completed_at = now() from done where r.user_id = done.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.purge_deleted_accounts() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    if exists (select 1 from cron.job where jobname = 'purge-deleted-accounts') then perform cron.unschedule('purge-deleted-accounts'); end if;
    perform cron.schedule('purge-deleted-accounts', '17 3 * * *', 'select public.purge_deleted_accounts()');
  else
    raise notice 'pg_cron not available — schedule skipped';
  end if;
end $$;

-- ── defaults ───────────────────────────────────────────────────────────────────
insert into public.feature_flags (key, enabled, description) values
  ('story_s1', true, 'Canada Life season 1 (episodes 1–4) for learners'),
  ('realtime_voice', false, 'Realtime speech-to-speech examiner voice (A/B vs turn-based)'),
  ('squad_vs_solo', true, 'Squad vs solo experiment'),
  ('theme_bias', true, 'Theme Radar biases Content Studio generation')
on conflict (key) do nothing;

insert into public.app_settings (key, value) values
  ('trust', '{"reward":"choice","donation_partner":"a newcomer-support charity (to be chosen)","donation_cents":1000,"review_price_cents":3900,"review_turnaround_days":5,"reviews_enabled":true}'),
  ('pricing', '{"CAD":{"sprint_monthly":2900,"exam_pack_12w":11900},"INR":{"sprint_monthly":79900,"exam_pack_12w":299900},"seat_price_cents":1500}'),
  ('guarantee', '{"min_plan_completion":0.8,"min_mocks":2,"extension_weeks":12}')
on conflict (key) do nothing;

-- ── backend status report for the admin portal (staff only) ────────────────────
create or replace function public.infra_report() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode = '42501'; end if;
  select jsonb_build_object(
    'generated_at', now(),
    'postgres', current_setting('server_version'),
    'tables', (select jsonb_agg(jsonb_build_object(
        'name', c.relname,
        'rls', c.relrowsecurity,
        'policies', (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname),
        'rows', greatest(c.reltuples, 0)::bigint) order by c.relname)
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'),
    'buckets', (select jsonb_agg(jsonb_build_object('id', b.id, 'public', b.public, 'objects', (select count(*) from storage.objects o where o.bucket_id = b.id))) from storage.buckets b),
    'extensions', (select jsonb_agg(e.extname order by e.extname) from pg_extension e),
    'users', (select count(*) from auth.users),
    'profiles_by_role', (select jsonb_object_agg(role, n) from (select p.role, count(*) n from public.profiles p group by p.role) x)
  ) into r;
  return r;
end $$;
revoke execute on function public.infra_report() from anon;
