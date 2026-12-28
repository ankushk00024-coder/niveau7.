-- "Notify me" list for staff. Rolled back ("WAITLIST TESTS OK" is raised as an exception). Needs one super admin and two learners not on the list.
do $$
declare adm uuid; a uuid; b uuid; before int; r jsonb; x jsonb; ok boolean; n int := 0;
begin
  select id into adm from profiles where role = 'super_admin' order by created_at limit 1;
  select id into a from profiles p where role = 'learner' and not exists (select 1 from instructor_interest i where i.user_id = p.id) order by created_at, id limit 1;
  select id into b from profiles p where role = 'learner' and id <> a and not exists (select 1 from instructor_interest i where i.user_id = p.id) order by created_at, id limit 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  before := jsonb_array_length(admin_teacher_waitlist());
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated')::text, true);
  perform instructor_interest_add(); perform instructor_interest_add();
  begin perform admin_teacher_waitlist(); ok := false; exception when insufficient_privilege then ok := true; end;
  assert ok, 'a learner cannot read the list'; n := n + 1;
  assert not has_function_privilege('anon', 'public.admin_teacher_waitlist()', 'execute'), 'nor a visitor'; n := n + 1;
  insert into instructor_interest (user_id, created_at) values (b, now() - interval '400 days');
  delete from level_estimates where user_id in (a, b);
  insert into level_estimates (user_id, skill, nclc_mean, nclc_sd, source) values (a, 'reading', 6, 1, 'rolling'), (a, 'writing', 2, 1, 'placement'), (b, 'reading', 3, 1, 'placement');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  r := admin_teacher_waitlist();
  assert jsonb_array_length(r) = before + 2, 'each person once, even after two taps'; n := n + 1;
  assert r->0->>'user_id' = a::text and r->(-1)->>'user_id' = b::text, 'newest first'; n := n + 1;
  x := r->0; assert (x->>'level')::numeric = 6 and (x->>'level_measured')::boolean, 'measured level wins over the starting guess'; n := n + 1;
  x := r->(-1); assert (x->>'level')::numeric = 3 and not (x->>'level_measured')::boolean, 'a guess is marked as one'; n := n + 1;
  assert x->>'email' = (select email from auth.users where id = b) and x->>'plan' is not null, 'e-mail and plan'; n := n + 1;
  assert jsonb_array_length(r) = (admin_instructors()->>'interest')::int, 'same number as the box'; n := n + 1;
  raise exception 'WAITLIST TESTS OK (% checks)', n;
end $$;
