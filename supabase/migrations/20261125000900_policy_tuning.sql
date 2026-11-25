-- Niveau 7 · 0009 · policy tuning (Supabase performance advisor 0006): one permissive policy per role + action.
-- Same access as before — "for all" write policies are split into insert/update/delete so SELECT is evaluated once,
-- and overlapping UPDATE policies are merged with OR (permissive policies are OR-ed anyway).

-- editor/admin-written reference tables: split "for all"
do $$
declare r record;
begin
  for r in select * from (values
    ('micro_skills', 'micro_skills: editors write', 'is_editor'),
    ('rubrics', 'rubrics: editors write', 'is_editor'),
    ('task_blueprints', 'blueprints: editors write', 'is_editor'),
    ('stimuli', 'stimuli: editors write', 'is_editor'),
    ('items', 'items: editors write', 'is_editor'),
    ('draw_events', 'draws: editors write', 'is_editor'),
    ('app_settings', 'settings: admins write', 'is_admin'),
    ('feature_flags', 'flags: admins write', 'is_admin'),
    ('gold_samples', 'gold: editors write', 'is_editor'),
    ('model_versions', 'models: admins write', 'is_admin'),
    ('story_episodes', 'episodes: editors write', 'is_editor'),
    ('accuracy_reports', 'accuracy: admins write', 'is_admin'),
    ('glossary_reviews', 'glossary: staff review', 'is_staff')
  ) as t(tbl, pol, fn) loop
    execute format('drop policy %I on public.%I', r.pol, r.tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select public.%I()))', r.tbl || ': insert', r.tbl, r.fn);
    execute format('create policy %I on public.%I for update to authenticated using ((select public.%I())) with check ((select public.%I()))', r.tbl || ': update', r.tbl, r.fn, r.fn);
    execute format('create policy %I on public.%I for delete to authenticated using ((select public.%I()))', r.tbl || ': delete', r.tbl, r.fn);
  end loop;
end $$;

-- gold set read: examiners (and admins) — editors who are not examiners still need to see what they write
drop policy "gold: examiners read" on public.gold_samples;
create policy "gold: examiners and editors read" on public.gold_samples for select to authenticated
  using ((select public.is_examiner()) or (select public.is_editor()));
-- model versions: staff read covers admins already; accuracy reports + glossary: single read policy remains

-- goals: own (all actions) + staff read → own write policies + one read policy
drop policy "goals: own" on public.goals;
drop policy "goals: staff read" on public.goals;
create policy "goals: read own or staff" on public.goals for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "goals: insert own" on public.goals for insert to authenticated with check (user_id = (select auth.uid()));
create policy "goals: update own" on public.goals for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "goals: delete own" on public.goals for delete to authenticated using (user_id = (select auth.uid()));

-- profiles: one UPDATE policy (self, or admin)
drop policy "profiles: update own" on public.profiles;
drop policy "profiles: admin updates any" on public.profiles;
create policy "profiles: update own or admin" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin())) with check (id = (select auth.uid()) or (select public.is_admin()));

-- certificates: one UPDATE policy (owner toggles, staff verifies — the guard trigger keeps verification staff-only)
drop policy "certificates: own sharing toggles" on public.certificates;
drop policy "certificates: staff verify" on public.certificates;
create policy "certificates: owner or staff update" on public.certificates for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff())) with check (user_id = (select auth.uid()) or (select public.is_staff()));

-- human reviews: one UPDATE policy (owner cancels, assigned examiner marks, editors assign)
drop policy "reviews: owner cancels" on public.human_reviews;
drop policy "reviews: examiner marks" on public.human_reviews;
drop policy "reviews: editors assign" on public.human_reviews;
create policy "reviews: update by role" on public.human_reviews for update to authenticated
  using ((user_id = (select auth.uid()) and status in ('requested','assigned'))
         or (examiner_id = (select auth.uid()) and status = 'assigned')
         or (select public.is_editor()))
  with check ((user_id = (select auth.uid()) and status = 'cancelled')
              or examiner_id = (select auth.uid())
              or (select public.is_editor()));
