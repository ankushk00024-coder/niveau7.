-- Streak rules in SQL (mirror of lib/engage/duo-streak.test.ts). Runs on any project; everything is rolled back.
-- Ends with "STREAK TESTS OK" raised as an exception (that is what rolls it back).
do $$
declare uid uuid; s public.streaks%rowtype; n int := 0;
begin
  select id into uid from public.profiles order by created_at limit 1;
  delete from public.streaks where user_id = uid;
  delete from public.practice_results where user_id = uid;
  update public.profiles set timezone = 'America/Toronto' where id = uid;

  -- day 1 (01:00 UTC on Jan 2 is still Jan 1 in Toronto)
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 't1', '2027-01-02 01:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 1 and s.last_day = '2027-01-01', 'first practice starts at 1 on the local day'; n := n + 1;
  -- same day again: unchanged
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 't2', '2027-01-02 03:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 1, 'twice on one day counts once'; n := n + 1;
  -- next day
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 't3', '2027-01-02 18:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 2, 'consecutive day +1'; n := n + 1;
  -- not completed: ignored
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', false, 't4', '2027-01-03 18:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 2 and s.last_day = '2027-01-02', 'unfinished practice does not count'; n := n + 1;
  -- skip Jan 3: freeze used
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 't5', '2027-01-04 18:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 3 and s.freezes = 0 and s.frozen_days = array['2027-01-03'::date], 'missed day covered by the freeze'; n := n + 1;
  -- skip again with no freeze: restart
  insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 't6', '2027-01-06 18:00Z');
  select * into s from public.streaks where user_id = uid;
  assert s.current = 1 and s.longest = 3, 'restart keeps the longest'; n := n + 1;
  -- 7 days in a row earns a freeze
  for i in 1..6 loop
    insert into public.practice_results (user_id, kind, module, completed, ref, created_at) values (uid, 'practice', 'basics', true, 'w' || i, ('2027-01-06 18:00Z'::timestamptz + make_interval(days => i)));
  end loop;
  select * into s from public.streaks where user_id = uid;
  assert s.current = 7 and s.freezes = 1, '7-day streak earns a freeze'; n := n + 1;

  raise exception 'STREAK TESTS OK (% checks)', n;
end $$;
