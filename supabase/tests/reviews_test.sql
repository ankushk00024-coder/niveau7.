-- Reviews + admin "French from zero" functions. Runs on any project with one learner and one super admin; everything
-- is rolled back. Ends with "REVIEWS TESTS OK" raised as an exception (that is what rolls it back).
do $$
declare learner uuid; boss uuid; st jsonb; r jsonb; n int := 0; ok boolean;
begin
  select id into learner from public.profiles where role = 'learner' order by created_at limit 1;
  select id into boss from public.profiles where role = 'super_admin' order by created_at limit 1;
  delete from public.app_reviews where user_id = learner;
  delete from public.review_prompts where user_id = learner;
  delete from public.app_opens where user_id = learner;
  delete from public.learning_sessions where user_id = learner;
  delete from public.practice_results where user_id = learner;
  delete from public.streaks where user_id = learner;

  -- act as the learner
  perform set_config('request.jwt.claims', jsonb_build_object('sub', learner, 'role', 'authenticated')::text, true);
  st := public.review_state();
  assert (st->>'eligible')::boolean = false and (st->>'show')::boolean = false, 'new learner: not asked yet'; n := n + 1;

  -- used the app on 2 days: still not asked; 3rd day: asked
  insert into public.app_opens (user_id, opened_at) values (learner, now() - interval '3 days'), (learner, now() - interval '2 days');
  assert (public.review_state()->>'show')::boolean = false, '2 days is not enough for the review e-mail'; n := n + 1;
  assert (public.review_state()->>'card')::boolean, 'the Home card shows from the second day'; n := n + 1;
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (learner, 'practice', 'basics', true, 'basics:u1l1:t', now());
  st := public.review_state();
  assert (st->>'active_days')::int = 3 and (st->>'show')::boolean, 'asked after 3 active days'; n := n + 1;

  -- closing the pop-up hides it for 7 days
  perform public.review_dismiss();
  assert (public.review_state()->>'show')::boolean = false, 'closed: not shown again right away'; n := n + 1;

  -- bad input is refused
  begin perform public.review_submit(6, null, 'popup', 'ios', 'en'); ok := false; exception when others then ok := true; end;
  assert ok, 'rating must be 1-5'; n := n + 1;

  -- a review with a suggestion
  r := public.review_submit(4, '  More listening for beginners please  ', 'popup', 'ios', 'en');
  st := public.review_state();
  assert (st->>'reviewed')::boolean and (st->>'rating')::int = 4 and st->>'comment' = 'More listening for beginners please', 'review saved and trimmed'; n := n + 1;
  assert (st->>'card')::boolean = false, 'the Home card goes once a review is sent'; n := n + 1;
  assert exists (select 1 from public.admin_notifications where kind = 'review' and user_id = learner), 'staff are notified'; n := n + 1;

  -- learners can't read the admin list
  begin perform public.admin_reviews(null, 10, 0); ok := false; exception when others then ok := true; end;
  assert ok, 'admin_reviews is staff only'; n := n + 1;
  begin perform public.admin_beginners('all', null, 10, 0); ok := false; exception when others then ok := true; end;
  assert ok, 'admin_beginners is staff only'; n := n + 1;

  -- the start choice is stored
  perform public.learner_start_mode_set('zero');
  assert (select start_mode from public.profiles where id = learner) = 'zero', 'start mode saved'; n := n + 1;

  -- act as the super admin
  if boss is not null then
    perform set_config('request.jwt.claims', jsonb_build_object('sub', boss, 'role', 'authenticated')::text, true);
    r := public.admin_reviews(4, 50, 0);
    assert exists (select 1 from jsonb_array_elements(r->'rows') x where (x->>'user_id')::uuid = learner and x->>'comment' = 'More listening for beginners please'
                   and x->>'email' is not null), 'admin sees who wrote it'; n := n + 1;
    r := public.admin_beginners('zero', null, 200, 0);
    assert exists (select 1 from jsonb_array_elements(r->'rows') x where (x->>'user_id')::uuid = learner and (x->>'done')::int = 1), 'beginner progress listed'; n := n + 1;
  end if;

  raise exception 'REVIEWS TESTS OK (% checks)', n;
end $$;
