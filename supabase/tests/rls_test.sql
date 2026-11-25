-- Niveau 7 · RLS + storage + RPC security suite (PRD §16). Runs in one transaction and rolls back.
-- Actors: learner A, learner B, examiner S (staff), consultant C (b2b_admin), anonymous visitor.
begin;

create temp table _results (n serial, label text, ok boolean);
grant all on _results to anon, authenticated; grant usage on sequence _results_n_seq to anon, authenticated;

create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  insert into _results(label, ok) values (label, coalesce(cond, false));
  if not coalesce(cond, false) then raise exception 'FAIL: %', label; end if;
end $$;
create function pg_temp.fails(q text, label text) returns void language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    insert into _results(label, ok) values (label, true);
    return;
  end;
  insert into _results(label, ok) values (label, false);
  raise exception 'FAIL (no error): %', label;
end $$;
create function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
end $$;

-- ── fixtures (as the migration owner) ─────────────────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@test.n7'),
  ('00000000-0000-4000-8000-0000000000b1', 'b@test.n7'),
  ('00000000-0000-4000-8000-0000000000c1', 'staff@test.n7'),
  ('00000000-0000-4000-8000-0000000000d1', 'consultant@test.n7');
update public.profiles set role = 'examiner' where id = '00000000-0000-4000-8000-0000000000c1';
update public.profiles set role = 'b2b_admin' where id = '00000000-0000-4000-8000-0000000000d1';
insert into public.attempts (id, user_id, context, skill, response_text, status)
  values ('00000000-0000-4000-8000-00000000a7b1', '00000000-0000-4000-8000-0000000000b1', 'practice', 'writing', 'Texte de B', 'scored');
insert into public.level_estimates (user_id, skill, nclc_mean, nclc_sd) values
  ('00000000-0000-4000-8000-0000000000a1', 'writing', 6.4, 0.5), ('00000000-0000-4000-8000-0000000000a1', 'speaking', 6.9, 0.5);
insert into public.gold_samples (skill, text) values ('writing', 'Échantillon');
insert into public.squads (id, name) values ('00000000-0000-4000-8000-000000005901', 'Squad A');
insert into public.squad_members (squad_id, user_id) values ('00000000-0000-4000-8000-000000005901', '00000000-0000-4000-8000-0000000000a1');

-- ── trigger: every new user gets a profile + free entitlement ─────────────────
select pg_temp.ok((select count(*) from public.profiles where id in ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1')) = 2, 'sign-up creates profiles');
select pg_temp.ok((select tier from public.entitlements where user_id = '00000000-0000-4000-8000-0000000000a1') = 'free', 'sign-up creates a free entitlement');

-- ── learner A ─────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'A sees only her own profile');
select pg_temp.ok((select count(*) from public.attempts) = 0, 'A cannot read B''s attempts');
select pg_temp.fails($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'A cannot make herself admin');
select pg_temp.fails($$update public.profiles set org_id = gen_random_uuid() where id = auth.uid()$$, 'A cannot set her own org');
update public.profiles set display_name = 'Aisha' where id = auth.uid();
select pg_temp.ok((select display_name from public.profiles where id = auth.uid()) = 'Aisha', 'A can edit her display name');
insert into public.goals (user_id, goal, exam) values (auth.uid(), 'EXPRESS_ENTRY', 'TEF_CANADA');
select pg_temp.ok((select count(*) from public.goals) = 1, 'A can create her goal');
select pg_temp.fails($$insert into public.goals (user_id, goal) values ('00000000-0000-4000-8000-0000000000b1', 'OTHER')$$, 'A cannot create a goal for B');
select pg_temp.fails($$insert into public.scores (attempt_id, user_id, criterion, nclc, model_version) values ('00000000-0000-4000-8000-00000000a7b1', auth.uid(), 'overall', 12, 'x')$$, 'A cannot write scores (service role only)');
select pg_temp.fails($$insert into public.attempts (user_id, context, skill, status) values (auth.uid(), 'practice', 'writing', 'scored')$$, 'A cannot insert an already-scored attempt');
select pg_temp.ok((select count(*) from public.gold_samples) = 0, 'learners never see the gold set');
select pg_temp.fails($$insert into public.entitlements (user_id, tier) values (auth.uid(), 'exam_pack') on conflict (user_id) do update set tier = 'exam_pack'$$, 'A cannot grant herself a paid plan');
select pg_temp.fails($$select public.infra_report()$$, 'learners cannot read the backend report');

-- certificates: sharing toggles yes, verification no
insert into public.certificates (id, user_id, exam, test_date, raw_scores, nclc) values ('00000000-0000-4000-8000-00000000ce01', auth.uid(), 'TEF_CANADA', current_date - 3, '{"writing":330}', '{"writing":7}');
update public.certificates set wall_opt_in = true where id = '00000000-0000-4000-8000-00000000ce01';
select pg_temp.ok((select wall_opt_in from public.certificates where id = '00000000-0000-4000-8000-00000000ce01'), 'A can opt in to the Results Wall');
select pg_temp.fails($$update public.certificates set verification = 'document_checked' where id = '00000000-0000-4000-8000-00000000ce01'$$, 'A cannot verify her own certificate');

-- squads: member can post; nobody reads a squad they are not in
insert into public.squad_messages (squad_id, user_id, body) values ('00000000-0000-4000-8000-000000005901', auth.uid(), 'Bonjour !');
select pg_temp.ok((select count(*) from public.squad_messages) = 1, 'squad member posts and reads');

-- duels: cannot vote on a pair containing your own answer
insert into public.duel_submissions (id, user_id, prompt_ref, week_index, league, text, input) values ('00000000-0000-4000-8000-00000000d001', auth.uid(), 'dp-1', 3, 'gold', 'Mon argument', 'typed');
reset role;
insert into public.duel_submissions (id, user_id, prompt_ref, week_index, league, text, input) values ('00000000-0000-4000-8000-00000000d002', '00000000-0000-4000-8000-0000000000b1', 'dp-1', 3, 'gold', 'Argument B', 'typed');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
select pg_temp.fails($$insert into public.duel_votes (voter, a, b, winner) values (auth.uid(), '00000000-0000-4000-8000-00000000d001', '00000000-0000-4000-8000-00000000d002', '00000000-0000-4000-8000-00000000d001')$$, 'A cannot judge a pair containing her own answer');

-- storage: own folder only
insert into storage.objects (bucket_id, name, owner) values ('audio', '00000000-0000-4000-8000-0000000000a1/s1/0.webm', auth.uid());
select pg_temp.fails($$insert into storage.objects (bucket_id, name, owner) values ('audio', '00000000-0000-4000-8000-0000000000b1/s1/0.webm', auth.uid())$$, 'A cannot upload into B''s audio folder');
select pg_temp.fails($$insert into storage.objects (bucket_id, name, owner) values ('content-audio', 'items/x.mp3', auth.uid())$$, 'learners cannot upload content audio');
select pg_temp.fails($$insert into public.orgs (owner_id, name) values (auth.uid(), 'Not a consultant')$$, 'learners cannot create an org');

-- ── learner B ─────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b1');
select pg_temp.ok((select count(*) from public.goals) = 0, 'B cannot read A''s goal');
select pg_temp.ok((select count(*) from public.certificates) = 0, 'B cannot read A''s certificate');
select pg_temp.ok((select count(*) from public.squad_messages) = 0, 'B cannot read a squad she is not in');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'audio') = 0, 'B cannot see A''s recordings');

-- ── staff ─────────────────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000000c1');
select pg_temp.ok((select count(*) from public.attempts) = 1, 'staff can read attempts (support)');
select pg_temp.ok((select count(*) from public.gold_samples) = 1, 'examiners read the gold set');
select pg_temp.ok((select public.infra_report() ->> 'postgres') is not null, 'staff can read the backend report');
update public.certificates set verification = 'document_checked', verified_at = now() where id = '00000000-0000-4000-8000-00000000ce01';
select pg_temp.ok((select verification from public.certificates where id = '00000000-0000-4000-8000-00000000ce01') = 'document_checked', 'staff can verify certificates');
select pg_temp.fails($$select public.admin_set_role('00000000-0000-4000-8000-0000000000a1', 'admin')$$, 'only admins change roles');

-- ── consultant: org, invite, consent-scoped cohort ───────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000000d1');
insert into public.orgs (id, owner_id, name) values ('00000000-0000-4000-8000-00000000069a', auth.uid(), 'Maple Conseil');
insert into public.org_invites (org_id, email, token) values ('00000000-0000-4000-8000-00000000069a', 'a@test.n7', 'tok-test-123');
select pg_temp.ok((select count(*) from public.profiles) = 1, 'consultants see no learner profiles directly');
select pg_temp.ok((select count(*) from public.org_clients('00000000-0000-4000-8000-00000000069a')) = 0, 'no clients before anyone joins');

select pg_temp.as_anon();
select pg_temp.ok((select org_name from public.get_invite('tok-test-123')) = 'Maple Conseil', 'invite preview shows branding only');
select pg_temp.fails($$select public.accept_invite('tok-test-123', '{}')$$, 'anonymous visitors cannot accept invites');
select pg_temp.ok((select count(*) from public.profiles) = 0, 'anonymous visitors read no profiles');
insert into public.leads (email, consent) values ('visitor@test.n7', true);
select pg_temp.ok((select count(*) from public.leads) = 0, 'visitors can leave an email but not read leads');
select pg_temp.ok((select count(*) from public.draw_events) >= 0, 'draws are public');

select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
select public.accept_invite('tok-test-123', '{"levels":true,"readiness":true,"activity":true,"samples":false}');
select pg_temp.ok((select count(*) from public.org_members) = 1, 'A joined the org with her own scope');
select pg_temp.fails($$select * from public.org_clients('00000000-0000-4000-8000-00000000069a')$$, 'clients cannot read the cohort');

select pg_temp.as_user('00000000-0000-4000-8000-0000000000d1');
select pg_temp.ok((select (levels -> 'writing' ->> 'mean')::numeric from public.org_clients('00000000-0000-4000-8000-00000000069a')) = 6.4, 'consultant sees shared levels');
select pg_temp.ok((select samples is null from public.org_clients('00000000-0000-4000-8000-00000000069a')), 'consultant does not see unshared samples');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a1');
update public.org_members set scope = '{"levels":false,"readiness":true,"activity":true,"samples":false}' where user_id = auth.uid();
select pg_temp.as_user('00000000-0000-4000-8000-0000000000d1');
select pg_temp.ok((select levels is null from public.org_clients('00000000-0000-4000-8000-00000000069a')), 'revoking consent hides levels immediately');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b1');
select pg_temp.fails($$select * from public.org_clients('00000000-0000-4000-8000-00000000069a')$$, 'other users cannot read the cohort');

-- ── account deletion ──────────────────────────────────────────────────────────
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b1');
select public.request_account_deletion();
reset role;
select pg_temp.ok((select count(*) from public.profiles where id = '00000000-0000-4000-8000-0000000000b1') = 0, 'deletion removes personal data immediately');
select pg_temp.ok((select count(*) from public.deletion_requests where user_id = '00000000-0000-4000-8000-0000000000b1') = 1, 'deletion request recorded for the 30-day hard delete');

select count(*) filter (where ok) as passed, count(*) as total from _results;
rollback;
